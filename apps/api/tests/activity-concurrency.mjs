import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID, createHash } from 'node:crypto';
import { URL } from 'node:url';
import console from 'node:console';
import {
  inventory,
  verifyActivities,
  verifyVisual,
  verifyWorkflow,
} from '../scripts/activity-schema.mjs';

export async function restoreIdentitySnapshot(sql) {
  const file = new URL('../../../.backups/uscan-pre-20261212000400.sql', import.meta.url);
  const source = await readFile(file, 'utf8');
  assert.equal(
    createHash('sha256').update(source).digest('hex'),
    '443561a831f26b0b5c5cbbd9c3cca70a41f88c7d72541cbfd965600245223e2e',
  );
  const conn = await sql.reserve();
  try {
    await conn.unsafe(source).simple();
  } finally {
    conn.release();
  }
  const [{ n }] = await sql`SELECT count(*)::int n FROM supabase_migrations.schema_migrations`;
  assert.equal(n, 6);
  console.info('Copia anterior a la corrección restaurada con seis migraciones.');
}

export async function testWorkflowPermissions(sql, snapshot) {
  const before = await sql.begin(verifyVisual);
  // Reproducir las restricciones del servicio alojado en el clúster temporal.
  await sql`REVOKE USAGE ON SCHEMA auth FROM uscan_workflow`;
  const migration = await readFile(
    new URL('../../../supabase/migrations/20261212000400_workflow_identity.sql', import.meta.url),
    'utf8',
  );
  await sql.begin((tx) => tx.unsafe(migration).simple());
  const after = await sql.begin(verifyWorkflow);
  assert.deepEqual(
    { ...before, policies: after.policies, routines: after.routines, visual: after.visual },
    after,
  );
  await sql.begin(async (tx) => {
    await tx`SET LOCAL ROLE uscan_workflow`;
    const [permissions] =
      await tx`SELECT has_schema_privilege(current_user,'auth','USAGE') AS usage`;
    assert.equal(permissions.usage, false);
    const uid = randomUUID();
    await tx`SELECT set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims',${JSON.stringify({ sub: uid })},true)`;
    const [identity] = await tx`SELECT uscan.request_user_id() uid`;
    assert.equal(identity.uid, uid);
    await tx`SELECT set_config('request.jwt.claims','{}',true)`;
    const [missing] = await tx`SELECT uscan.request_user_id() uid`;
    assert.equal(missing.uid, null);
  });
  if (snapshot)
    await writeFile(
      new URL('../../../.backups/workflow-inventory.json', import.meta.url),
      JSON.stringify({ before, after }),
    );
  console.info('Identidad verificada sin acceso del rol interno al esquema auth.');
}

export async function restoreVisualSnapshot(sql, installVisual) {
  const file = new URL('../../../.backups/uscan-pre-20261212000300.sql', import.meta.url);
  const source = await readFile(file, 'utf8');
  assert.equal(
    createHash('sha256').update(source).digest('hex'),
    '84f6ae64c4d5f29618d966610be06bc8eb89e6e4ae444b4ed960276d3b7d2ef6',
  );
  const conn = await sql.reserve();
  try {
    await conn.unsafe(source).simple();
  } finally {
    conn.release();
  }
  const before = await sql.begin(verifyActivities);
  const [{ n }] = await sql`SELECT count(*)::int n FROM supabase_migrations.schema_migrations`;
  assert.equal(n, 5);
  console.info('Restauración de la copia previa a visual v1 correcta.');
  await installVisual(sql);
  const after = await sql.begin(verifyVisual);
  assert.deepEqual({ ...before, routines: after.routines }, after);
  await writeFile(new URL('visual-inventory.json', file), JSON.stringify({ before, after }));
  console.info('Catálogo visual, permisos, esquema y RLS verificados en la restauración.');
}

export async function restoreSnapshot(sql, useBackup) {
  const file = new URL('../../../.backups/uscan-pre-20261212000200.sql', import.meta.url);
  if (useBackup) {
    const source = await readFile(file, 'utf8');
    assert.equal(
      createHash('sha256').update(source).digest('hex'),
      '104c01e47b582939c45f2687947d0ecb960e5807e1dfb0c7b8fdc6683ca41971',
    );
    const connection = await sql.reserve();
    try {
      await connection.unsafe(source).simple();
    } finally {
      connection.release();
    }
  } else {
    for (const name of [
      '20261209000000_relational_model',
      '20261210000100_account_access',
      '20261211000100_student_identification',
      '20261212000100_journey',
    ]) {
      const source = await readFile(
        new URL('../../../supabase/migrations/' + name + '.sql', import.meta.url),
        'utf8',
      );
      await sql.begin((tx) => tx.unsafe(source).simple());
    }
  }
  const before = await sql.begin(inventory);
  assert.equal(before.tables, 16);
  assert.equal(before.fk, 22);
  const migration = await readFile(
    new URL('../../../supabase/migrations/20261212000200_activity_runs.sql', import.meta.url),
    'utf8',
  );
  const after = await sql.begin(async (tx) => {
    await tx.unsafe(migration).simple();
    return verifyActivities(tx);
  });
  if (useBackup)
    await writeFile(new URL('activity-inventory.json', file), JSON.stringify({ before, after }));
  console.info('Esquema local ampliado y verificado.');
}

export async function testActivityConcurrency(sql, subject, stranger, run, station) {
  const [a] =
    await sql`INSERT INTO uscan.activities(station_id,code,version,spec_ref,stimulus_count) VALUES(${station},'local',1,'local',3) returning id`;
  const scoped = (id, action) =>
    sql.begin(async (tx) => {
      await tx`SELECT set_config('request.jwt.claim.sub',${id},true)`;
      await tx`SET LOCAL ROLE uscan_workflow`;
      return action(tx);
    });
  const [ar] = await scoped(
    subject,
    (tx) =>
      tx`INSERT INTO uscan.activity_runs(run_id,activity_id) VALUES(${run},${a.id}) RETURNING id`,
  );
  const event = (kind, key = randomUUID(), id = subject) =>
    scoped(
      id,
      (tx) =>
        tx`INSERT INTO uscan.interaction_events(id,activity_run_id,kind) VALUES(${key},${ar.id},${kind}) ON CONFLICT(id) DO NOTHING`,
    );
  const start = randomUUID();
  await Promise.all(Array.from({ length: 8 }, () => event('start', start)));
  await Promise.all(Array.from({ length: 8 }, () => event('help')));
  await assert.rejects(event('pause', randomUUID(), stranger), { code: '42501' });
  const race = await Promise.allSettled([event('pause'), event('interrupt')]);
  assert.equal(race.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(race.find((r) => r.status === 'rejected').reason.code, '23514');
  await event('resume');
  const stored = await scoped(
    subject,
    (tx) =>
      tx`SELECT event_no::int FROM uscan.interaction_events WHERE activity_run_id=${ar.id} ORDER BY event_no`,
  );
  assert.deepEqual(
    stored.map((x) => x.event_no),
    Array.from({ length: 11 }, (_, i) => i + 1),
  );
  console.info(
    '8 inicios con el mismo UUID, 8 ayudas, carrera pausa/interrupción, aislamiento y persistencia correctos.',
  );
}
