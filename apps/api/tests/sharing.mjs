import assert from 'node:assert/strict';
import console from 'node:console';
import { randomUUID } from 'node:crypto';
import { testAuditory } from './auditory-integration.mjs';
import { supportHttp } from './support-http.mjs';

export async function testSharing({
  sql,
  as,
  owner,
  other,
  advisor,
  next,
  coord,
  type,
  consent,
  act,
  create,
}) {
  const [local] = await sql`select inet_server_addr()=inet '127.0.0.1' as ok`;
  assert.ok(local.ok);
  const student = (fn) => as(owner, fn);
  const [v] =
    await sql`select id from uscan.consent_versions where purpose='screening' order by effective_at desc limit 1`;
  const [sc] = await student((tx) => tx`select public.uscan_decide(${v.id},'accepted') id`);
  const [{ id: sessionId }] = await student((tx) => tx`select public.uscan_start(${sc.id}) id`);
  const caseId = await create();
  const assign = (revision, label) =>
    act(coord, 'assign', revision, label, null, randomUUID(), caseId);
  const opts = () =>
    student((tx) => tx`select public.uscan_sharing_v1('options',${sessionId}) data`);
  await assert.rejects(opts(), { code: 'P0002' });
  await testAuditory(sql, student, sessionId, 'partial');
  await sql`insert into uscan.station_runs(screening_id,station_id) select ${sessionId},id from uscan.stations where code<>'auditory'`;
  await sql`update uscan.station_runs set completed_at=now() where screening_id=${sessionId} and completed_at is null`;
  await student((tx) => tx`select public.uscan_end(${sessionId},'completed')`);
  assert.deepEqual((await opts())[0].data.options, []);
  await assign(1, 'A');
  const directRead = (who) =>
    as(
      who,
      async (tx) => (await tx`select public.uscan_sharing_v1('read',null,${caseId}) data`)[0].data,
    );
  await assert.rejects(
    as(other, (tx) => tx`select public.uscan_sharing_v1('options',${sessionId})`),
    { code: 'P0002' },
  );
  await assert.rejects(
    as(advisor, (tx) => tx`select uscan.shared_counts_v1(${sessionId})`),
    { code: '42501' },
  );
  await assert.rejects(
    student((tx) => tx`select * from uscan.participation_shares`),
    { code: '42501' },
  );
  await assert.rejects(
    student((tx) => tx`update uscan.participation_shares set withdrawn_at=null`),
    { code: '42501' },
  );
  await supportHttp(as, owner, other, type.id, consent.id, {
    actors: { coord, advisor, next },
    async run(call) {
      const send = (body, status = 200, who = 'owner') =>
        call('results/sharing', status, body, undefined, who);
      const options = { action: 'options', sessionId };
      const read = { action: 'read', caseId };
      const share = { action: 'share', caseId, sessionId, assignment: 2, generation: 0 };
      await send(options, 401, '');
      await send({ ...share, actor: owner }, 400);
      await send(share, 404, 'other');
      await send(read, 403);
      await send(read, 404, 'coord');
      await send(read, 404, 'next');
      assert.deepEqual(await send(read, 200, 'advisor'), []);
      const preview = await send(options);
      assert.equal(preview.options[0].advisor, 'A');
      assert.ok(preview.counts.auditory > 0);
      assert.equal((await send(share)).options[0].shared, true);
      const [summary] = await send(read, 200, 'advisor');
      assert.deepEqual(Object.keys(summary).sort(), ['closedAt', 'counts']);
      assert.deepEqual(summary.counts, preview.counts);
      await send({ ...share, action: 'withdraw', generation: 1 });
      await send(share, 409);
      assert.deepEqual(await directRead(advisor), []);
      const race = await Promise.allSettled(
        [1, 2].map(() =>
          student((tx) => tx`select public.uscan_sharing_v1('share',${sessionId},${caseId},2,1)`),
        ),
      );
      assert.equal(race.filter((r) => r.status === 'fulfilled').length, 1);
      await assign(2, 'B');
      await assert.rejects(directRead(advisor), { code: 'P0002' });
      assert.deepEqual(await directRead(next), []);
      await assign(3, 'A');
      assert.deepEqual(await directRead(advisor), []);
      await send({ ...share, generation: 2 }, 409);
      await send({ ...share, generation: 2, assignment: 4 });
      assert.equal((await directRead(advisor)).length, 1);
      await student((tx) => tx`select public.uscan_withdraw(${sc.id})`);
      assert.deepEqual(await directRead(advisor), []);
    },
  });
  await student(
    (tx) => tx`select public.uscan_support_action_v1('cancel',gen_random_uuid(),${caseId},4)`,
  );
  await assert.rejects(directRead(advisor), { code: 'P0002' });
  console.info(
    'Resumen voluntario: propiedad, autorización, proyección, retirada, concurrencia, reasignación y cierre verificados.',
  );
}
