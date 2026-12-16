import assert from 'node:assert/strict';
import { withDatabase } from './schema-db.mjs';
import { verifyTechnological } from './activity-schema.mjs';
import { readProject, serverClient } from '../dist/database/supabase.js';
import { readStationCatalog } from '../dist/modules/screening/stations.repository.js';

await withDatabase(async (db) => {
  await db.begin('read only', async (tx) => {
    const [stats] =
      await tx`SELECT count(*)::int AS tables, count(*) FILTER (WHERE relrowsecurity)::int AS protected,
      count(*) FILTER (WHERE has_table_privilege('anon',oid,'SELECT'))::int AS anonymous,
      count(*) FILTER (WHERE has_table_privilege('authenticated',oid,'INSERT,UPDATE,DELETE'))::int AS writable
      FROM pg_class WHERE relnamespace='uscan'::regnamespace AND relkind='r'`;
    const [{ support }] =
      await tx`SELECT to_regclass('uscan.referral_events') IS NOT NULL AS support`;
    const [{ sharing }] =
      await tx`SELECT to_regclass('uscan.participation_shares') IS NOT NULL AS sharing`;
    const [{ institutional }] =
      await tx`SELECT to_regclass('uscan.institutional_audit') IS NOT NULL AS institutional`;
    const tables = sharing ? 22 : institutional ? 21 : support ? 20 : 19;
    assert.deepEqual({ ...stats }, { tables, protected: tables, anonymous: 0, writable: 0 });
    await verifyTechnological(tx);
    const [privateAccess] = await tx`SELECT relforcerowsecurity as forced,
      has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE') as exposed,
      has_function_privilege('authenticated','uscan.persist_indicator_v1(uuid,uuid,text,text,text,jsonb,text)','EXECUTE') as writer,
      has_function_privilege('uscan_indicator_backend','uscan.emit_finding(uuid,uuid,text)','EXECUTE') as can_emit
      FROM pg_class WHERE oid='uscan.indicator_calculations'::regclass`;
    assert.deepEqual(
      { ...privateAccess },
      { forced: true, exposed: false, writer: false, can_emit: false },
    );
    const [keys] = await tx`SELECT count(*)::int AS total FROM pg_constraint
      WHERE connamespace='uscan'::regnamespace AND contype='f' AND convalidated`;
    assert.equal(keys.total, sharing ? 36 : institutional ? 34 : support ? 31 : 28);
    const [unsafe] = await tx`SELECT count(*)::int AS total FROM pg_proc p
      WHERE pronamespace='public'::regnamespace AND left(proname,6)='uscan_' AND
        (has_function_privilege('anon',p.oid,'execute') OR
        has_function_privilege('authenticated',p.oid,'execute') =
          ((${support} AND p.proname IN ('uscan_refer','uscan_assign','uscan_close_case','uscan_supports','uscan_referrals'))
            OR (${institutional} AND p.proname IN ('uscan_case_queue','uscan_case_contact'))))`;
    assert.equal(unsafe.total, 0);
    const [participation] = await tx`SELECT NOT prosecdef AND proisstrict AND provolatile='s'
      AND 'row_security=on'=ANY(proconfig) AND 'search_path=pg_catalog, pg_temp'=ANY(proconfig)
      AND NOT has_function_privilege('service_role',oid,'EXECUTE') AS safe
      FROM pg_proc WHERE oid='public.uscan_participation_v1(uuid)'::regprocedure`;
    assert.equal(participation?.safe, true);
    const [journeys] = await tx`SELECT (SELECT count(*)::int FROM uscan.students) AS students,
      NOT EXISTS (SELECT c.student_id FROM uscan.screenings s JOIN uscan.consents c ON c.id=s.consent_id
        WHERE s.state='open' GROUP BY c.student_id HAVING count(*)>1) AS unique_open`;
    assert.equal(journeys.unique_open, true);
    console.info('Estudiantes vinculados:', journeys.students);
    await tx`SET LOCAL ROLE authenticated`;
    // Identidad SQL transitoria sin cuenta ni vinculaciones institucionales.
    await tx`SELECT set_config('request.jwt.claim.sub',gen_random_uuid()::text,true)`;
    const catalog = await tx`SELECT code FROM public.uscan_station_catalog() ORDER BY code`;
    assert.deepEqual(
      catalog.map((row) => row.code),
      ['auditory', 'cognitive', 'technological', 'visual'],
    );
    const [personal] = await tx`SELECT count(*)::int AS total FROM public.uscan_profile()`;
    assert.equal(personal.total, 0);
    const [ownDecisions] = await tx`SELECT count(*)::int AS total FROM public.uscan_consents()`;
    assert.equal(ownDecisions.total, 0);
    const [journey] =
      await tx`SELECT (SELECT count(*)::int FROM public.uscan_sessions()) AS sessions,
      (SELECT count(*)::int FROM public.uscan_runs()) AS runs`;
    assert.deepEqual({ ...journey }, { sessions: 0, runs: 0 });
    const [activities] =
      await tx`SELECT (SELECT count(*)::int FROM uscan.activity_runs) AS activities,
      (SELECT count(*)::int FROM uscan.interaction_events) AS events`;
    assert.deepEqual({ ...activities }, { activities: 0, events: 0 });
    const [published] = await tx`SELECT count(*)::int AS total FROM public.uscan_versions()`;
    console.info('Versiones de consentimiento publicadas y efectivas:', published.total);
    const [identification] =
      await tx`SELECT count(*)::int AS total FROM public.uscan_student_identification()`;
    assert.equal(identification.total, 0);
    const [catalogs] =
      await tx`SELECT (SELECT count(*)::int FROM public.uscan_programs()) AS programs,
      (SELECT count(*)::int FROM public.uscan_entry_periods()) AS periods`;
    console.info('Opciones académicas publicadas:', { ...catalogs });
    const [access] = await tx`SELECT * FROM public.uscan_my_access()`;
    assert.deepEqual({ ...access }, { student: false, advisor: false, coordinator: false });
    const [rpc] =
      await tx`SELECT prosecdef FROM pg_proc WHERE oid='public.uscan_my_access()'::regprocedure`;
    assert.equal(rpc.prosecdef, false);
    console.info(
      `PostgreSQL: ${tables} tablas con RLS, ${keys.total} FK válidas, 4 estaciones y permisos verificados.`,
    );
  });
});

