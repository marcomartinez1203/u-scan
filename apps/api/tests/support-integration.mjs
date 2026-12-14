import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import console from 'node:console';
import { verifyTechnological } from '../scripts/activity-schema.mjs';
import { generateTypes } from '../scripts/generate-db-types.mjs';

export async function testSupport(sql, owner, other, generate) {
  const [local] = await sql`select inet_server_addr()=inet '127.0.0.1' as ok`;
  assert.ok(local.ok);
  const migration = await readFile(
    new URL('../../../supabase/migrations/20261214000100_support_v1.sql', import.meta.url),
    'utf8',
  );
  await sql.begin((tx) => tx.unsafe(migration).simple());
  const snapshot = await sql.begin('read only', verifyTechnological);
  console.info(
    'Inventario de apoyo',
    snapshot.tables,
    snapshot.fk,
    snapshot.indexes[0],
    snapshot.policies[0],
  );
  const rights = await sql`select proname,prosecdef AND proowner='uscan_workflow'::regrole
    AND has_function_privilege('authenticated',oid,'execute')
    AND NOT has_function_privilege('anon',oid,'execute')
    AND NOT has_function_privilege('service_role',oid,'execute') as safe
    from pg_proc where pronamespace='public'::regnamespace and proname in
    ('uscan_support_types_v1','uscan_support_read_v1','uscan_support_action_v1')`;
  assert.equal(rights.length, 3);
  assert.ok(rights.every((r) => r.safe));
  if (generate) await generateTypes(sql);
  const advisor = randomUUID(),
    coordinator = randomUUID(),
    outsider = randomUUID();
  for (const uid of [owner, other, advisor, coordinator, outsider])
    await sql`insert into auth.users(id) values (${uid})`;
  await sql`insert into uscan.staff_roles values (${advisor},'advisor'),(${outsider},'advisor'),(${coordinator},'coordinator'),(${owner},'coordinator')`;
  const as = (actor, fn) =>
    sql.begin(async (tx) => {
      await tx`select set_config('request.jwt.claim.sub',${actor},true)`;
      await tx`set local role authenticated`;
      return fn(tx);
    });
  const [v] =
    await sql`insert into uscan.consent_versions(purpose,version,body,effective_at) values ('support',1,'Prueba local',now()) returning id`;
  const decide = async (decision) =>
    (await as(owner, (tx) => tx`select public.uscan_decide(${v.id},${decision}) as id`))[0].id;
  const [type] =
    await sql`insert into uscan.support_types(code,name,purpose) values ('LOCAL','Prueba local','Ensayo') returning id`;
  const catalog = async () =>
    (await as(owner, (tx) => tx`select public.uscan_support_types_v1() as data`))[0].data;
  assert.deepEqual(await catalog(), []);
  const action = async (
    actor,
    cmd,
    id = null,
    rev = null,
    op = randomUUID(),
    support = null,
    consent = null,
    assignee = null,
  ) =>
    (
      await as(
        actor,
        (tx) =>
          tx`select public.uscan_support_action_v1(${cmd},${op},${id},${rev},${support},${consent},${assignee}) as data`,
      )
    )[0].data;
  const read = async (actor, id = null, scope = id ? 'detail' : 'open') =>
    (await as(actor, (tx) => tx`select public.uscan_support_read_v1(${scope},0,${id}) as data`))[0]
      .data;
  const create = (consent, op = randomUUID()) =>
    action(owner, 'create', null, null, op, type.id, consent);
  await assert.rejects(create(await decide('declined')), { code: '23514' });
  const consent = await decide('accepted');
  await assert.rejects(create(consent), { code: '23514' });
  await sql`update uscan.support_types set enabled=true where id=${type.id}`;
  assert.equal((await catalog()).length, 1);
  const fresh = randomUUID();
  await sql`insert into auth.users(id) values (${fresh})`;
  await sql`insert into uscan.students(user_id,program_id,entry_period_id)
   select ${fresh},program_id,entry_period_id from uscan.students where user_id=${owner}`;
  const [allowed] = await as(
    fresh,
    (tx) => tx`select public.uscan_decide(${v.id},'accepted') as id`,
  );
  const requested = await action(fresh, 'create', null, null, randomUUID(), type.id, allowed.id);
  assert.equal((await read(fresh, requested.id)).state, 'pending');
  await assert.rejects(action(owner, 'create', null, null, randomUUID(), type.id, allowed.id), {
    code: 'P0002',
  });
  const key = randomUUID();
  const batch = await Promise.all(Array.from({ length: 6 }, () => create(consent, key)));
  assert.equal(new Set(batch.map((e) => e.id)).size, 1);
  assert.equal(batch.filter((e) => !e.replayed).length, 1);
  const { id } = batch[0];
  assert.equal((await read(owner)).items.length, 1);
  assert.equal((await read(owner, id)).state, 'pending');
  assert.equal((await read(other)).items.length, 0);
  await assert.rejects(read(other, id), { code: 'P0002' });
  await assert.rejects(action(other, 'cancel', id, 1), { code: 'P0002' });
  await assert.rejects(action(owner, 'cancel', id, 1, key), { code: '23505' });
  await assert.rejects(action(owner, 'assign', id, 1, randomUUID(), null, null, advisor), {
    code: 'P0002',
  });
  await assert.rejects(action(owner, 'review', id, 1), { code: '42501' });
  const assign = (rid, rev) =>
    action(coordinator, 'assign', rid, rev, randomUUID(), null, null, advisor);
  await assign(id, 1);
  await assert.rejects(action(outsider, 'review', id, 2), { code: 'P0002' });
  await assert.rejects(action(advisor, 'finish', id, 2), { code: '23514' });
  await action(advisor, 'review', id, 2);
  await sql`delete from uscan.staff_roles where user_id=${advisor}`;
  assert.equal((await read(owner, id)).needsAssignment, true);
  await sql`insert into uscan.staff_roles values (${advisor},'advisor')`;
  await assign(id, 4);
  await action(advisor, 'start', id, 5);
  await action(advisor, 'finish', id, 6);
  const item = await read(owner, id);
  assert.deepEqual(
    item.events.map((e) => e.state),
    ['pending', 'in_review', 'in_support', 'completed'],
  );
  assert.ok(!JSON.stringify(item).includes(advisor));
  await assert.rejects(action(owner, 'cancel', id, 7), { code: '23514' });
  for (const rev of [1, 3, 4]) {
    const { id: rid } = await create(consent);
    if (rev >= 3) {
      await assign(rid, 1);
      await action(advisor, 'review', rid, 2);
    }
    if (rev === 4) await action(advisor, 'start', rid, 3);
    const cancelKey = randomUUID();
    await action(owner, 'cancel', rid, rev, cancelKey);
    assert.equal((await action(owner, 'cancel', rid, rev, cancelKey)).replayed, true);
    assert.equal((await read(owner, rid)).state, 'cancelled');
  }
  assert.equal((await read(owner, null, 'history')).items.length, 4);
  const { supportHttp } = await import('./support-http.mjs');
  await supportHttp(as, owner, other, type.id, consent);
  const { id: race } = await create(consent);
  await assign(race, 1);
  await action(advisor, 'review', race, 2);
  await action(advisor, 'start', race, 3);
  const simultaneous = await Promise.allSettled([
    action(owner, 'cancel', race, 4),
    action(advisor, 'finish', race, 4),
  ]);
  assert.equal(simultaneous.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal((await read(owner, race)).revision, 5);
  for (const table of ['referral_events', 'referrals', 'support_types']) {
    await assert.rejects(
      as(owner, (tx) => tx.unsafe('select * from uscan.' + table)),
      { code: '42501' },
    );
  }
  await assert.rejects(
    as(owner, (tx) => tx`select public.uscan_refer(${consent},${type.id},null)`),
    { code: '42501' },
  );
  const { id: open } = await create(consent);
  await assign(open, 1);
  let pending;
  await as(owner, async (tx) => {
    await tx`select public.uscan_withdraw(${consent})`;
    pending = assert.rejects(create(consent), { code: '23514' });
    let blocked = false;
    for (let n = 0; n < 50 && !blocked; n++) {
      const [row] =
        await sql`select exists(select from pg_stat_activity where wait_event_type='Lock'
        and query like '%uscan_support_action_v1%') as blocked`;
      blocked = row.blocked;
      if (!blocked) await delay(30);
    }
    assert.ok(blocked, 'La creación debe esperar a la retirada del consentimiento');
  });
  await pending;
  assert.equal((await read(owner)).limited, true);
  assert.equal((await read(owner, null, 'history')).items.length, 0);
  await assert.rejects(read(owner, open), { code: 'P0002' });
  assert.equal((await as(advisor, (tx) => tx`select * from public.uscan_case_queue()`)).length, 0);
  await decide('accepted');
  await assert.rejects(read(owner, open), { code: 'P0002' });
  await sql`update uscan.support_types set enabled=false where id=${type.id}`;
  assert.deepEqual(await catalog(), []);
  await assert.rejects(sql`update uscan.support_types set name='Cambio' where id=${type.id}`, {
    code: '23514',
  });
  assert.equal((await read(fresh, requested.id)).state, 'pending');
  await sql`insert into uscan.consent_versions(purpose,version,body,effective_at) values('support',2,'Revisión local',now())`;
  await assert.rejects(read(fresh, requested.id), { code: 'P0002' });
  console.info(
    '9.11 PostgreSQL local: 5 estados, 3 cancelaciones, historial, permisos, 6 reintentos, retirada y reasignación verificados.',
  );
}
