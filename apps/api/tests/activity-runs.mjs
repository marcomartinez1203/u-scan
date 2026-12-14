// Ensayo aislado de 9.5. Sin .env, conexión remota ni cuentas Auth.
import assert from 'node:assert/strict';
import console from 'node:console';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { argv } from 'node:process';
import { pathToFileURL, URL } from 'node:url';

const { PGlite } = await import(pathToFileURL(argv[2]).href);
const db = new PGlite();
const query = (sql, params = []) => db.query(sql, params);
const scalar = async (sql, params) => Object.values((await query(sql, params)).rows[0])[0];
let checks = 0;
async function check(sql, params, expected) {
  assert.deepEqual(await scalar(sql, params), expected, sql);
  checks++;
}
async function denied(operation, code = '23514') {
  await db.exec('SAVEPOINT negative');
  try {
    await assert.rejects(operation, { code });
    checks++;
  } finally {
    await db.exec('ROLLBACK TO negative; RELEASE negative');
  }
}
async function role(user, name = 'authenticated') {
  await db.exec('RESET ROLE');
  await query("SELECT set_config('request.jwt.claim.sub',$1,true)", [user]);
  await db.exec('SET LOCAL ROLE ' + name);
}
const migration = (name) =>
  readFile(new URL('../../../supabase/migrations/' + name + '.sql', import.meta.url), 'utf8');
