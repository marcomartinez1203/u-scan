import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { randomUUID, createHash } from 'node:crypto';
import console from 'node:console';
import { campusMap, technologyCodes, technologyTasks } from '@u-scan/shared';
import { verifyCognitive, verifyTechnological } from '../scripts/activity-schema.mjs';
export async function installTechnology(sql) {
  const source = await readFile(
    new URL('../../../supabase/migrations/20261212000700_technological_v1.sql', import.meta.url),
    'utf8',
  );
  await sql.begin(async (tx) => {
    const before = await verifyCognitive(tx);
    await tx.unsafe(source).simple();
    const after = await verifyTechnological(tx);
    assert.deepEqual(
      { ...before, routines: after.routines, constraints: after.constraints },
      after,
    );
    for (const code of technologyCodes)
      for (const item of [1, 2, 3]) {
        const [r] = await tx`select uscan.technological_map_v1(${code},${item}) graph`;
        const graph = campusMap(code, item);
        for (const screen of Object.values(graph))
          for (const dest of Object.values(screen.actions)) assert.ok(graph[dest]);
        assert.deepEqual(
          r.graph,
          JSON.parse(
            JSON.stringify(
              Object.fromEntries(
                Object.entries(graph).map(([k, { actions, result }]) => [k, { actions, result }]),
              ),
            ),
          ),
        );
      }
    const [acl] =
      await tx`select has_function_privilege('anon','public.uscan_technological_v1(uuid,jsonb)','execute') anon,
 has_function_privilege('authenticated','uscan.technological_event_v1(uuid,smallint,jsonb)','execute') direct`;
    assert.deepEqual({ ...acl }, { anon: false, direct: false });
  });
}
const paths = {
  navigation: [
    ['classes', 'calendar', 'back', 'schedule', 'choose'],
    ['directory', 'resources', 'choose'],
    ['life', 'welfare', 'choose'],
  ],
  request: [
    ['invalid', 'match'],
    ['second_pm', 'first_maps', 'review'],
    ['other', 'edit', 'match'],
  ],
  submission: [
    ['guide', 'review'],
    ['projects', 'plan', 'review'],
    ['projects', 'plan', 'attach', 'report', 'attach', 'review'],
  ],
  settings: [
    ['directory', 'agenda', 'choose'],
    ['day', 'save'],
    ['second_pm', 'first_workshop', 'review'],
  ],
};
export async function testTechnology(sql, student, id, mode, stranger) {
  await student(
    (tx) =>
      tx`select public.uscan_station(${id},(select id from public.uscan_station_catalog() where code='technological'),false)`,
  );
  const call = async (cmd) =>
    (
      await student(
        (tx) => tx`select public.uscan_technological_v1(${id},${cmd ? tx.json(cmd) : null}) plan`,
      )
    )[0].plan;
  await assert.rejects(
    sql.begin(async (tx) => {
      await tx`select set_config('request.jwt.claim.sub',${stranger},true)`;
      await tx`set local role authenticated`;
      await tx`select public.uscan_technological_v1(${id},null)`;
    }),
    { code: '42501' },
  );
  for (const code of technologyCodes) {
    const send = (kind, fields = {}) => call({ key: randomUUID(), code, kind, ...fields });
    await send('start', { viewport: 'compact' });
    for (const item of [1, 2, 3]) {
      const fields = { item, attempt: null, layout: 'compact.grid.base.standard' };
      if (mode === 'skip' || (mode === 'partial' && item === 2)) {
        await send('skip', fields);
        break;
      }
      const row = (plan) => plan.find((r) => r.code === code);
      let current = row(await send('present', fields));
      fields.attempt = current.attempt;
      if (code === 'submission' && item === 1) {
        await send('help', fields);
        const stale = current;
        await send('interrupt', fields);
        await send('resume', { viewport: 'compact' });
        current = row(await send('present', fields));
        await assert.rejects(
          send('step', { ...fields, cursor: stale.cursor, move: 'guide', ms: 10 }),
          { code: '23514' },
        );
        fields.attempt = current.attempt;
        await send('mode', { ...fields, layout: 'compact.linear.large.contrast' });
        await assert.rejects(
          send('step', { ...fields, cursor: current.cursor, move: 'confirm', ms: 1 }),
          { code: '23514' },
        );
      }
      let screen = 'home';
      const graph = campusMap(code, item);
      await assert.rejects(
        send('answer', {
          ...fields,
          cursor: current.cursor,
          answer: 'match',
          ms: 10,
          adaptations: [],
        }),
        { code: '23514' },
      );
      const different = mode === 'partial' && code === 'navigation';
      for (const move of different ? ['directory', 'calendar', 'choose'] : paths[code][item - 1]) {
        const command = {
          ...fields,
          key: randomUUID(),
          kind: 'step',
          code,
          cursor: current.cursor,
          move,
          ms: 10,
        };
        const [a, b] = await Promise.all([call(command), call(command)]);
        assert.deepEqual(a, b);
        await assert.rejects(call({ ...command, key: randomUUID() }), { code: '23514' });
        current = row(a);
        screen = graph[screen].actions[move];
      }
      const answer = graph[screen].result;
      assert.equal(answer, different ? 'calendar' : technologyTasks[code].goals[item - 1]);
      await send('answer', { ...fields, cursor: current.cursor, answer, ms: 110, adaptations: [] });
    }
  }
  const end = await call({ kind: 'finish', key: randomUUID() });
  assert.deepEqual(end, await call());
  const n = end.reduce((sum, r) => sum + r.answered, 0);
  assert.equal(n, mode === 'complete' ? 12 : mode === 'partial' ? 4 : 0);
  assert.ok(end.every((r) => r.closed));
  const [stats] =
    await sql`select count(*) filter(where e.kind='comparison' and e.detail='no')::int different,
   count(*) filter(where e.kind='tech_step')::int steps,count(*) filter(where e.kind='tech_time')::int times
   from uscan.station_runs r join uscan.stations s on s.id=r.station_id join uscan.activity_runs a on a.run_id=r.id
   join uscan.interaction_events e on e.activity_run_id=a.id where s.code='technological' and r.screening_id=${id}`;
  assert.equal(stats.different, mode === 'partial' ? 1 : 0);
  assert.equal(stats.steps, stats.times);
  console.info('Tecnológica', mode, n, 'respuestas confirmadas');
  return () => call(null);
}

