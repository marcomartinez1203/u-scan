import assert from 'node:assert/strict';
import { withDatabase } from './schema-db.mjs';
import { readProject, serverClient } from '../dist/database/supabase.js';
import { readStationCatalog } from '../dist/modules/screening/stations.repository.js';

await withDatabase(async (db) => {
  await db.begin('read only', async (tx) => {
    const [stats] =
      await tx`SELECT count(*)::int AS tables, count(*) FILTER (WHERE relrowsecurity)::int AS protected,
      count(*) FILTER (WHERE has_table_privilege('anon',oid,'SELECT'))::int AS anonymous,
      count(*) FILTER (WHERE has_table_privilege('authenticated',oid,'INSERT,UPDATE,DELETE'))::int AS writable
      FROM pg_class WHERE relnamespace='uscan'::regnamespace AND relkind='r'`;
    assert.deepEqual({ ...stats }, { tables: 15, protected: 15, anonymous: 0, writable: 0 });
    const [keys] = await tx`SELECT count(*)::int AS total FROM pg_constraint
      WHERE connamespace='uscan'::regnamespace AND contype='f' AND convalidated`;
    assert.equal(keys.total, 19);
    const [unsafe] = await tx`SELECT count(*)::int AS total FROM pg_proc p
      WHERE pronamespace='public'::regnamespace AND left(proname,6)='uscan_' AND
        (has_function_privilege('anon',p.oid,'execute') OR NOT has_function_privilege('authenticated',p.oid,'execute'))`;
    assert.equal(unsafe.total, 0);
    await tx`SET LOCAL ROLE authenticated`;
    // Contexto SQL transitorio sin cuenta, utilizado solo para el catálogo.
    await tx`SELECT set_config('request.jwt.claim.sub',gen_random_uuid()::text,true)`;
    const catalog = await tx`SELECT code FROM public.uscan_station_catalog() ORDER BY code`;
    assert.deepEqual(
      catalog.map((row) => row.code),
      ['auditory', 'cognitive', 'technological', 'visual'],
    );
    const [personal] = await tx`SELECT count(*)::int AS total FROM public.uscan_profile()`;
    assert.equal(personal.total, 0);
    console.info(
      'PostgreSQL: 15 tablas con RLS, 19 FK válidas, 4 estaciones y permisos verificados.',
    );
  });
});

const config = readProject(process.env);
const client = serverClient(config);
await assert.rejects(readStationCatalog(client), (error) => error.code === 'ACCESS_DENIED');
const hidden = await fetch(config.url + '/rest/v1/students?select=id&limit=0', {
  headers: { apikey: config.key, 'Accept-Profile': 'uscan' },
  signal: AbortSignal.timeout(10000),
});
assert.equal(hidden.status, 406);
assert.equal((await hidden.json()).code, 'PGRST106');
console.info(
  'SDK del backend: catálogo denegado sin sesión. Data API: esquema privado fuera de los esquemas publicados.',
);
