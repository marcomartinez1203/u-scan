import { verifyWorkflow, verifyAuditory } from '../scripts/activity-schema.mjs';

import { readFile, writeFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { randomUUID, createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import console from 'node:console';

export async function restoreAuditorySnapshot(sql) {
  const root = new URL('../../../', import.meta.url);
  const file = new URL('.backups/uscan-pre-20261212000500.sql', root);
  const source = await readFile(file, 'utf8');
  const sha = (s) => createHash('sha256').update(s).digest('hex');
  assert.equal(sha(source), '7ec5410213d0cf300b6ca44883fe79ba371cb8b4f783659c5d0b7848f105cc19');
  const conn = await sql.reserve();
  try {
    await conn.unsafe(source).simple();
  } finally {
    conn.release();
  }
  const baseline = JSON.parse(
    await readFile(new URL('workflow-inventory.json', file), 'utf8'),
  ).after;
  const history =
    await sql`SELECT version,name,statements FROM supabase_migrations.schema_migrations ORDER BY version`;
  assert.equal(history.length, 7);
  for (const row of history) {
    const migration = await readFile(
      new URL('supabase/migrations/' + row.version + '_' + row.name + '.sql', root),
      'utf8',
    );
    assert.equal(row.statements.length, 1);
    assert.equal(
      sha(row.statements[0].replaceAll('\r\n', '\n')),
      sha(migration.replaceAll('\r\n', '\n')),
    );
  }
  async function existing(tx) {
    const [d] =
      await tx`SELECT (SELECT jsonb_agg(to_jsonb(s) ORDER BY code)::text FROM uscan.stations s) stations,
 (SELECT jsonb_agg(to_jsonb(a) ORDER BY code)::text FROM uscan.activities a WHERE spec_ref LIKE 'visual/v1/%') activities`;
    return { stations: sha(d.stations), activities: sha(d.activities) };
  }
  async function dataState(tx, auditory = false) {
    const nums = await counts(tx);
    for (const k of Object.keys(nums))
      assert.equal(nums[k], k === 'stations' ? 4 : k === 'activities' ? (auditory ? 8 : 4) : 0, k);
    return existing(tx);
  }
  const expectedData = {
    stations: '31cbaad78b06d024a5f947b5227c7f700f97d8b9cecfc65316acadd2bdf13eb8',
    activities: '0696b6ef8e76bec38a6034b26d27dc1c7a36f22100eaa6c50cebe670d8d34ffe',
  };
  async function counts(tx) {
    const tables =
      await tx`SELECT relname FROM pg_class WHERE relnamespace='uscan'::regnamespace AND relkind='r' ORDER BY relname`;
    const nums = {};
    for (const { relname } of tables)
      nums[relname] = (await tx`select count(*)::int n from ${tx('uscan.' + relname)}`)[0].n;
    return nums;
  }

  const before = await sql.begin(verifyWorkflow);
  assert.deepEqual(before, baseline);
  assert.deepEqual(await dataState(sql), expectedData);
  const [role] = await sql`select has_schema_privilege('uscan_workflow','auth','USAGE') auth`;
  assert.equal(role.auth, false);
  console.info('Restauración verificada. Siete versiones, esquema, datos y permisos del flujo.');
  await installAuditory(sql);
  const after = await sql.begin(verifyAuditory);
  assert.deepEqual({ ...before, constraints: after.constraints, routines: after.routines }, after);
  assert.equal(after.constraints[0], 83);
  assert.equal(after.routines[0], 52);
  assert.deepEqual(await dataState(sql, true), expectedData);
  await writeFile(new URL('auditory-inventory.json', file), JSON.stringify({ before, after }));
  console.info('Inventario esperado tras la migración auditiva verificado.');
}
export async function installAuditory(sql) {
  const ddl = await readFile(
    new URL('../../../supabase/migrations/20261212000500_auditory_v1.sql', import.meta.url),
    'utf8',
  );
  await sql.begin(async (tx) => {
    await tx.unsafe(ddl).simple();
    const [row] =
      await tx`SELECT has_function_privilege('anon','public.uscan_auditory_v1(uuid,jsonb)','EXECUTE') AS anon,
    has_function_privilege('authenticated','uscan.station_plan_v1(text,uuid,jsonb)','EXECUTE') AS internal,
    has_function_privilege('authenticated','public.uscan_auditory_v1(uuid,jsonb)','EXECUTE') AS participant,
    (SELECT count(*)::int FROM pg_class WHERE relnamespace='uscan'::regnamespace AND relrowsecurity) AS tables`;
    assert.deepEqual({ ...row }, { anon: false, internal: false, participant: true, tables: 18 });
  });
}
export async function testAuditory(sql, student, session, mode) {
  const [run] = await student(
    (tx) =>
      tx`SELECT public.uscan_station(${session},(SELECT id FROM public.uscan_station_catalog() WHERE code='auditory'),false) id`,
  );
  const request = async (command = null) =>
    (
      await student(
        (tx) =>
          tx`SELECT public.uscan_auditory_v1(${session},${command === null ? null : tx.json(command)}) plan`,
      )
    )[0].plan;
  const send = (kind, fields = {}) => request({ key: randomUUID(), kind, ...fields });
  const plan = await request();
  assert.equal(plan.length, 4);
  await assert.rejects(send('finish'), { code: '23514' });
  await assert.rejects(send('start', { code: 'reading', viewport: 'compact' }), { code: '23514' });
  for (const { code } of plan) {
    const start = { kind: 'start', code, key: randomUUID(), viewport: 'compact' };
    const [a, b] = await Promise.all([request(start), request(start)]);
    assert.deepEqual(a, b);
    if (mode === 'skip' || (mode === 'partial' && code === 'sequence')) {
      await send('skip', { code, item: 1 });
      continue;
    }
    for (const item of [1, 2, 3]) {
      if (mode === 'partial' && code === 'messages' && item === 1) {
        await send('skip_item', { code, item });
        continue;
      }
      const command = {
        key: randomUUID(),
        kind: 'answer',
        code,
        item,
        answer: 'option_1',
        ms: 238,
        adaptations: ['linear'],
      };
      await assert.rejects(request(command), { code: '23514' });
      const listen = { key: randomUUID(), kind: 'listen', code, item };
      await Promise.all([request(listen), request(listen)]);
      if (item === 1) {
        await send('help', { code, item });
        await send('interrupt', { code, item });
        assert.equal((await request()).find((r) => r.code === code).state, 'interrupted');
        await send('resume', { code, viewport: 'wide' });
        const replay = { ...listen, key: randomUUID() };
        await Promise.all([request(replay), request(replay)]);
        await assert.rejects(
          request({ ...command, answer: code === 'pairs' ? 'option_3' : 'option_4' }),
          { code: '23514' },
        );
      }
      const results = await Promise.allSettled([
        request(command),
        request({ ...command, key: randomUUID() }),
      ]);
      assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
      const rejected = results.find((r) => r.status === 'rejected');
      assert.equal(rejected.reason.code, '23514');
      if (results[0].status === 'fulfilled')
        assert.deepEqual(await request(command), results[0].value);
    }
  }
  const final = await send('finish');
  assert.deepEqual(await send('finish'), final);
  assert.ok(final.every((r) => r.closed && r.done === 3));
  const n = { complete: 12, partial: 8, skip: 0 }[mode];
  assert.equal(
    final.reduce((sum, r) => sum + r.answered, 0),
    n,
  );
  const [counts] =
    await sql`SELECT count(*) FILTER(WHERE e.kind='listen')::int plays, count(*) FILTER(WHERE e.kind='replay')::int repeats,
  count(*) FILTER(WHERE e.kind='adaptation_on')::int adaptations FROM uscan.interaction_events e JOIN uscan.activity_runs a ON a.id=e.activity_run_id WHERE run_id=${run.id}`;
  assert.deepEqual(
    { ...counts },
    { plays: n, repeats: mode === 'skip' ? 0 : mode === 'complete' ? 4 : 2, adaptations: n },
  );
  const [answers] =
    await sql`SELECT count(*)::int n, count(DISTINCT (activity_id,stimulus_no))::int stimuli FROM uscan.responses WHERE run_id=${run.id} AND duration_ms=238`;
  assert.deepEqual({ ...answers }, { n, stimuli: n });
  console.info('Auditiva', mode, counts);
  return request;
}