export async function restoreTechnologySnapshot(sql) {
  const file = new URL('../../../.backups/uscan-pre-20261212000700.sql', import.meta.url);
  const sha = (s) => createHash('sha256').update(s).digest('hex');
  const source = await readFile(file, 'utf8');
  const expected = JSON.parse(await readFile(new URL('technological-backup.json', file), 'utf8'));
  assert.equal(sha(source), 'a90337ad62e7ebe3b8f6371c0a2358df1b5a46c7af20f6c20c36b56d4b11f875');
  assert.equal(sha(source), expected.sha);
  const conn = await sql.reserve();
  try {
    await conn.unsafe(source).simple();
  } finally {
    conn.release();
  }
  const history =
    await sql`SELECT version,statements,name FROM supabase_migrations.schema_migrations ORDER BY version`;
  assert.equal(history.length, 9);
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
    const activities =
      await sql`SELECT * FROM uscan.activities WHERE spec_ref NOT LIKE 'technological/v1/%' ORDER BY code`;
    assert.equal(sha(JSON.stringify({ stations, activities })), expected.fingerprint);
  }
  assert.deepEqual(await sql.begin(verifyCognitive), expected.before);
  await checkCatalogs(12);
  console.info(
    'Restauración correcta. Nueve migraciones, 18 tablas, datos y permisos verificados.',
  );
  await installTechnology(sql);
  const after = await sql.begin(verifyTechnological);
  assert.equal(after.routines[0], 59);
  await checkCatalogs(16);
  await writeFile(
    new URL('technological-inventory.json', file),
    JSON.stringify({ ...expected, after }),
  );
  console.info('Inventario de Tecnológica calculado sobre la copia restaurada.');
}
