import { readFile } from 'node:fs/promises';
import { withDatabase } from './schema-db.mjs';

const access = process.argv.includes('--access');
const identification = process.argv.includes('--identification');
const journey = process.argv.includes('--journey');
const [version, name] = journey
  ? ['20261212000100', 'journey']
  : identification
    ? ['20261211000100', 'student_identification']
    : access
      ? ['20261210000100', 'account_access']
      : ['20261209000000', 'relational_model'];
const migration = await readFile(
  new URL(`../../../supabase/migrations/${version}_${name}.sql`, import.meta.url),
  'utf8',
);
const dryRun = process.argv.includes('--dry-run');
const apply = dryRun || process.argv.includes('--apply');
await withDatabase(async (db) => {
  const rehearsal = new Error('rehearsal');
  try {
    await db.begin(async (tx) => {
      if (apply) await tx`SELECT pg_advisory_xact_lock(hashtext('uscan-migrations'))`;
      else await tx`SET TRANSACTION READ ONLY`;
      const [state] = await tx`SELECT current_setting('server_version') AS postgres,
      to_regnamespace('uscan') IS NOT NULL AS app_schema,
      to_regclass('supabase_migrations.schema_migrations') IS NOT NULL AS history,
      to_regrole('uscan_workflow') IS NOT NULL AS workflow,
      to_regrole('uscan_results') IS NOT NULL AS results_role,
      EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND left(proname,6)='uscan_') AS rpc`;
      console.info(state);
      if (state.history) {
        const [entry] =
          await tx`SELECT name, statements FROM supabase_migrations.schema_migrations WHERE version=${version}`;
        if (entry) {
          if (
            entry.name !== name ||
            entry.statements?.[0]?.replaceAll('\r\n', '\n') !==
              migration.replaceAll('\r\n', '\n') ||
            !state.app_schema
          ) {
            throw Object.assign(new Error(), { code: 'MIGRATION_DRIFT' });
          }
          console.info('Migración registrada');
          return;
        }
      }
      if (!apply) return;
      if ((access || identification || journey) && (!state.app_schema || !state.history))
        throw Object.assign(new Error(), { code: 'MISSING_BASE_SCHEMA' });
      if (
        !access &&
        !identification &&
        !journey &&
        (state.app_schema || state.workflow || state.results_role || state.rpc)
      )
        throw Object.assign(new Error(), { code: 'OBJECT_COLLISION' });
      await tx.unsafe(migration).simple();
      await tx`CREATE SCHEMA IF NOT EXISTS supabase_migrations`;
      await tx`CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
      version text PRIMARY KEY, statements text[], name text)`;
      await tx`INSERT INTO supabase_migrations.schema_migrations(version, statements, name)
      VALUES(${version}, ${tx.array([migration])}, ${name})`;
      if (dryRun) throw rehearsal;
    });
  } catch (error) {
    if (error !== rehearsal) throw error;
    console.info('Ensayo transaccional correcto, cambios revertidos');
    return;
  }
  if (apply && !dryRun) console.info('Migración confirmada');
});
