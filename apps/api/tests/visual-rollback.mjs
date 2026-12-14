// Ejecutar explícitamente. No forma parte de npm test. Toda escritura es transitoria.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { argv } from 'node:process';
import console from 'node:console';
import { withDatabase } from '../scripts/schema-db.mjs';

const auditory = argv.includes('--auditory');
const testTag = auditory ? 'USCAN-TEST-96-' : 'USCAN-TEST-95-';
const subjects = [randomUUID(), randomUUID(), randomUUID()];
const checks = [];
async function exercise(tx, uid, index) {
  const tag = testTag + uid;
  const [guard] =
    await tx`SELECT NOT EXISTS (SELECT FROM pg_trigger WHERE tgrelid='auth.users'::regclass AND NOT tgisinternal) safe`;
  assert.equal(guard.safe, true);
  await tx`INSERT INTO auth.users(id) VALUES (${uid})`;
  const [profile] = await tx`WITH p AS (
    INSERT INTO uscan.programs(code,name) VALUES (${tag},'PRUEBA TRANSITORIA U-SCAN') RETURNING id
  ), t AS (
    INSERT INTO uscan.academic_periods(code,starts_on,ends_on) VALUES (${tag},current_date,current_date) RETURNING id
  ) INSERT INTO uscan.students(user_id,program_id,entry_period_id) SELECT ${uid},p.id,t.id FROM p,t RETURNING id`;
  const [document] = await tx`INSERT INTO uscan.consent_versions(purpose,version,body,effective_at)
    VALUES ('screening',${2100000000 + index},${tag},clock_timestamp()-interval '1 second') RETURNING id`;
  const identify = async (
    id,
  ) => tx`SELECT set_config('request.jwt.claim.sub',${index === 0 ? id : ''},true),
    set_config('request.jwt.claims',${JSON.stringify({ sub: id, role: 'authenticated' })},true)`;
  await identify(uid);
  await tx`SET LOCAL ROLE authenticated`;
  const [access] = await tx`SELECT * FROM public.uscan_my_access()`;
  assert.equal(access.student, true);
  const [consent] = await tx`SELECT public.uscan_decide(${document.id},'accepted') id`;
  const [session] = await tx`SELECT public.uscan_start(${consent.id}) id`;
  const [run] =
    await tx`SELECT public.uscan_station(${session.id},(SELECT id FROM public.uscan_station_catalog() WHERE code=${auditory ? 'auditory' : 'visual'}),false) id`;
  const call = async (arg = null, connection = tx) => {
    const [r] = auditory
      ? await connection`SELECT public.uscan_auditory_v1(${session.id},${arg === null ? null : connection.json(arg)}) data`
      : await connection`SELECT public.uscan_visual_v1(${session.id},${arg === null ? null : connection.json(arg)}) data`;
    return r.data;
  };
  const send = (kind, extra = {}) => call({ key: randomUUID(), kind, ...extra });
  const [identity] = await tx`SELECT pg_backend_pid() pid,clock_timestamp()::text started`;
  const plan = await call();
  assert.equal(plan.length, 4);
  assert.ok(plan.every((r) => r.total === 3 && r.state === 'pending' && !r.closed));
  await assert.rejects(
    tx.savepoint((sp) => call({ kind: 'finish', key: randomUUID() }, sp)),
    { code: '23514' },
  );
  await tx`SELECT pg_sleep(1)`;
  for (const { code } of plan) {
    const start = { key: randomUUID(), kind: 'start', code, viewport: 'compact' };
    const initial = await call(start);
    assert.deepEqual(await call(start), initial);
    if (index === 2 || (index === 1 && code === (auditory ? 'sequence' : 'contrast'))) {
      const skip = { kind: 'skip', code, key: randomUUID(), item: 1 };
      const skipped = await call(skip);
      assert.deepEqual(await call(skip), skipped);
      continue;
    }
    if (code === (auditory ? 'everyday' : 'symbols')) {
      for (const kind of ['help', 'pause', 'resume', 'interrupt', 'resume']) {
        const next = await send(
          kind,
          kind === 'resume' ? { code, viewport: 'medium' } : { code, item: 1 },
        );
        const state = { pause: 'paused', interrupt: 'interrupted' }[kind] ?? 'active';
        assert.equal(next.find((r) => r.code === code).state, state);
      }
    }
    for (const item of [1, 2, 3]) {
      if (index === 1 && code === (auditory ? 'messages' : 'reading') && item === 2) {
        await send('skip_item', { code, item });
        continue;
      }
      const command = {
        kind: 'answer',
        key: randomUUID(),
        item,
        code,
        answer: 'option_1',
        ms: 210,
        adaptations: ['contrast', 'linear'],
      };
      if (auditory) {
        if (item === 1)
          await assert.rejects(
            tx.savepoint((sp) => call(command, sp)),
            { code: '23514' },
          );
        const listen = { key: randomUUID(), kind: 'listen', item, code };
        const heard = await call(listen);
        assert.deepEqual(await call(listen), heard);
        if (item === 1) {
          const repeat = { ...listen, key: randomUUID() };
          assert.deepEqual(await call(repeat), heard);
          assert.deepEqual(await call(repeat), heard);
          await assert.rejects(
            tx.savepoint((sp) =>
              call({ ...command, answer: code === 'pairs' ? 'option_3' : 'option_4' }, sp),
            ),
            { code: '23514' },
          );
        }
      }
      const received = await call(command);
      assert.deepEqual(await call(command), received);
      if (item === 1 && code === (auditory ? 'everyday' : 'symbols')) {
        await assert.rejects(
          tx.savepoint((sp) => call({ ...command, adaptations: [] }, sp)),
          { code: '23505' },
        );
        assert.deepEqual(await call(), received);
      }
    }
  }
  const closed = await send('finish');
  assert.deepEqual(await send('finish'), closed);
  assert.deepEqual(await call(), closed);
  assert.ok(closed.every((r) => r.closed && r.done === 3));
  const expected = [12, 8, 0][index];
  assert.equal(
    closed.reduce((n, r) => n + r.answered, 0),
    expected,
  );
  const [saved] = await tx`SELECT
    (SELECT count(*)::int FROM public.uscan_runs() WHERE screening_id=${session.id} AND completed_at IS NOT NULL) AS completed,
    (SELECT count(*)::int FROM uscan.activity_runs WHERE run_id=${run.id}) AS planned,
    (SELECT count(distinct(activity_id,stimulus_no))::int FROM uscan.responses WHERE run_id=${run.id} AND duration_ms=210) AS items,
    (SELECT count(*)::int FROM public.uscan_responses() WHERE run_id=${run.id}) AS attempts,
    (SELECT count(*)::int FROM uscan.interaction_events e JOIN uscan.activity_runs a ON a.id=e.activity_run_id
      WHERE a.run_id=${run.id} AND kind='adaptation_on') AS adapted`;
  assert.deepEqual(
    { ...saved },
    { completed: 1, planned: 4, items: expected, attempts: expected, adapted: 2 * expected },
  );
  if (auditory) {
    const [counts] =
      await tx`SELECT count(*) filter(where kind='listen')::int plays,count(*) filter(where kind='replay')::int repeats FROM uscan.interaction_events e JOIN uscan.activity_runs a ON a.id=e.activity_run_id WHERE a.run_id=${run.id}`;
    assert.deepEqual({ ...counts }, { plays: expected, repeats: [4, 3, 0][index] });
    console.info('Auditiva', index, { ...counts });
  }
  await identify(randomUUID());
  await assert.rejects(
    tx.savepoint((sp) => call(null, sp)),
    { code: '42501' },
  );
  const [hidden] = await tx`SELECT count(*)::int n FROM uscan.activity_runs WHERE run_id=${run.id}`;
  assert.equal(hidden.n, 0);
  await identify(uid);
  await tx`SELECT public.uscan_withdraw(${consent.id})`;
  await assert.rejects(
    tx.savepoint((sp) => call(null, sp)),
    { code: '23514' },
  );
  const [end] = await tx`SELECT clock_timestamp()::text ended`;
  checks.push({ index, ...identity, ...end, profile: profile.id });
  console.info(auditory ? 'Prueba 9.6' : 'Prueba 9.5', index, { ...saved });
}

