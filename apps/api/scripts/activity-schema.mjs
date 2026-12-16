import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

export async function inventory(tx) {
  await tx`SET LOCAL search_path=pg_catalog`;
  const [snapshot] = await tx`SELECT
    (select count(*)::int from pg_class where relnamespace='uscan'::regnamespace and relkind='r') tables,
    (select count(*)::int from pg_constraint where connamespace='uscan'::regnamespace and contype='f') fk,
    (select count(*)::int from pg_class where relnamespace='uscan'::regnamespace and relkind='r' and not relrowsecurity) unprotected,
    (select count(*)::int from pg_constraint where connamespace='uscan'::regnamespace and not convalidated) invalid,
    (select count(*)::int from pg_index i join pg_class c on c.oid=i.indrelid where c.relnamespace='uscan'::regnamespace and not(i.indisvalid and i.indisready)) broken,
    (select count(*)::int from pg_trigger t join pg_class c on c.oid=t.tgrelid where c.relnamespace='uscan'::regnamespace and t.tgenabled='D') disabled,
    (select json_agg(indexdef) from pg_indexes where schemaname='uscan') indexes,
    (select json_agg(conrelid::regclass::text||':'||conname||':'||pg_get_constraintdef(oid)) from pg_constraint where connamespace='uscan'::regnamespace) constraints,
    (select json_agg(tablename||':'||policyname||':'||cmd||':'||roles::text||':'||coalesce(qual,'')||':'||coalesce(with_check,'')) from pg_policies where schemaname='uscan') policies,
    (select json_agg(pg_get_triggerdef(t.oid)) from pg_trigger t join pg_class c on c.oid=t.tgrelid where c.relnamespace='uscan'::regnamespace and not t.tgisinternal) triggers,
    (select json_agg(pg_get_functiondef(oid)) from pg_proc where pronamespace='uscan'::regnamespace or (pronamespace='public'::regnamespace and left(proname,6)='uscan_')) routines,
    (select json_agg(attrelid::regclass::text||':'||attname||':'||format_type(atttypid,atttypmod)||':'||attnotnull) from pg_attribute a join pg_class c on c.oid=a.attrelid where c.relnamespace='uscan'::regnamespace and c.relkind='r' and attnum>0 and not attisdropped) columns,
    (select json_agg(id::text||code||name) from uscan.stations) catalog`;
  for (const k of ['unprotected', 'invalid', 'broken', 'disabled']) assert.equal(snapshot[k], 0, k);
  const result = {};
  for (const [k, v] of Object.entries(snapshot)) {
    if (!Array.isArray(v)) {
      result[k] = v;
      continue;
    }
    const lines = v.map((s) => s.replaceAll('\r\n', '\n')).sort();
    result[k] = [lines.length, createHash('sha256').update(JSON.stringify(lines)).digest('hex')];
  }
  return result;
}

export async function verifyActivities(tx) {
  const state = await inventory(tx);
  const [{ calculations }] =
    await tx`SELECT to_regclass('uscan.indicator_calculations') IS NOT NULL AS calculations`;
  const [{ support }] =
    await tx`SELECT to_regclass('uscan.referral_events') IS NOT NULL AS support`;
  const [{ sharing }] =
    await tx`SELECT to_regclass('uscan.participation_shares') IS NOT NULL AS sharing`;
  const [{ institutional }] =
    await tx`SELECT to_regclass('uscan.institutional_audit') IS NOT NULL AS institutional`;
  assert.equal(
    state.tables,
    sharing ? 22 : institutional ? 21 : support ? 20 : calculations ? 19 : 18,
  );
  assert.equal(state.fk, sharing ? 36 : institutional ? 34 : support ? 31 : calculations ? 28 : 26);
  const rows = await tx`SELECT relname,
    has_table_privilege('authenticated',oid,'SELECT') own_read,
    has_any_column_privilege('authenticated',oid,'INSERT,UPDATE') OR has_table_privilege('authenticated',oid,'DELETE') direct_write,
    has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE') OR has_table_privilege('service_role',oid,'SELECT,INSERT,UPDATE,DELETE') exposed
    FROM pg_class WHERE relnamespace='uscan'::regnamespace AND relname IN ('activity_runs','interaction_events')`;
  assert.equal(rows.length, 2);
  for (const r of rows) assert.ok(r.own_read && !r.direct_write && !r.exposed);
  const [counts] =
    await tx`SELECT (SELECT count(*)::int FROM pg_policies WHERE schemaname='uscan' and tablename IN ('activity_runs','interaction_events')) AS policies,
    (SELECT count(*)::int FROM pg_indexes WHERE schemaname='uscan' and indexname IN ('activity_runs_revision','interaction_events_single_skip','responses_by_stimulus')) AS indexes`;
  assert.equal(counts.policies, 4);
  assert.equal(counts.indexes, 3);
  return state;
}