const config = readProject(process.env);
const client = serverClient(config);
for (const fn of [
  'uscan_participation_v1',
  'uscan_visual_v1',
  'uscan_auditory_v1',
  'uscan_cognitive_v1',
  'uscan_technological_v1',
]) {
  const { error: denied } = await client.rpc(fn, {
    p_session: '00000000-0000-4000-8000-000000000000',
    ...(fn === 'uscan_participation_v1' ? {} : { p_command: null }),
  });
  assert.equal(denied?.code, '42501');
}
console.info('Las cuatro estaciones verificadas. Acceso denegado sin sesión.');
await assert.rejects(readStationCatalog(client), (error) => error.code === 'ACCESS_DENIED');
for (const rpc of [
  'uscan_student_identification',
  'uscan_programs',
  'uscan_entry_periods',
  'uscan_sessions',
  'uscan_runs',
]) {
  const { error } = await client.rpc(rpc);
  assert.equal(error?.code, '42501');
}
const hidden = await fetch(config.url + '/rest/v1/students?select=id&limit=0', {
  headers: { apikey: config.key, 'Accept-Profile': 'uscan' },
  signal: AbortSignal.timeout(10000),
});
assert.equal(hidden.status, 406);
assert.equal((await hidden.json()).code, 'PGRST106');
console.info(
  'SDK del backend: catálogo denegado sin sesión. Data API: esquema privado fuera de los esquemas publicados.',
);