await Promise.all(
  subjects.map((uid, i) =>
    withDatabase(async (db) => {
      const rollback = new Error('ROLLBACK_TEST');
      try {
        await db.begin(async (tx) => {
          await exercise(tx, uid, i);
          throw rollback;
        });
      } catch (err) {
        if (err !== rollback) {
          console.error(
            'Falló escenario',
            i,
            err.code,
            err.stack?.split('\n').find((l) => l.includes('visual-rollback.mjs')),
          );
          throw err;
        }
      }
    }),
  ),
);
await withDatabase(async (db) => {
  const [clean] = await db`SELECT
 (SELECT count(*)::int FROM auth.users WHERE id IN ${db(subjects)}) accounts,
 (SELECT count(*)::int FROM uscan.students WHERE user_id IN ${db(subjects)}) profiles,
 (SELECT count(*)::int FROM uscan.consent_versions WHERE body IN ${db(subjects.map((u) => testTag + u))}) documents`;
  assert.deepEqual({ ...clean }, { accounts: 0, profiles: 0, documents: 0 });
  console.info('Tras la reversión', { ...clean });
  assert.equal(new Set(checks.map((c) => c.pid)).size, 3);
  assert.ok(
    Math.max(...checks.map((c) => Date.parse(c.started))) <
      Math.min(...checks.map((c) => Date.parse(c.ended))),
  );
  console.info('Tres sesiones PostgreSQL simultáneas verificadas.');
});