export async function verifyVisual(tx) {
  const inventory = await verifyActivities(tx);
  const [rpc] = await tx`SELECT p.prosecdef AS definer, r.rolname AS owner,
    r.rolbypassrls OR r.rolcanlogin OR r.rolsuper AS privileged,
    'search_path=pg_catalog, uscan, pg_temp'=ANY(p.proconfig) AS safe_path,
    has_function_privilege('authenticated',p.oid,'EXECUTE') AS participant,
    has_function_privilege('anon',p.oid,'EXECUTE') OR
    has_function_privilege('service_role',p.oid,'EXECUTE') AS exposed,
    has_schema_privilege('uscan_workflow','public','CREATE') AS can_create
    FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner
    WHERE p.oid='public.uscan_visual_v1(uuid,jsonb)'::regprocedure`;
  assert.deepEqual(
    { ...rpc },
    {
      definer: true,
      owner: 'uscan_workflow',
      privileged: false,
      safe_path: true,
      participant: true,
      exposed: false,
      can_create: false,
    },
  );
  const activities =
    await tx`SELECT a.code FROM uscan.activities a JOIN uscan.stations s ON s.id=a.station_id
    WHERE s.code='visual' AND a.version=1 AND a.stimulus_count=3 AND a.spec_ref='visual/v1/'||a.code ORDER BY a.code`;
  assert.deepEqual(
    activities.map((a) => a.code),
    ['contrast', 'difference', 'reading', 'symbols'],
  );
  return inventory;
}

export async function verifyWorkflow(tx) {
  const state = await verifyVisual(tx);
  const [permissions] = await tx`SELECT
    has_function_privilege('uscan_workflow',oid,'EXECUTE') AS internal,
    has_function_privilege('authenticated',oid,'EXECUTE') OR
    has_function_privilege('anon',oid,'EXECUTE') OR
    has_function_privilege('service_role',oid,'EXECUTE') AS exposed, prosecdef AS privileged
    FROM pg_proc WHERE oid='uscan.request_user_id()'::regprocedure`;
  assert.deepEqual({ ...permissions }, { internal: true, exposed: false, privileged: false });
  const [calls] = await tx`SELECT count(*)::int AS n FROM pg_proc
    WHERE (proowner='uscan_workflow'::regrole OR oid='uscan.my_student()'::regprocedure)
    AND prosrc LIKE '%auth.uid()%'`;
  assert.equal(calls.n, 0);
  const [catalog] =
    await tx`SELECT md5(string_agg(id::text||station_id::text||spec_ref,',' ORDER BY code)) AS fingerprint
   FROM uscan.activities WHERE spec_ref LIKE 'visual/v1/%'`;
  return { ...state, visual: catalog.fingerprint };
}

export async function verifyAuditory(tx) {
  const state = await verifyWorkflow(tx);
  const [rpc] = await tx`SELECT p.prosecdef AND p.proowner='uscan_workflow'::regrole AS owner,
  'search_path=pg_catalog, uscan, pg_temp'=ANY(p.proconfig) AS safe_path,
  has_function_privilege('authenticated',p.oid,'EXECUTE') AS participant,
  has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('service_role',p.oid,'EXECUTE') AS exposed,
  NOT f.prosecdef AND has_function_privilege('uscan_workflow',f.oid,'EXECUTE') AS internal,
  has_function_privilege('authenticated',f.oid,'EXECUTE') OR has_function_privilege('anon',f.oid,'EXECUTE') OR has_function_privilege('service_role',f.oid,'EXECUTE') AS direct
  FROM pg_proc p CROSS JOIN pg_proc f
  WHERE p.oid='public.uscan_auditory_v1(uuid,jsonb)'::regprocedure AND f.oid='uscan.station_plan_v1(text,uuid,jsonb)'::regprocedure`;
  assert.deepEqual(
    { ...rpc },
    {
      owner: true,
      safe_path: true,
      participant: true,
      exposed: false,
      internal: true,
      direct: false,
    },
  );
  const codes =
    await tx`SELECT a.code FROM uscan.activities a JOIN uscan.stations s ON s.id=a.station_id
    WHERE s.code='auditory' AND a.version=1 AND a.stimulus_count=3 AND a.spec_ref='auditory/v1/'||a.code ORDER BY a.code`;
  assert.deepEqual(
    codes.map((r) => r.code),
    ['everyday', 'messages', 'pairs', 'sequence'],
  );
  return state;
}

