import { readFile, writeFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { randomUUID, createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import console from 'node:console';
import { verifyAuditory, verifyCognitive } from '../scripts/activity-schema.mjs';

// Solo lo invoca el clúster efímero de consent-concurrency.mjs.
export async function installCognitive(sql) {
  const before = await sql.begin(verifyAuditory);
  const source = await readFile(
    new URL('../../../supabase/migrations/20261212000600_cognitive_v1.sql', import.meta.url),
    'utf8',
  );
  await sql.begin(async (tx) => {
    await tx.unsafe(source).simple();
    const after = await verifyCognitive(tx);
    assert.deepEqual(
      { ...before, constraints: after.constraints, routines: after.routines },
      after,
    );
    assert.equal(after.constraints[0], before.constraints[0]);
    const [permissions] =
      await tx`SELECT has_function_privilege('authenticated','public.uscan_cognitive_v1(uuid,jsonb)','EXECUTE') AS participant,
      has_function_privilege('anon','public.uscan_cognitive_v1(uuid,jsonb)','EXECUTE') AS anon,
      has_function_privilege('service_role','public.uscan_cognitive_v1(uuid,jsonb)','EXECUTE') AS service,
      has_function_privilege('authenticated','uscan.cognitive_orders_v1(text,integer)','EXECUTE') AS answers`;
    assert.deepEqual(
      { ...permissions },
      { participant: true, anon: false, service: false, answers: false },
    );
  });
  console.info(
    'Cognitiva instalada solo en PostgreSQL local. RLS, índices y permisos verificados.',
  );
}
const solutions = {
  instructions: ['2', '3.1', '4.2.3'],
  memory: ['2.1', '3.1.2', '2.4.1.3'],
  target: ['2', '5', '4'],
  steps: ['2.3.1', '3.1.4.2', '4.2.1.3'],
};
export async function testCognitive(sql, student, session, mode, stranger) {
  const [run] = await student(
    (tx) =>
      tx`SELECT public.uscan_station(${session},(SELECT id FROM public.uscan_station_catalog() WHERE code='cognitive'),false) id`,
  );
  const call = async (cmd = null) =>
    (
      await student(
        (tx) =>
          tx`SELECT public.uscan_cognitive_v1(${session},${cmd === null ? null : tx.json(cmd)}) plan`,
      )
    )[0].plan;
  const send = (kind, fields = {}) => call({ key: randomUUID(), kind, ...fields });
  await assert.rejects(
    sql.begin(async (tx) => {
      await tx`select set_config('request.jwt.claim.sub',${stranger},true)`;
      await tx`SET LOCAL ROLE authenticated`;
      await tx`select public.uscan_cognitive_v1(${session},null)`;
    }),
    { code: '42501' },
  );
  const plan = await call();
  assert.equal(plan.length, 4);
  await assert.rejects(send('finish'), { code: '23514' });
  for (const { code } of plan) {
    await send('start', { code, viewport: 'compact' });
    const row = (rows) => rows.find((r) => r.code === code);
    for (const item of [1, 2, 3]) {
      const base = { code, item, layout: 'compact.linear.large.contrast', attempt: null };
      if (mode === 'skip' || (mode === 'partial' && code === 'target')) {
        await send('skip', base);
        break;
      }
      if (mode === 'partial' && item === 3 && code === 'instructions') {
        await send('skip_item', base);
        continue;
      }
      const show = { ...base, key: randomUUID(), kind: 'present' };
      const first = row(await call(show));
      assert.equal(first.attempt, show.key);
      assert.equal(row(await call(show)).model, undefined);
      assert.equal(row(await call()).model, undefined);
      await assert.rejects(send('present', base), { code: '23514' });
      base.attempt = first.attempt;
      if (code === 'target' && item === 1) {
        const changed = {
          ...base,
          key: randomUUID(),
          kind: 'mode',
          layout: 'wide.grid.base.standard',
        };
        assert.deepEqual(await call(changed), await call(changed));
        await assert.rejects(call({ ...changed, key: randomUUID(), layout: 'unknown' }), {
          code: '23514',
        });
        await assert.rejects(call({ ...changed, layout: base.layout }), { code: '23505' });
      }
      const answer = {
        ...base,
        key: randomUUID(),
        kind: 'answer',
        answer: solutions[code][item - 1],
        ms: 321,
        edits: 2,
        adaptations: ['linear', 'text_enlargement', 'contrast'],
      };
      if (code === 'memory') {
        assert.equal(first.model, answer.answer);
        await assert.rejects(call(answer), { code: '23514' });
        await send('exposure', { ...base, ms: 987 });
        await assert.rejects(send('exposure', { ...base, ms: 987 }), { code: '23514' });
        if (item === 1) {
          await send('help', base);
          await send('interrupt', base);
          await send('resume', { code, viewport: 'wide' });
          await assert.rejects(call(answer), { code: '23514' });
          const restart = row(await send('present', base));
          assert.equal(restart.model, first.model);
          assert.notEqual(restart.attempt, first.attempt);
          await send('exposure', { ...base, attempt: restart.attempt, ms: 643 });
          await assert.rejects(call(answer), { code: '23514' });
          answer.attempt = restart.attempt;
        }
      } else assert.equal(first.model, undefined);
      if (code === 'steps' && item === 2 && mode === 'complete') answer.answer = '3.4.1.2';
      if (code === 'instructions' && item === 1) answer.answer = '4';
      await assert.rejects(call({ ...answer, answer: '1.1' }), { code: '23514' });
      const [one, two] = await Promise.all([call(answer), call(answer)]);
      assert.deepEqual(one, two);
      assert.equal(row(one).done, item);
      assert.equal(row(one).attempt, null);
      await assert.rejects(call({ ...answer, edits: 9 }), { code: '23505' });
      await assert.rejects(call({ ...answer, key: randomUUID() }), { code: '23514' });
    }
  }
  const final = await send('finish');
  assert.deepEqual(final, await send('finish'));
  assert.ok(final.every((r) => r.closed && r.done === 3));
  const n = { complete: 12, partial: 8, skip: 0 }[mode];
  const [stats] = await sql`SELECT
 (select count(*)::int from uscan.responses where run_id=${run.id} and duration_ms=321) responses,
 count(*) filter(where e.kind='comparison' and detail='yes')::int matched,
 count(*) filter(where e.kind='comparison' and detail='no')::int different,
 count(*) filter(where e.kind='presentation_mode' and detail='wide.grid.base.standard')::int modes,
 count(*) filter(where e.kind='restart')::int repeated,
 count(*) filter(where e.kind='exposure' and detail in ('987','643'))::int exposures
 FROM uscan.activity_runs a JOIN uscan.interaction_events e ON a.id=e.activity_run_id WHERE run_id=${run.id}`;
  assert.deepEqual(
    { ...stats },
    {
      responses: n,
      matched: n ? n - 1 : 0,
      different: n ? 1 : 0,
      modes: mode === 'complete' ? 1 : 0,
      repeated: n ? 1 : 0,
      exposures: n ? 4 : 0,
    },
  );
  console.info('Cognitiva', mode, JSON.stringify(stats));
  return call;
}

// Solo en el clúster temporal, antes de insertar los datos de prueba.
export async function restoreCognitiveSnapshot(sql) {
  const file = new URL('../../../.backups/uscan-pre-20261212000600.sql', import.meta.url);
  const sha = (s) => createHash('sha256').update(s).digest('hex');
  const source = await readFile(file, 'utf8');
  const expected = JSON.parse(await readFile(new URL('cognitive-backup.json', file), 'utf8'));
  assert.equal(sha(source), '2ce4b5de080b3f0f981b59f318de8cc06d33e14af287e40869bb1d063a9235fe');
  assert.equal(sha(source), expected.sha);
  const conn = await sql.reserve();
  try {
    await conn.unsafe(source).simple();
  } finally {
    conn.release();
  }
  const history =
    await sql`SELECT version,statements,name FROM supabase_migrations.schema_migrations ORDER BY version`;
  assert.equal(history.length, 8);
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
      await sql`SELECT * FROM uscan.activities WHERE spec_ref NOT LIKE 'cognitive/v1/%' ORDER BY code`;
    assert.equal(sha(JSON.stringify({ stations, activities })), expected.fingerprint);
  }
  assert.deepEqual(await sql.begin(verifyAuditory), expected.before);
  await checkCatalogs(8);
  console.info('Restauración correcta. Ocho migraciones, 18 tablas, datos y permisos verificados.');
  await installCognitive(sql);
  const after = await sql.begin(verifyCognitive);
  assert.equal(after.routines[0], 56);
  await checkCatalogs(12);
  await writeFile(
    new URL('cognitive-inventory.json', file),
    JSON.stringify({ ...expected, after }),
  );
  console.info('Inventario de Cognitiva calculado sobre la copia restaurada.');
}
