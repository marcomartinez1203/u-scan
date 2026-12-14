// Motor PostgreSQL local y efímero. Este programa nunca abre una conexión remota.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL, URL } from 'node:url';
import console from 'node:console';
import { randomUUID } from 'node:crypto';
import { argv } from 'node:process';

const { PGlite } = await import(pathToFileURL(argv[2]).href);
const db = new PGlite();
const rows = async (sql, args) => (await db.query(sql, args)).rows;
const value = async (sql, args) => Object.values((await rows(sql, args))[0])[0];
let checks = 0;
async function equal(sql, args, expected) {
  assert.deepEqual(await value(sql, args), expected, sql);
  checks++;
}
async function denied(sql, args, code) {
  await db.exec('SAVEPOINT test_case');
  try {
    await assert.rejects(db.query(sql, args), { code });
    checks++;
  } finally {
    await db.exec('ROLLBACK TO test_case; RELEASE test_case');
  }
}
async function actor(id) {
  await db.exec('RESET ROLE');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)", [id]);
  await db.exec('SET LOCAL ROLE authenticated');
}
try {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$SELECT nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS
      $$SELECT '{"email":"test@example.invalid","is_anonymous":false}'::jsonb$$;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    BEGIN`);
  await db.exec(
    await readFile(
      new URL('../../../supabase/migrations/20261209000000_relational_model.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL('../../../supabase/migrations/20261210000100_account_access.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL(
        '../../../supabase/migrations/20261211000100_student_identification.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  await db.exec(
    await readFile(
      new URL('../../../supabase/migrations/20261212000100_journey.sql', import.meta.url),
      'utf8',
    ),
  );
  await db.exec('COMMIT; BEGIN');
  // Se difiere exclusivamente la referencia a Auth dentro de una transacción
  // revertida. Ninguna identidad simulada se inserta en auth.users.
  for (const {
    table_name,
    conname,
  } of await rows(`SELECT conrelid::regclass::text AS table_name, conname FROM pg_constraint
    WHERE confrelid='auth.users'::regclass AND contype='f'`)) {
    await db.exec(
      `ALTER TABLE ${table_name} ALTER CONSTRAINT ${conname} DEFERRABLE INITIALLY DEFERRED`,
    );
  }
  const a = randomUUID(),
    b = randomUUID(),
    advisor = randomUUID(),
    coord = randomUUID();
  await db.exec('SET LOCAL search_path=uscan,public,pg_catalog');
  const program = await value("INSERT INTO programs(code,name) VALUES('P','P') RETURNING id");
  const period = await value(
    "INSERT INTO academic_periods(code,starts_on,ends_on) VALUES('P',current_date,current_date) RETURNING id",
  );
  await denied("INSERT INTO programs(code,name) VALUES('P','P')", [], '23505');
  await denied(
    "INSERT INTO academic_periods(code,starts_on,ends_on) VALUES('X',current_date,current_date-1)",
    [],
    '23514',
  );
  await denied(
    'INSERT INTO students(user_id,program_id,entry_period_id) VALUES($1,$2,$3)',
    [a, randomUUID(), period],
    '23503',
  );
  for (const user of [a, b])
    await rows('INSERT INTO students(user_id,program_id,entry_period_id) VALUES($1,$2,$3)', [
      user,
      program,
      period,
    ]);
  await rows("INSERT INTO staff_roles VALUES($1,'advisor'),($2,'coordinator')", [advisor, coord]);
  await db.exec('SET LOCAL ROLE anon');
  await denied('SELECT * FROM public.uscan_my_access()', [], '42501');
  for (const [subject, expected] of [
    [a, [true, false, false]],
    [advisor, [false, true, false]],
    [coord, [false, false, true]],
    [randomUUID(), [false, false, false]],
  ]) {
    await actor(subject);
    const [access] = await rows('SELECT * FROM public.uscan_my_access()');
    assert.deepEqual([access.student, access.advisor, access.coordinator], expected);
    checks++;
  }
  await db.exec('RESET ROLE');
  const anotherPeriod = await value(
    "INSERT INTO academic_periods(code,starts_on,ends_on) VALUES('P2',current_date,current_date) RETURNING id",
  );
  const claimant = randomUUID();
  await actor(claimant);
  await equal('SELECT count(*)::int FROM public.uscan_student_identification()', [], 0);
  const save = 'SELECT public.uscan_save_declaration($1,$2,$3)';
  await denied(save, [program, period, false], 'P0002');
  await denied(save, [randomUUID(), period, true], '23503');
  await rows(save, [program, period, true]);
  await denied(save, [program, period, true], '23505');
  await equal('SELECT linked FROM public.uscan_student_identification()', [], false);
  await rows(save, [program, anotherPeriod, false]);
  await equal(
    'SELECT entry_period_id FROM public.uscan_student_identification()',
    [],
    anotherPeriod,
  );
  await equal('SELECT student FROM public.uscan_my_access()', [], false);
  await actor(randomUUID());
  await equal('SELECT count(*)::int FROM uscan.student_declarations', [], 0);
  await denied(save, [program, period, false], 'P0002');
  await denied(
    'INSERT INTO uscan.student_declarations(user_id,program_id,entry_period_id) VALUES ($1,$2,$3)',
    [claimant, program, period],
    '42501',
  );
  await actor(a);
  await equal('SELECT linked FROM public.uscan_student_identification()', [], true);
  await denied(save, [program, period, true], '42501');
  await db.exec('RESET ROLE');
  await rows('INSERT INTO students(user_id,program_id,entry_period_id) VALUES($1,$2,$3)', [
    claimant,
    program,
    period,
  ]);
  await actor(claimant);
  await equal('SELECT count(*)::int FROM public.uscan_student_identification()', [], 1);
  await equal('SELECT entry_period_id FROM public.uscan_student_identification()', [], period);
  await denied(save, [program, anotherPeriod, false], '42501');
  await db.exec('RESET ROLE');
  const version = async (purpose) =>
    value(
      "INSERT INTO consent_versions(purpose,version,body,effective_at) VALUES($1,1,'Prueba local',now()-interval '1 day') RETURNING id",
      [purpose],
    );
  const vs = await version('screening'),
    vp = await version('support');
  const stations = await rows('SELECT id FROM stations ORDER BY code');
  const activity = async (station) =>
    value(
      "INSERT INTO activities(station_id,code,version,spec_ref) VALUES($1,'T',1,'local') RETURNING id",
      [station],
    );
  const ac = await activity(stations[0].id),
    other = await activity(stations[1].id);
  const indicator = await value(
    "INSERT INTO indicators(station_id,code,version,definition_ref) VALUES($1,'T',1,'local') RETURNING id",
    [stations[0].id],
  );
  const support = await value("INSERT INTO support_types(code,name) VALUES('T','T') RETURNING id");
  await db.exec('SET LOCAL ROLE anon');
  await denied('SELECT * FROM public.uscan_station_catalog()', [], '42501');
  await denied('SELECT * FROM uscan.students', [], '42501');
  await actor(a);
  await equal('SELECT count(*)::int FROM public.uscan_station_catalog()', [], 4);
  await equal('SELECT count(*)::int FROM public.uscan_profile()', [], 1);
  await denied("INSERT INTO uscan.staff_roles VALUES($1,'coordinator')", [a], '42501');
  const decide = async (v) => value("SELECT public.uscan_decide($1,'accepted')", [v]);
  const consent = await decide(vs),
    permission = await decide(vp);
  const start = 'SELECT public.uscan_start($1)';
  await denied(start, [permission], '23514');
  const session = await value(start, [consent]);
  await equal(start, [consent], session);
  const run = await value('SELECT public.uscan_station($1,$2,false)', [session, stations[0].id]);
  const attempt = 'SELECT public.uscan_attempt($1,$2,$3,$4,$5,$6)';
  const id = randomUUID(),
    args = [id, run, ac, 1, null, 28];
  await equal(attempt, args, id);
  await equal(attempt, args, id);
  await denied(attempt, [id, run, ac, 1, null, 30], '23505');
  await denied(attempt, [randomUUID(), run, other, 2, null, 1], '23514');
  await denied(attempt, [randomUUID(), run, ac, 2, 'invalid', 1], '23514');
  await denied(attempt, [randomUUID(), run, ac, 2, null, -1], '23514');
  await denied("SELECT public.uscan_end($1,'completed')", [session], '23514');
  await denied('SELECT public.uscan_station($1,$2,true)', [session, stations[0].id], '23514');
  // Solo en la base efímera, para probar las restricciones de una estación cerrada.
  await db.exec('RESET ROLE');
  await rows('UPDATE uscan.station_runs SET completed_at=clock_timestamp() WHERE id=$1', [run]);
  await actor(a);
  await denied(attempt, [randomUUID(), run, ac, 2, null, 10], '23514');
  await denied('SELECT uscan.emit_finding($1,$2,$3)', [run, indicator, 'x'], '42501');
  await db.exec('RESET ROLE; SET LOCAL ROLE uscan_results');
  await denied('SELECT uscan.emit_finding($1,$2,$3)', [run, indicator, 'x'], '23514');
  // Una fila técnica para probar la FK de procedencia. La regla académica
  // permanece cerrada en el esquema desplegado y en las demás pruebas.
  await db.exec('RESET ROLE; ALTER TABLE uscan.findings DISABLE TRIGGER validate_code');
  const finding = await value(
    "INSERT INTO uscan.findings(run_id,indicator_id,outcome_code) VALUES($1,$2,'fixture') RETURNING id",
    [run, indicator],
  );
  await db.exec('ALTER TABLE uscan.findings ENABLE TRIGGER validate_code');
  await actor(a);
  const refer = 'SELECT public.uscan_refer($1,$2,NULL)';
  await denied(refer, [consent, support], '23514');
  const item = await value(refer, [permission, support]);
  await actor(b);
  await equal('SELECT count(*)::int FROM public.uscan_responses()', [], 0);
  await equal('SELECT count(*)::int FROM public.uscan_referrals()', [], 0);
  await denied(start, [consent], '42501');
  await denied('SELECT public.uscan_withdraw($1)', [consent], '42501');
  const otherSupport = await decide(vp);
  const declined = await value("SELECT public.uscan_decide($1,'declined')", [vs]);
  await denied(start, [declined], '23514');
  await equal('SELECT decision FROM public.uscan_consents() WHERE id=$1', [declined], 'declined');
  await equal('SELECT count(*)::int FROM public.uscan_consents() WHERE id=$1', [consent], 0);
  await db.exec('SAVEPOINT independent_support');
  await value(refer, [otherSupport, support]);
  await db.exec('ROLLBACK TO independent_support; RELEASE independent_support');
  await denied('SELECT public.uscan_refer($1,$2,$3)', [otherSupport, support, finding], '23514');
  await equal('SELECT count(*)::int FROM public.uscan_findings()', [], 0);
  await actor(advisor);
  await equal('SELECT count(*)::int FROM public.uscan_case_queue()', [], 0);
  await equal('SELECT public.uscan_case_contact($1)', [item], null);
  await denied('SELECT public.uscan_assign($1,$2)', [item, advisor], '42501');
  await actor(coord);
  await equal('SELECT count(*)::int FROM public.uscan_case_queue()', [], 1);
  await denied('SELECT public.uscan_assign($1,$2)', [item, b], '23514');
  await rows('SELECT public.uscan_assign($1,$2)', [item, advisor]);
  await actor(advisor);
  await equal('SELECT count(*)::int FROM public.uscan_case_queue()', [], 1);
  await equal('SELECT public.uscan_case_contact($1)', [item], a);
  await equal('SELECT count(*)::int FROM public.uscan_responses()', [], 0);
  await db.exec('RESET ROLE');
  await rows('DELETE FROM uscan.staff_roles WHERE user_id=$1', [advisor]);
  await equal('SELECT advisor_id IS NULL FROM uscan.referrals WHERE id=$1', [item], true);
  await rows("INSERT INTO uscan.staff_roles VALUES($1,'advisor')", [advisor]);
  await actor(coord);
  await rows('SELECT public.uscan_assign($1,$2)', [item, advisor]);
  await actor(a);
  await rows('SELECT public.uscan_withdraw($1)', [permission]);
  await actor(advisor);
  await equal('SELECT count(*)::int FROM public.uscan_case_queue()', [], 0);
  await equal('SELECT public.uscan_case_contact($1)', [item], null);
  await denied('SELECT public.uscan_close_case($1)', [item], '42501');
  await actor(a);
  await decide(vs);
  await equal('SELECT state FROM public.uscan_sessions() WHERE id=$1', [session], 'stopped');
  await denied(start, [consent], '23514');
  const renewed = await decide(vp);
  const ownCase = await value(refer, [renewed, support]);
  await actor(coord);
  await rows('SELECT public.uscan_assign($1,$2)', [ownCase, advisor]);
  await actor(advisor);
  await rows('SELECT public.uscan_close_case($1)', [ownCase]);
  await equal('SELECT count(*)::int FROM public.uscan_case_queue()', [], 0);
  await db.exec('RESET ROLE');
  const nextVersion = await value(
    "INSERT INTO consent_versions(purpose,version,body,effective_at) VALUES('screening',2,'Segunda revisión local',now()) RETURNING id",
  );
  await actor(a);
  await denied("SELECT public.uscan_decide($1,'accepted')", [vs], '23514');
  const oldAcceptance = await value(
    "SELECT id FROM public.uscan_consents() WHERE version_id=$1 AND decision='accepted' AND withdrawn_at IS NULL",
    [vs],
  );
  await denied(start, [oldAcceptance], '23514');
  await equal(
    'SELECT count(*)::int FROM public.uscan_consents() WHERE version_id=$1',
    [nextVersion],
    0,
  );
  await equal(
    "SELECT count(*)::int FROM public.uscan_consents() WHERE id=$1 AND decision='accepted' AND withdrawn_at IS NULL",
    [renewed],
    1,
  );
  const newAcceptance = await decide(nextVersion);
  await equal(
    'SELECT decided_at IS NOT NULL FROM public.uscan_consents() WHERE id=$1',
    [newAcceptance],
    true,
  );
  await db.exec('RESET ROLE');
  await equal('SELECT count(*)::int FROM auth.users', [], 0);
  await equal(
    "SELECT count(*)::int FROM pg_tables WHERE schemaname='uscan' AND rowsecurity",
    [],
    16,
  );
  await db.exec('ROLLBACK');
  console.info(`${checks} comprobaciones PostgreSQL correctas; 0 cuentas Auth creadas.`);
} finally {
  await db.close();
}