export async function verifyCognitive(tx) {
  const state = await verifyAuditory(tx);
  const [rpc] = await tx`SELECT p.prosecdef AND p.proowner='uscan_workflow'::regrole AS owner,
  'search_path=pg_catalog, uscan, pg_temp'=ANY(p.proconfig) AS safe_path,
  has_function_privilege('authenticated',p.oid,'EXECUTE') AS participant,
  has_function_privilege('anon',p.oid,'EXECUTE') OR has_function_privilege('service_role',p.oid,'EXECUTE') AS exposed
  FROM pg_proc p WHERE p.oid='public.uscan_cognitive_v1(uuid,jsonb)'::regprocedure`;
  assert.deepEqual({ ...rpc }, { owner: true, safe_path: true, participant: true, exposed: false });
  const [internal] = await tx`SELECT count(*)::int n FROM pg_proc p
    WHERE p.pronamespace='uscan'::regnamespace AND p.proname in ('cognitive_orders_v1','cognitive_shape_v1','cognitive_event_v1')
    AND NOT p.prosecdef AND has_function_privilege('uscan_workflow',p.oid,'EXECUTE')
    AND NOT has_function_privilege('authenticated',p.oid,'EXECUTE')
    AND NOT has_function_privilege('anon',p.oid,'EXECUTE')
    AND NOT has_function_privilege('service_role',p.oid,'EXECUTE')`;
  assert.equal(internal.n, 3);
  const codes =
    await tx`SELECT a.code FROM uscan.activities a JOIN uscan.stations s ON s.id=a.station_id
    WHERE s.code='cognitive' AND a.version=1 AND a.stimulus_count=3 AND a.spec_ref='cognitive/v1/'||a.code ORDER BY a.code`;
  assert.deepEqual(
    codes.map((r) => r.code),
    ['instructions', 'memory', 'steps', 'target'],
  );
  return state;
}

export async function verifyTechnological(tx) {
  const state = await verifyCognitive(tx);
  const [rpc] = await tx`SELECT prosecdef AND proowner='uscan_workflow'::regrole AS owner,
   'search_path=pg_catalog, uscan, pg_temp'=ANY(proconfig) AS safe,
   has_function_privilege('authenticated',oid,'EXECUTE') AS participant,
   has_function_privilege('anon',oid,'EXECUTE') OR has_function_privilege('service_role',oid,'EXECUTE') AS exposed
   FROM pg_proc WHERE oid='public.uscan_technological_v1(uuid,jsonb)'::regprocedure`;
  assert.deepEqual({ ...rpc }, { owner: true, safe: true, participant: true, exposed: false });
  const [helpers] =
    await tx`SELECT count(*)::int n FROM pg_proc WHERE pronamespace='uscan'::regnamespace
   AND proname IN ('technological_map_v1','technological_event_v1') AND NOT prosecdef
   AND has_function_privilege('uscan_workflow',oid,'EXECUTE')
   AND NOT has_function_privilege('authenticated',oid,'EXECUTE')
   AND NOT has_function_privilege('anon',oid,'EXECUTE') AND NOT has_function_privilege('service_role',oid,'EXECUTE')`;
  assert.equal(helpers.n, 2);
  const codes =
    await tx`SELECT a.code FROM uscan.activities a JOIN uscan.stations s ON s.id=a.station_id
   WHERE s.code='technological' AND a.version=1 AND a.stimulus_count=3 AND a.spec_ref='technological/v1/'||a.code ORDER BY a.code`;
  assert.deepEqual(
    codes.map((r) => r.code),
    ['navigation', 'request', 'settings', 'submission'],
  );
  return state;
}
