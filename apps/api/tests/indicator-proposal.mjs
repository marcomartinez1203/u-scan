import assert from 'node:assert/strict';
import console from 'node:console';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { URL } from 'node:url';
import { technologyTasks } from '@u-scan/shared';
import { inventory, verifyTechnological } from '../scripts/activity-schema.mjs';
import { activities as visual } from '../../pwa/src/features/screening/visual/exercises.ts';
import { activities as auditory } from '../../pwa/src/features/screening/auditory/exercises.ts';

const file = (name) => new URL('../../../' + name, import.meta.url);
const digest = (value) => createHash('sha256').update(value).digest('hex');
const manifest = JSON.parse(
  await readFile(file('apps/api/src/modules/screening/indicators/keys.v1.json'), 'utf8'),
);

// f55dfd4 extrajo el envío de interrupciones. Verificar la nueva implementación
// y reconstruir exactamente la fuente congelada para contrastar el resto del archivo.
async function checkCampusRevision() {
  const root = 'apps/pwa/src/features/screening/';
  const path = root + 'technological/CampusExercise.tsx';
  const hook = root + 'shared/useActivitySession.ts';
  const source = async (name) => (await readFile(file(name), 'utf8')).replaceAll('\r\n', '\n');
  assert.equal(
    digest(await source(hook)),
    'c3ab4331a901047fce74d6c82551534b70030b7f1071389e81233a1fdcf442ca',
    hook,
  );
  const current = await source(path);
  assert.equal(
    digest(current),
    '44544a6909d2de5f1e5a9304f492757db8b1004f5cec7bafefdb2a2a0970c55f',
    path,
  );
  const original = current
    .replace('import { useAttemptInterruption, viewport }', 'import { useInterruption, viewport }')
    .replace(
      '  useAttemptInterruption(fields, act, hide, interrupted, busy);',
      `  useInterruption(code, item, hide);
  useEffect(() => {
    window.addEventListener('pagehide', hide);
    return () => window.removeEventListener('pagehide', hide);
  }, [hide]);
  useEffect(() => {
    if (interrupted && !busy) void act({ kind: 'interrupt', code, item, attempt, layout });
  }, [act, interrupted, busy, attempt, code, item, layout]);`,
    );
  assert.equal(digest(original), manifest.sourceSha256[path], path);
  return path;
}

async function checkSources(sql) {
  // Revisión del banco y del orden de alternativas, sin respuestas de participantes.
  const expectedLabels = {
    symbols: ['diamond', 'triangle', 'square'],
    reading: ['A las seis', 'En el auditorio', 'El martes'],
    contrast: ['Enfermería', 'Biblioteca', 'Admisiones'],
    difference: ['right', 'north', 'lines'],
    everyday: ['Una campana', 'Alguien tocando una puerta', 'Una notificación electrónica'],
    pairs: ['Iguales', 'Diferentes', 'Iguales'],
    messages: ['Sala dos', 'El carné', 'A las seis de la tarde'],
    sequence: ['Golpe, campana, golpe', 'Campana, golpe, golpe', 'Golpe, golpe, campana'],
  };
  assert.equal(manifest.comparisonAuthorized, false);
  assert.equal(manifest.definitions.length, 16);
  const campus = await checkCampusRevision();
  for (const [path, expected] of Object.entries(manifest.sourceSha256)) {
    if (path === campus) continue;
    const bytes = await readFile(file(path));
    assert.equal(
      digest(path.endsWith('.wav') ? bytes : bytes.toString().replaceAll('\r\n', '\n')),
      expected,
      path,
    );
  }
  for (const { specRef, answers } of manifest.definitions) {
    const [station, , activity] = specRef.split('/');
    assert.equal(answers.length, 3);
    if (station === 'visual' || station === 'auditory') {
      const bank = station === 'visual' ? visual : auditory;
      const { items } = bank.find((entry) => entry.code === activity);
      assert.deepEqual(
        items.map(({ choices }, index) => {
          const label = expectedLabels[activity][index];
          assert.equal(choices.filter((value) => value === label).length, 1);
          return ['option_' + (choices.indexOf(label) + 1)];
        }),
        answers,
      );
    }
    if (station === 'cognitive') {
      for (const [index, keys] of answers.entries()) {
        const [row] = await sql`select uscan.cognitive_orders_v1(${activity},${index + 1}) keys`;
        assert.deepEqual(row.keys, keys);
      }
    }
    if (station === 'technological')
      assert.deepEqual(
        answers,
        technologyTasks[activity].goals.map((goal) => [goal]),
      );
  }
}

