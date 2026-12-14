import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { randomUUID } from 'node:crypto';
import console from 'node:console';

// Exclusivamente en el servidor efímero del ensayo de concurrencia.
export async function verifyParticipation(sql, owner, other, id, consent) {
  const [local] = await sql`select inet_server_addr()=inet '127.0.0.1' as ok`;
  assert.ok(local.ok);
  const ddl = await readFile(
    new URL('../../../supabase/migrations/20261213000100_participation_v1.sql', import.meta.url),
    'utf8',
  );
  await sql.begin((tx) => tx.unsafe(ddl).simple());
  const [acl] =
    await sql`select not prosecdef and provolatile='s' and 'row_security=on'=any(proconfig)
 and has_function_privilege('authenticated',oid,'execute') and not exists(select from unnest(array['anon','service_role','uscan_workflow','uscan_results','uscan_indicator_backend']) r where has_function_privilege(r,oid,'execute')) as ok
 from pg_proc where oid='public.uscan_participation_v1(uuid)'::regprocedure`;
  assert.ok(acl.ok);
  const identity = (tx, who) => tx`select set_config('request.jwt.claim.sub',${who},true)`;
  const read = (tx, key) => tx`select * from public.uscan_participation_v1(${key})`;
  await sql.begin('read only', async (tx) => {
    await tx`set local role authenticated`;
    await identity(tx, owner);
    assert.equal((await read(tx, id)).length, 0);
    const [first] =
      await tx`select id from public.uscan_sessions() where state='completed' order by started_at limit 1`;
    const partial = await read(tx, first.id);
    assert.ok(partial.some((r) => r.participation_state === 'unavailable' && r.answered === null));
    assert.equal(
      partial.filter(
        (r) => r.station_code === 'technological' && r.answered === 1 && r.skipped_remainder === 2,
      ).length,
      4,
    );
    await identity(tx, other);
    assert.equal((await read(tx, first.id)).length, 0);
  });
  // Cierre de ensayo revertido para mantener la prueba de retirada concurrente de 9.9.
  const rollback = new Error('rollback');
  await assert.rejects(
    sql.begin(async (tx) => {
      await tx`set local role authenticated`;
      await identity(tx, owner);
      await tx`select public.uscan_end(${id},'completed')`;
      const rows = await read(tx, id);
      assert.equal(rows.length, 16);
      assert.deepEqual(Object.keys(rows[0]), [
        'station_code',
        'activity_code',
        'activity_version',
        'participation_state',
        'total',
        'answered',
        'skipped_items',
        'skipped_remainder',
      ]);
      assert.equal(new Set(rows.map((r) => r.station_code)).size, 4);
      assert.equal(
        rows.reduce((n, r) => n + r.answered, 0),
        44,
      );
      assert.equal(
        rows.reduce((n, r) => n + r.skipped_items, 0),
        1,
      );
      assert.equal(
        rows.reduce((n, r) => n + r.skipped_remainder, 0),
        3,
      );
      assert.equal((await read(tx, randomUUID())).length, 0);
      await identity(tx, other);
      assert.equal((await read(tx, id)).length, 0);
      await identity(tx, owner);
      await tx`select public.uscan_withdraw(${consent})`;
      assert.equal((await read(tx, id)).length, 0);
      throw rollback;
    }),
    rollback,
  );
  console.info(
    'Historial SQL: 16 actividades, 44 respuestas y 4 omisiones. Permisos, aislamiento y retirada verificados.',
  );
}
