import { writeFile } from 'node:fs/promises';
import { format, resolveConfig } from 'prettier';
import { withDatabase } from './schema-db.mjs';

function tsType(type) {
  const mapping = {
    uuid: 'string',
    name: 'string',
    text: 'string',
    nonempty: 'string',
    date: 'string',
    timestamptz: 'string',
    int4: 'number',
    int2: 'number',
    int8: 'number',
    jsonb: 'unknown',
    bool: 'boolean',
    void: 'undefined',
  };
  if (!Object.hasOwn(mapping, type)) throw new Error('Tipo PostgreSQL sin correspondencia');
  return mapping[type];
}
const empty = 'Record<never, never>';
export async function generateTypes(db) {
  const { cols, keys, functions } = await db.begin('read only', async (tx) => ({
    cols: await tx`SELECT c.relname AS tab, a.attname AS col,t.typname AS type, NOT a.attnotnull AS nullable,a.atthasdef AS has_default
      FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid JOIN pg_type t ON t.oid=a.atttypid
      WHERE c.relnamespace='uscan'::regnamespace AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.relname,a.attnum`,
    keys: await tx`SELECT fk.conname AS name, src.relname AS tab, dst.relname AS target,
      ARRAY(SELECT attname::text FROM unnest(fk.conkey) WITH ORDINALITY AS part(n,i)
        JOIN pg_attribute ON attrelid=src.oid AND attnum=n ORDER BY i) AS cols,
      ARRAY(SELECT attname::text FROM unnest(fk.confkey) WITH ORDINALITY AS part(n,i)
        JOIN pg_attribute ON attrelid=dst.oid AND attnum=n ORDER BY i) AS refs,
      EXISTS(SELECT 1 FROM pg_constraint uq WHERE uq.conrelid=src.oid AND uq.contype IN ('u','p') AND uq.conkey=fk.conkey) AS single
      FROM pg_constraint fk JOIN pg_class src ON src.oid=fk.conrelid JOIN pg_class dst ON dst.oid=fk.confrelid
      WHERE src.relnamespace='uscan'::regnamespace AND fk.contype='f' ORDER BY fk.conname`,
    functions:
      await tx`SELECT p.proname AS name, rt.typname AS returntype, p.pronargdefaults AS defaults,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('name',p.proargnames[i],'type',t.typname,'mode',coalesce(p.proargmodes[i],'i')) ORDER BY i)
        FROM unnest(coalesce(p.proallargtypes,p.proargtypes::oid[])) WITH ORDINALITY AS u(type_id,i)
        JOIN pg_type t ON t.oid=u.type_id),'[]'::jsonb) AS args
      FROM pg_proc p JOIN pg_type rt ON rt.oid=p.prorettype
      WHERE p.pronamespace='public'::regnamespace AND left(p.proname,6)='uscan_' ORDER BY p.proname`,
  }));
  const tables = [...new Set(cols.map((c) => c.tab))];
  if (
    tables.length !==
      (tables.includes('participation_shares')
        ? 22
        : tables.includes('institutional_audit')
          ? 21
          : tables.includes('referral_events')
            ? 20
            : 19) ||
    keys.length !==
      (tables.includes('participation_shares')
        ? 36
        : tables.includes('institutional_audit')
          ? 34
          : tables.includes('referral_events')
            ? 31
            : 28) ||
    !functions.some((f) => f.name === 'uscan_station_catalog')
  )
    throw new Error('Esquema inesperado');
  const tableTypes = tables.map((tab) => {
    const fields = cols.filter((c) => c.tab === tab);
    const shape = (kind) =>
      fields
        .map((c) => {
          const optional =
            kind === 'Update' || (kind === 'Insert' && (c.nullable || c.has_default));
          return (
            c.col +
            (optional ? '?' : '') +
            ': ' +
            tsType(c.type) +
            (c.nullable ? ' | null' : '') +
            ';'
          );
        })
        .join('\n');
    const links = keys
      .filter((k) => k.tab === tab)
      .map(
        (k) =>
          `{foreignKeyName:"${k.name}";columns:${JSON.stringify(k.cols)};isOneToOne:${k.single};referencedRelation:"${k.target}";referencedColumns:${JSON.stringify(k.refs)}}`,
      );
    return `${tab}:{Row:{${shape('Row')}}; Insert:{${shape('Insert')}}; Update:{${shape('Update')}};Relationships:[${links.join(',')}]}`;
  });
  const rpcTypes = functions.map((fn) => {
    const origin = {
      uscan_sessions: 'screenings',
      uscan_versions: 'consent_versions',
      uscan_runs: 'station_runs',
      uscan_responses: 'responses',
    }[fn.name];
    const inputs = fn.args.filter((a) => a.mode === 'i'),
      outputs = fn.args.filter((a) => a.mode === 't');
    const args = inputs
      .map(
        (a, i) =>
          a.name +
          (i >= inputs.length - fn.defaults ? '?' : '') +
          ':' +
          tsType(a.type) +
          (['p_answer', 'p_ms', 'p_finding'].includes(a.name) ? ' | null' : ''),
      )
      .join(';');
    const result = outputs.length
      ? '{' +
        outputs
          .map(
            (a) =>
              a.name +
              ':' +
              tsType(a.type) +
              ((fn.name === 'uscan_participation_v1' &&
                !['station_code', 'participation_state'].includes(a.name)) ||
              cols.some((c) => (!origin || c.tab === origin) && c.col === a.name && c.nullable)
                ? ' | null'
                : ''),
          )
          .join(';') +
        '}[]'
      : tsType(fn.returntype) + (fn.name === 'uscan_case_contact' ? ' | null' : '');
    return (
      fn.name + ': {Args:' + (inputs.length ? '{' + args + '}' : empty) + ';Returns:' + result + '}'
    );
  });
  const common = `Views:${empty};Enums:${empty};CompositeTypes:${empty}`;
  const source = `// Generado desde el catálogo PostgreSQL por scripts/generate-db-types.mjs.
export type Database = {uscan:{Tables:{${tableTypes.join(';')}};Functions:${empty};${common}};public:{Tables:${empty};Functions:{${rpcTypes.join(';')}};${common}}};`;
  const path = new URL('../src/types/database.generated.ts', import.meta.url);
  await writeFile(
    path,
    await format(source, {
      ...(await resolveConfig('src/types/database.generated.ts')),
      parser: 'typescript',
    }),
  );
  console.info(
    `${tables.length} tablas, ${keys.length} relaciones y ${functions.length} RPC tipados.`,
  );
}
if (import.meta.main) await withDatabase(generateTypes);