export async function testIndicatorProposal(
  sql,
  subject,
  stranger,
  session,
  consent,
  asStudent,
  port,
) {
  const [local] = await sql`select inet_server_addr()=inet '127.0.0.1' as local`;
  assert.ok(local.local);
  await checkSources(sql);
  const proposal = await readFile(
    file('supabase/migrations/20261212000800_indicator_calculations.sql'),
    'utf8',
  );
  const before = await sql.begin(inventory);
  const rollback = new Error('simulation');
  await assert.rejects(
    sql.begin(async (tx) => {
      await tx.unsafe(proposal).simple();
      const after = await inventory(tx);
      assert.equal(after.tables, before.tables + 1);
      assert.equal(after.fk, before.fk + 2);
      assert.equal(after.policies[0], before.policies[0] + 2);
      throw rollback;
    }),
    rollback,
  );
  assert.deepEqual(await sql.begin(inventory), before);
  await sql.begin((tx) => tx.unsafe(proposal).simple());
  const rows = await sql`select i.id,i.code,i.definition_ref,r.id as run
    from uscan.indicators i join uscan.station_runs r on i.station_id=r.station_id
    where r.screening_id=${session} order by i.code`;
  assert.equal(rows.length, 16);
  const hash = digest(JSON.stringify(manifest));
  const claims = (uid) => JSON.stringify({ role: 'authenticated', sub: uid });
  const backend = (uid, fn) =>
    sql.begin(async (tx) => {
      await tx`set local session authorization uscan_indicator_backend`;
      await tx`select set_config('request.jwt.claims',${claims(uid)},true)`;
      return fn(tx);
    });
  const source = async (tx, row) => {
    const [result] = await tx`select uscan.indicator_source_v1(${row.run},${row.id}) data`;
    return result.data;
  };
  for (const definition of manifest.definitions) {
    const row = rows.find((entry) => entry.code === definition.code);
    assert.equal(row.definition_ref, 'descriptive/0.1/' + definition.specRef + '/' + hash);
    const { source: input, sha256 } = await backend(subject, (tx) => source(tx, row));
    assert.equal(input.spec, definition.specRef);
    assert.match(sha256, /^[a-f0-9]{64}$/);
    assert.ok(input.events.every((e) => e.kind !== 'comparison' || e.detail === null));
    if (definition.code.startsWith('T')) {
      assert.deepEqual(
        input.responses.map((r) => [r.answer]),
        definition.answers,
      );
    }
  }
  console.info(
    'Propuesta local revertida y reinstalada. 16 fichas, 48 claves y fuentes verificadas.',
  );
  const row = rows.find((r) => r.code === 'T01');
  const { testEngine } = await import('./indicator-integration.mjs');
  await testEngine(sql, port, subject, stranger, session, consent, rows);
  const { verifyParticipation } = await import('./participation.mjs');
  await verifyParticipation(sql, subject, stranger, session, consent);
  const { sha256 } = await backend(subject, (tx) => source(tx, row));
  const items = Array.from({ length: 3 }, () => ({
    coverage: 'answered',
    reason: 'observed',
    comparison: 'unavailable',
  }));
  const persist = async (
    tx,
    { payload = items, hash = sha256, engine = '0.0.1', reason = 'validation' } = {},
  ) => {
    const [saved] =
      await tx`select uscan.persist_indicator_v1(${row.run},${row.id},${engine},${hash},
        'available',${tx.json(payload)},${reason}) id`;
    return saved.id;
  };
  const denied = { code: '42501' };
  for (const role of [
    'anon',
    'authenticated',
    'service_role',
    'uscan_results',
    'uscan_indicator_backend',
  ]) {
    const [access] = await sql`select
      has_any_column_privilege(${role},'uscan.indicator_calculations','SELECT,INSERT,UPDATE')
        or has_table_privilege(${role},'uscan.indicator_calculations','DELETE,TRUNCATE') as direct,
      has_function_privilege(${role},'uscan.persist_indicator_v1(uuid,uuid,text,text,text,jsonb,text)','execute') as writer,
      has_function_privilege(${role},'uscan.indicator_source_v1(uuid,uuid)','execute') as reader`;
    const privateRole = role === 'uscan_indicator_backend';
    assert.deepEqual({ ...access }, { direct: false, writer: privateRole, reader: privateRole });
  }
  const [permissions] = await sql`select has_function_privilege('uscan_indicator_backend',
     'uscan.emit_finding(uuid,uuid,text)','execute') as finding`;
  assert.equal(permissions.finding, false);
  for (const attempt of [
    (tx) => source(tx, row),
    (tx) => persist(tx),
    (tx) => tx`insert into uscan.indicator_calculations(run_id) values(${row.run})`,
    (tx) => tx`select * from uscan.indicator_calculations`,
    (tx) => tx`set local role uscan_indicator_backend`,
  ])
    await assert.rejects(
      sql.begin(async (tx) => {
        await tx`set local session authorization authenticated`;
        await tx`select set_config('request.jwt.claims',${claims(subject)},true)`;
        return attempt(tx);
      }),
      denied,
    );
  await assert.rejects(
    backend(stranger, (tx) => source(tx, row)),
    denied,
  );
  await assert.rejects(
    backend(stranger, (tx) => persist(tx)),
    denied,
  );
  await assert.rejects(
    backend(subject, (tx) => source(tx, { ...row, id: rows[0].id })),
    denied,
  );
  await assert.rejects(
    backend(subject, async (tx) => {
      await tx`select set_config('request.jwt.claim.sub',${stranger},true)`;
      return persist(tx);
    }),
    denied,
  );
  await assert.rejects(
    backend(subject, (tx) => persist(tx, { hash: '0'.repeat(64) })),
    { code: '40001' },
  );
  for (const invalid of [
    items.slice(1),
    [{ ...items[0], comparison: 'yes' }, ...items.slice(1)],
    [{ ...items[0], notes: 'x' }, ...items.slice(1)],
    [{ ...items[0], activeMs: -1 }, ...items.slice(1)],
  ]) {
    await assert.rejects(
      backend(subject, (tx) => persist(tx, { payload: invalid })),
      { code: '23514' },
    );
  }
  const ids = await Promise.all(
    Array.from({ length: 8 }, () => backend(subject, (tx) => persist(tx))),
  );
  assert.equal(new Set(ids).size, 1);
  assert.equal(await backend(subject, (tx) => persist(tx, { reason: 'reprocessing' })), ids[0]);
  await assert.rejects(
    backend(subject, (tx) => persist(tx, { payload: items.map((i) => ({ ...i, helpCount: 1 })) })),
    { code: '23514' },
  );
  const [calculation] = await sql`select * from uscan.indicator_calculations where id=${ids[0]}`;
  assert.equal(calculation.provenance.responses.length, 3);
  assert.ok(calculation.provenance.responses.every((x) => x.id && x.cut && !('answer' in x)));
  assert.equal(calculation.processed_by, 'uscan_indicator_backend');
  await assert.rejects(
    sql`insert into uscan.indicator_calculations
    (run_id,indicator_id,engine_version,manifest_sha256,source_sha256,sufficiency,items,provenance,reason)
    select run_id,${rows[0].id},engine_version,manifest_sha256,source_sha256,sufficiency,items,provenance,reason
    from uscan.indicator_calculations where id=${ids[0]}`,
    { code: '23514', message: 'invalid_indicator_station' },
  );
  await assert.rejects(
    sql.begin(async (tx) => {
      await tx`set local session authorization uscan_workflow`;
      await tx`select set_config('request.jwt.claims',${claims(stranger)},true)`;
      assert.equal((await tx`select * from uscan.indicator_calculations`).length, 0);
      await tx`insert into uscan.indicator_calculations
      (run_id,indicator_id,engine_version,manifest_sha256,source_sha256,sufficiency,items,provenance,reason)
      values (${row.run},${row.id},'0.2.0',${hash},${sha256},'available',${tx.json(items)},'{}','validation')`;
    }),
    denied,
  );
  await assert.rejects(sql`delete from uscan.indicator_calculations where id=${ids[0]}`, {
    code: '23514',
  });
  await assert.rejects(sql`update uscan.indicator_calculations set reason='reprocessing'`, {
    code: '23514',
  });
  // Probar RLS aparte de la denegación por permisos. El permiso temporal se revierte.
  await assert.rejects(
    sql.begin(async (tx) => {
      await tx`grant select on uscan.indicator_calculations to authenticated`;
      await tx`set local session authorization authenticated`;
      await tx`select set_config('request.jwt.claims',${claims(subject)},true)`;
      assert.equal((await tx`select * from uscan.indicator_calculations`).length, 0);
      throw rollback;
    }),
    rollback,
  );
  console.info(
    'Permisos, RLS, aislamiento, huellas, inmutabilidad y ocho escrituras idempotentes verificados.',
  );
  let rejected;
  await asStudent(async (tx) => {
    await tx`select public.uscan_withdraw(${consent})`;
    rejected = assert.rejects(
      backend(subject, async (writer) => {
        await writer`set local application_name='indicator-withdrawal'`;
        return persist(writer, { engine: '0.1.1' });
      }),
      (err) => ['23514', '42501'].includes(err.code),
    );
    for (let i = 0; i < 60; i++) {
      const [state] = await sql`select exists(select from pg_stat_activity where
        application_name='indicator-withdrawal' and wait_event_type='Lock') blocked`;
      if (state.blocked) return;
      await delay(40);
    }
    assert.fail('La escritura debe esperar a la retirada de consentimiento');
  });
  await rejected;
  await assert.rejects(
    backend(subject, (tx) => persist(tx)),
    denied,
  );
  await assert.rejects(
    backend(subject, (tx) => source(tx, row)),
    denied,
  );
  const [counts] =
    await sql`select (select count(*)::int from uscan.indicator_calculations) calculations,
    (select count(*)::int from uscan.findings) findings,(select count(*)::int from uscan.referrals) referrals`;
  assert.deepEqual({ ...counts }, { calculations: 17, findings: 0, referrals: 0 });
  console.info('Retirada concurrente bloqueó la escritura. Sin hallazgos ni remisiones.');
}