try {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$SELECT nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT '{}'::jsonb$$;
    GRANT USAGE ON SCHEMA auth TO authenticated;`);
  for (const name of [
    '20261209000000_relational_model',
    '20261210000100_account_access',
    '20261211000100_student_identification',
    '20261212000100_journey',
  ]) {
    await db.exec('BEGIN');
    await db.exec(await migration(name));
    await db.exec('COMMIT');
  }
  await db.exec(`BEGIN; SET LOCAL search_path = uscan,public,pg_catalog;
    ALTER TABLE students ALTER CONSTRAINT students_user_id_fkey DEFERRABLE INITIALLY DEFERRED;
    INSERT INTO programs(code,name) VALUES ('P','P');
    INSERT INTO academic_periods(code,starts_on,ends_on) VALUES ('P',current_date,current_date);
    INSERT INTO consent_versions(purpose,version,body,effective_at) VALUES ('screening',1,'Local',now());
  `);
  const a = randomUUID(),
    b = randomUUID();
  for (const user of [a, b])
    await query(
      'INSERT INTO students(user_id,program_id,entry_period_id) SELECT $1,p.id,t.id FROM programs p, academic_periods t',
      [user],
    );
  const stations = (await query('SELECT id FROM stations ORDER BY code')).rows;
  const legacy = await scalar(
    "INSERT INTO activities(station_id,code,version,spec_ref) VALUES($1,'legacy',1,'local') RETURNING id",
    [stations[0].id],
  );
  await role(a);
  const consent = await scalar(
    "SELECT public.uscan_decide((SELECT id FROM consent_versions),'accepted')",
  );
  const session = await scalar('SELECT public.uscan_start($1)', [consent]);
  const runs = [];
  for (const station of stations)
    runs.push(await scalar('SELECT public.uscan_station($1,$2,false)', [session, station.id]));
  const ddl = await migration('20261212000200_activity_runs');
  await db.exec('SAVEPOINT old_data');
  await query('SELECT public.uscan_attempt($1,$2,$3,1,NULL,12)', [randomUUID(), runs[0], legacy]);
  await db.exec('RESET ROLE');
  await denied(() => db.exec(ddl));
  await check('SELECT count(*)::int FROM responses', [], 1);
  await db.exec('ROLLBACK TO old_data; RESET ROLE');
  await db.exec(ddl);
  await check(
    "SELECT count(*)::int FROM pg_tables WHERE schemaname='uscan' AND rowsecurity",
    [],
    18,
  );
  await check(
    "SELECT count(*)::int FROM pg_constraint WHERE connamespace='uscan'::regnamespace AND contype='f' AND convalidated",
    [],
    26,
  );
  const revision = (station, version = 1) =>
    scalar(
      `INSERT INTO activities(station_id,code,version,spec_ref,stimulus_count)
    VALUES ($1,'local',$2,'local',3) RETURNING id`,
      [station, version],
    );
  const activities = [];
  for (const station of stations) activities.push(await revision(station.id));
  const alternative = await revision(stations[0].id, 2);
  const plan = (run, act) =>
    scalar('INSERT INTO activity_runs(run_id,activity_id) VALUES($1,$2) RETURNING id', [run, act]);
  await role(a);
  await denied(() => plan(runs[0], activities[0]), '42501');
  await role(a, 'uscan_workflow');
  const ids = [];
  for (const [i, run] of runs.entries()) ids.push(await plan(run, activities[i]));
  await denied(() => plan(runs[0], activities[1]));
  await denied(() => plan(runs[0], legacy));
  await denied(() => plan(runs[0], alternative));
  await denied(() => plan(runs[0], activities[0]), '23505');
  const event = (kind, item = null, detail = null, id = ids[0], key = randomUUID()) =>
    query(
      `
    INSERT INTO interaction_events(id,activity_run_id,kind,stimulus_no,detail)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING`,
      [key, id, kind, item, detail],
    );
  const state = (expected) =>
    check('SELECT state FROM activity_runs WHERE id=$1', [ids[0]], expected);
  await state('pending');
  await denied(() => event('resume'));
  await denied(() =>
    query("UPDATE activity_runs SET state='skipped',ended_at=now() WHERE id=$1", [ids[0]]),
  );
  const request = randomUUID();
  await event('start', null, null, ids[0], request);
  await event('start', null, null, ids[0], request);
  await check('SELECT count(*)::int FROM interaction_events', [], 1);
  await event('help', 1);
  await event('adaptation_on', 1, 'contrast');
  await event('adaptation_off', 1, 'contrast');
  await denied(() => event('adaptation_on', 1, 'free text'));
  await denied(() => event('help', 4));
  await denied(() => event('complete'));
  const answer = (item, seq, code = null) =>
    query(
      `INSERT INTO responses(run_id,activity_id,sequence_no,stimulus_no,answer_code,duration_ms)
    VALUES($1,$2,$3,$4,$5,25)`,
      [runs[0], activities[0], seq, item, code],
    );
  await event('pause');
  await state('paused');
  await denied(() => answer(1, 1));
  await event('resume');
  await event('interrupt');
  await state('interrupted');
  await event('resume');
  await state('active');
  await denied(() => answer(4, 1));
  await denied(() => answer(1, 1, 'x'));
  await event('skip_item', 3);
  await denied(() => answer(3, 1));
  await denied(() => event('skip_item', 3), '23505');
  await answer(1, 1);
  await denied(() => event('complete'));
  // Contrato mínimo solo en la instancia efímera para comprobar intentos repetidos.
  await db.exec(`RESET ROLE; CREATE OR REPLACE FUNCTION uscan.approved_code(contract_ref text,value text)
    RETURNS boolean LANGUAGE sql IMMUTABLE AS $$SELECT contract_ref='local' AND value='x'$$;`);
  await role(a, 'uscan_workflow');
  await answer(1, 2, 'x');
  await event('adaptation_on', 1, 'text_enlargement');
  await answer(1, 3, 'x');
  await check(
    `SELECT array_agg(last_event_no::int ORDER BY sequence_no) FROM responses
    WHERE sequence_no IN (2,3)`,
    [],
    [9, 10],
  );
  await denied(() => event('complete'));
  await denied(() => event('skip_item', 1));
  await answer(2, 4, 'x');
  await denied(() => event('skip'));
  await event('complete');
  await state('completed');
  await denied(() => event('resume'));
  await denied(() => answer(2, 5, 'x'));
  await event('skip', null, null, ids[1]);
  await check(
    "SELECT state='skipped' AND started_at IS NULL AND ended_at IS NOT NULL FROM activity_runs WHERE id=$1",
    [ids[1]],
    true,
  );
  await denied(() => query('DELETE FROM interaction_events'), '42501');
  await denied(() => query("UPDATE interaction_events SET kind='start'"), '42501');
  await role(a);
  await check('SELECT count(*)::int FROM activity_runs', [], 4);
  await check('SELECT count(*)::int>0 FROM interaction_events', [], true);
  await denied(() => event('start', null, null, ids[2]), '42501');
  await denied(() => query("UPDATE activity_runs SET state='completed'"), '42501');
  await denied(() => query('SELECT public.uscan_station($1,$2,true)', [session, stations[0].id]));
  for (const name of ['authenticated', 'uscan_workflow']) {
    await role(b, name);
    await check('SELECT count(*)::int FROM activity_runs', [], 0);
    await check('SELECT count(*)::int FROM interaction_events', [], 0);
    await denied(() => event('start', null, null, ids[2]), '42501');
  }
  for (const name of ['anon', 'service_role']) {
    await role('', name);
    await denied(() => query('SELECT * FROM uscan.activity_runs'), '42501');
    await denied(() => query('SELECT * FROM uscan.interaction_events'), '42501');
  }
  await role(a, 'uscan_workflow');
  await event('start', null, null, ids[2]);
  await event('start', null, null, ids[3]);
  await event('skip_item', 1, null, ids[3]);
  await event('skip_item', 2, null, ids[3]);
  await event('skip_item', 3, null, ids[3]);
  await event('complete', null, null, ids[3]);
  await check('SELECT count(*)::int FROM responses WHERE run_id=$1', [runs[3]], 0);
  await check('SELECT count(*)::int FROM station_runs WHERE completed_at IS NOT NULL', [], 0);
  await role(a);
  await query('SELECT public.uscan_withdraw($1)', [consent]);
  await role(a, 'uscan_workflow');
  await denied(() => event('pause', null, null, ids[2]));
  await db.exec('RESET ROLE');
  await check('SELECT count(*)::int FROM auth.users', [], 0);
  await db.exec('ROLLBACK');
  console.info(checks + ' comprobaciones locales correctas. Transacción revertida.');
} catch (error) {
  console.error(error.message, error.code, error.where, error.position);
  throw error;
} finally {
  await db.close();
}
