import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import console from 'node:console';
import { verifyTechnological } from '../scripts/activity-schema.mjs';
import { generateTypes } from '../scripts/generate-db-types.mjs';
import { supportHttp } from './support-http.mjs';

export async function testInstitutional(sql, owner, other, generate) {
  const [local] = await sql`select inet_server_addr()=inet '127.0.0.1' as ok`;
  assert.ok(local.ok);
  await sql.begin(async (tx) => {
    for (const file of [
      '20261214000200_institutional_audit_v1.sql',
      '20261214000300_institutional_cases_v1.sql',
      '20261215000100_participation_sharing.sql',
    ]) {
      const script = await readFile(
        new URL('../../../supabase/migrations/' + file, import.meta.url),
        'utf8',
      );
      await tx.unsafe(script).simple();
    }
  });
  const snap = await sql.begin('read only', verifyTechnological);
  console.info('Inventario del panel', snap.tables, snap.fk, snap.indexes[0], snap.policies[0]);
  if (generate) await generateTypes(sql);
  const coord = randomUUID(),
    advisor = randomUUID(),
    next = randomUUID();
  await sql`insert into auth.users values (${coord}),(${advisor}),(${next})`;
  await sql`insert into uscan.staff_roles(user_id,role,work_label) values
   (${coord},'coordinator',null),(${coord},'advisor','Dual'),(${advisor},'advisor','A'),(${next},'advisor','B')`;
  const as = (actor, fn) =>
    sql.begin(async (tx) => {
      await tx`select set_config('request.jwt.claim.sub',${actor},true)`;
      await tx`set local role authenticated`;
      return fn(tx);
    });
  const [v] =
    await sql`select id from uscan.consent_versions where purpose='support' order by effective_at desc limit 1`;
  const [type] =
    await sql`update uscan.support_types set enabled=true where code='LOCAL' returning id`;
  const [consent] = await as(
    owner,
    (tx) => tx`select public.uscan_decide(${v.id},'accepted') as id`,
  );
  const create = async () =>
    (
      await as(
        owner,
        (tx) =>
          tx`select public.uscan_support_action_v1('create',gen_random_uuid(),null,null,${type.id},${consent.id}) as item`,
      )
    )[0].item.id;
  const id = await create();
  const read = async (
    actor,
    view,
    ref = null,
    role = actor === coord ? 'coordinator' : 'advisor',
  ) =>
    (
      await as(
        actor,
        (tx) => tx`select public.uscan_institutional_read_v1(${role},${view},${ref}) as item`,
      )
    )[0].item;
  const act = async (
    actor,
    cmd,
    revision,
    label = null,
    code = null,
    op = randomUUID(),
    ref = id,
  ) =>
    (
      await as(
        actor,
        (tx) =>
          tx`select public.uscan_institutional_action_v1(${cmd},${ref},${revision},${op},${label},${code}) as item`,
      )
    )[0].item;
  const blocked = { code: '42501' },
    missing = { code: 'P0002' },
    changed = { code: '23514' };
  await assert.rejects(read(other, 'queue'), blocked);
  await assert.rejects(read(advisor, 'summary'), blocked);
  await assert.rejects(read(coord, 'student', id), blocked);
  await assert.rejects(read(owner, 'detail', id, 'coordinator'), missing);
  assert.equal((await read(coord, 'summary')).pending, 1);
  assert.equal((await read(coord, 'queue')).items.length, 1);
  assert.deepEqual(await read(coord, 'advisors', id), ['A', 'B']);
  assert.equal((await read(advisor, 'queue')).items.length, 0);
  await assert.rejects(act(coord, 'assign', 1, 'Dual'), changed);
  await assert.rejects(
    as(
      coord,
      (tx) =>
        tx`select public.uscan_support_action_v1('assign',gen_random_uuid(),${id},1,null,null,${coord})`,
    ),
    changed,
  );
  await act(coord, 'assign', 1, 'A');
  await assert.rejects(act(advisor, 'assign', 2, 'B'), blocked);
  await assert.rejects(read(next, 'detail', id), missing);
  assert.equal((await read(advisor, 'students')).items.length, 1);
  assert.equal((await read(advisor, 'student', id)).revision, 2);
  await act(advisor, 'review', 2);
  await act(advisor, 'start', 3);
  await assert.rejects(act(advisor, 'follow_up', 4, null, 'guidance_v1'), changed);
  // Activación exclusiva en la base efímera.
  await sql.unsafe(
    "create or replace function uscan.institutional_codes_v1() returns text[] language sql stable set search_path=pg_catalog,pg_temp as $$ select array['guidance_v1','information_v1']::text[] $$",
  );
  const key = randomUUID();
  const results = await Promise.all(
    [1, 2, 3].map(() => act(advisor, 'follow_up', 4, null, 'guidance_v1', key)),
  );
  assert.equal(results.filter((r) => !r.replayed).length, 1);
  await assert.rejects(act(advisor, 'follow_up', 4, null, 'information_v1', key), {
    code: '23505',
  });
  const detail = await read(advisor, 'detail', id);
  assert.equal(detail.events.at(-1).code, 'guidance_v1');
  assert.ok(!JSON.stringify(detail).includes(owner));
  assert.ok(!(await read(coord, 'detail', id)).events.some((e) => e.action === 'follow_up'));
  assert.ok(
    !JSON.stringify(
      await as(owner, (tx) => tx`select public.uscan_support_read_v1('detail',0,${id})`),
    ).includes('guidance_v1'),
  );
  await act(coord, 'assign', 5, 'B');
  await assert.rejects(read(advisor, 'detail', id), missing);
  await assert.rejects(act(advisor, 'finish', 6), missing);
  await act(next, 'finish', 6);
  await assert.rejects(read(next, 'detail', id), missing);
  const [audit] = await sql`select count(*) filter(where event_revision is not null)::int as writes,
   count(*) filter(where operation='follow_up')::int as notes from uscan.institutional_audit where referral_id=${id}`;
  assert.deepEqual({ ...audit }, { writes: 6, notes: 1 });
  await assert.rejects(
    as(coord, (tx) => tx`select * from uscan.institutional_audit`),
    blocked,
  );
  await assert.rejects(
    as(coord, (tx) => tx`select * from uscan.indicator_calculations`),
    blocked,
  );
  await assert.rejects(
    as(coord, (tx) => tx`select * from public.uscan_case_queue()`),
    blocked,
  );
  await assert.rejects(
    as(advisor, (tx) => tx`select public.uscan_case_contact(${id})`),
    blocked,
  );
  await sql`revoke insert(actor_id,actor_role,operation,purpose,referral_id,event_revision,request_id) on uscan.institutional_audit from uscan_workflow`;
  await assert.rejects(read(coord, 'summary'), blocked);
  await sql`grant insert(actor_id,actor_role,operation,purpose,referral_id,event_revision,request_id) on uscan.institutional_audit to uscan_workflow`;
  const { testSharing } = await import('./sharing.mjs');
  await testSharing({ sql, as, owner, other, advisor, next, coord, type, consent, act, create });
  const ref = await create();
  await supportHttp(as, owner, other, type.id, consent.id, {
    actors: { coord, advisor, next },
    async run(call) {
      const c = { role: 'coordinator' },
        a = { role: 'advisor', id: ref };
      await call('access', 401, undefined, undefined, '');
      await call('access', 403, undefined, undefined, 'other');
      assert.equal((await call('access', 200, undefined, undefined, 'coord')).coordinator, true);
      await call('summary', 403, c, undefined, 'advisor');
      assert.equal((await call('summary', 200, c, undefined, 'coord')).unassigned, 1);
      const search = (body, status = 200) =>
        call('referrals/search', status, { ...c, ...body }, undefined, 'coord');
      await search({ studentId: owner }, 400);
      await search({ from: '2026-02-01', until: '2026-01-01' }, 400);
      assert.equal(
        (await search({ type: type.id, state: 'pending', unassigned: true })).items[0].id,
        ref,
      );
      assert.equal((await search({ until: '2001-01-01' })).items.length, 0);
      assert.deepEqual(
        await call('referrals/advisors', 200, { ...c, id: ref }, undefined, 'coord'),
        ['A', 'B'],
      );
      const assign = { ...c, id: ref, revision: 1, label: 'A' };
      await call('referrals/assign', 400, assign, undefined, 'coord');
      await call('referrals/assign', 200, assign, randomUUID(), 'coord');
      await call('referrals/detail', 404, a, undefined, 'next');
      assert.equal((await call('students/context', 200, a, undefined, 'advisor')).revision, 2);
      const send = (path, revision, status = 200, extra = {}) =>
        call('referrals/' + path, status, { ...a, revision, ...extra }, randomUUID(), 'advisor');
      await send('finish', 2, 409);
      await send('review', 2);
      await send('start', 3);
      await send('follow-up', 4, 400, { code: 'texto libre' });
      await send('follow-up', 4, 200, { code: 'information_v1' });
      await send('finish', 5);
      await call('referrals/detail', 404, a, undefined, 'advisor');
    },
  });
  const second = await create();
  await assert.rejects(
    as(
      advisor,
      (tx) => tx`update uscan.staff_roles set work_label='Nueva' where user_id=${advisor}`,
    ),
    blocked,
  );
  await assert.rejects(
    as(
      advisor,
      (tx) => tx`insert into uscan.staff_roles(user_id,role) values (${advisor},'coordinator')`,
    ),
    blocked,
  );
  const racing = await Promise.allSettled(
    ['A', 'B'].map((label) => act(coord, 'assign', 1, label, null, randomUUID(), second)),
  );
  assert.equal(racing.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(racing.find((r) => r.status === 'rejected').reason.code, '23514');
  const selected = (await read(coord, 'detail', second)).label === 'A' ? advisor : next;
  await sql`delete from uscan.staff_roles where user_id=${selected} and role='advisor'`;
  await assert.rejects(read(selected, 'detail', second), blocked);
  const released = await read(coord, 'detail', second);
  assert.equal(released.events.at(-1).action, 'release');
  assert.equal(released.assigned, false);
  const remaining = selected === advisor ? next : advisor;
  await act(coord, 'assign', 3, remaining === advisor ? 'A' : 'B', null, randomUUID(), second);
  const options = await sql`insert into uscan.support_types(code,name,purpose,enabled)
    select 'LOCAL_'||i,'Ensayo '||i,'Solo prueba temporal',true from generate_series(1,10) i returning id`;
  for (const option of options)
    await as(
      owner,
      (tx) =>
        tx`select public.uscan_support_action_v1('create',gen_random_uuid(),null,null,${option.id},${consent.id})`,
    );
  const firstPage = await read(coord, 'queue');
  assert.equal(firstPage.next, 10);
  assert.equal(firstPage.items.length, 10);
  const [{ page }] = await as(
    coord,
    (tx) =>
      tx`select public.uscan_institutional_read_v1('coordinator','queue',p_offset=>${firstPage.next}) as page`,
  );
  assert.equal(page.next, null);
  assert.equal(page.items.length, 1);
  assert.equal(new Set([...firstPage.items, ...page.items].map((r) => r.id)).size, 11);
  assert.deepEqual(await read(coord, 'summary'), {
    pending: 11,
    unassigned: 10,
    in_review: 0,
    in_support: 0,
  });
  assert.equal((await read(remaining, 'queue')).items.length, 1);
  assert.equal((await read(owner, 'queue', null, 'coordinator')).items.length, 0);
  await as(owner, (tx) => tx`select public.uscan_withdraw(${consent.id})`);
  await assert.rejects(read(remaining, 'detail', second), missing);
  await assert.rejects(act(remaining, 'review', 4, null, null, randomUUID(), second));
  assert.equal(
    (await sql`select count(*)::int as n from uscan.referral_events where referral_id=${second}`)[0]
      .n,
    4,
  );
  const [permissions] =
    await sql`select count(*)::int as n from pg_proc p join pg_roles u on u.oid=p.proowner
     where p.pronamespace='public'::regnamespace and p.proname in ('uscan_institutional_action_v1','uscan_institutional_read_v1')
     and p.prosecdef and not u.rolcanlogin and not u.rolbypassrls and u.rolname='uscan_workflow'
     and has_function_privilege('authenticated',p.oid,'EXECUTE')
     and not has_function_privilege('anon',p.oid,'EXECUTE') and not has_function_privilege('service_role',p.oid,'EXECUTE')`;
  assert.equal(permissions.n, 2);
  assert.equal((await read(coord, 'queue')).items.length, 0);
  console.info(
    '9.12 verificada: auditoría, aislamiento, actuación idempotente, reasignación, cierre y retirada.',
  );
}