export async function restoreIndicatorSnapshot(sql) {
  const file = new URL('../../../.backups/uscan-pre-20261212000800.sql', import.meta.url);
  const sha = (s) => createHash('sha256').update(s).digest('hex');
  const source = await readFile(file, 'utf8');
  const expected = JSON.parse(await readFile(new URL('indicators-backup.json', file), 'utf8'));
  assert.equal(sha(source), 'c460b2102e5570a669ea8527e9d99e7bc50ffafa451b64e5c88d7b7d13cd766f');
  assert.equal(sha(source), expected.sha);
  const conn = await sql.reserve();
  try {
    await conn.unsafe(source).simple();
  } finally {
    conn.release();
  }
  const history =
    await sql`SELECT version,statements,name FROM supabase_migrations.schema_migrations ORDER BY version`;
  assert.equal(history.length, 10);
  for (const r of history) {
    const local = await readFile(
      new URL('../supabase/migrations/' + r.version + '_' + r.name + '.sql', file),
      'utf8',
    );
    assert.equal(r.statements.length, 1);
    assert.equal(
      sha(r.statements[0].replaceAll('\r\n', '\n')),
      sha(local.replaceAll('\r\n', '\n')),
    );
  }
  async function checkCatalogs(n) {
    const tables =
      await sql`SELECT relname FROM pg_class WHERE relnamespace='uscan'::regnamespace AND relkind='r'`;
    for (const { relname: k } of tables) {
      const [row] = await sql`SELECT count(*)::int n FROM ${sql('uscan.' + k)}`;
      assert.equal(row.n, k === 'stations' ? 4 : k === 'activities' ? n : 0);
    }
    const stations = await sql`SELECT * FROM uscan.stations ORDER BY code`;
    const activities = await sql`SELECT * FROM uscan.activities ORDER BY code`;
    assert.equal(sha(JSON.stringify({ stations, activities })), expected.fingerprint);
  }
  assert.deepEqual(await sql.begin(verifyTechnological), expected.before);
  await checkCatalogs(16);
  console.info('Restauración correcta. Diez migraciones, 18 tablas, datos y permisos verificados.');

  const proposal = await readFile(
    new URL('../supabase/migrations/20261212000800_indicator_calculations.sql', file),
    'utf8',
  );
  const cancel = new Error('snapshot rehearsal');
  let after;
  await assert.rejects(
    sql.begin(async (tx) => {
      await tx.unsafe(proposal).simple();
      after = await inventory(tx);
      throw cancel;
    }),
    cancel,
  );
  assert.deepEqual(await sql.begin(verifyTechnological), expected.before);
  await writeFile(
    new URL('indicators-inventory.json', file),
    JSON.stringify({ ...expected, after }),
  );
}
