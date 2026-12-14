import assert from 'node:assert/strict';
import console from 'node:console';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import postgres from 'postgres';
import { processStation } from '../dist/modules/screening/indicators/indicator.service.js';
import { indicatorRepository } from '../dist/modules/screening/indicators/indicator.repository.js';
import { calculateActivity } from '../dist/modules/screening/indicators/engine.js';

const pass = randomUUID();
function validationConnection(port) {
  return postgres({
    host: '127.0.0.1',
    port,
    database: 'postgres',
    user: 'uscan_test_processor',
    password: pass,
    max: 2,
    prepare: false,
  });
}

export async function testMobileIndicators(sql, port, uid, project, token) {
  const db = validationConnection(port);
  try {
    const [session] =
      await sql`select sc.id from uscan.screenings sc join uscan.consents c on c.id=sc.consent_id
      join uscan.students s on s.id=c.student_id where s.user_id=${uid} and sc.state='completed'`;
    const entries = await sql`select id,code from uscan.indicators`;
    const ids = Object.fromEntries(entries.map((row) => [row.code, row.id]));
    const saved = [];
    for (const station of ['visual', 'auditory', 'cognitive', 'technological']) {
      const result = await processStation(db, project, ids, token, {
        station,
        sessionId: session.id,
        reason: 'validation',
        methodology: '0.1',
      });
      assert.equal(result.stationResult.coverage.answered, 12, station);
      saved.push(...result.records);
    }
    assert.equal(new Set(saved).size, 16);
    const [total] = await sql`select count(*)::int n from uscan.indicator_calculations
      where id=any(${sql.array(saved)}::uuid[]) and sufficiency='available'`;
    assert.equal(total.n, 16);
    console.info(
      'PWA y motor: 48 respuestas completas, 16 fichas persistidas en PostgreSQL local.',
    );
  } finally {
    await db.end();
  }
}

// El ejecutor crea una instancia nueva en loopback. El SDK consulta un proveedor de ensayo.
export async function testEngine(sql, port, subject, stranger, session, consent, rows) {
  await sql.unsafe("create role uscan_test_processor login noinherit password '" + pass + "'");
  await sql`grant uscan_indicator_backend to uscan_test_processor`;
  const db = validationConnection(port);
  const catalog = Object.fromEntries(rows.map((r) => [r.code, r.id]));
  const runs = await sql`select * from uscan.station_runs where screening_id=${session}`;
  const stations = await sql`select * from uscan.stations`;
  const stamp = new Date().toISOString();
  const server = createServer((req, res) => {
    const rpc = req.url.split('?')[0].split('/').pop();
    const account = req.headers.authorization;
    res.setHeader('Content-Type', 'application/json');
    function reply(data, status = 200) {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    }
    if (account === 'Bearer expired') return reply({ message: 'expired' }, 401);
    if (rpc === 'user')
      return reply({
        id: account === 'Bearer other' ? stranger : subject,
        email_confirmed_at: stamp,
      });
    if (rpc === 'uscan_my_access')
      return reply({ student: true, advisor: false, coordinator: false });
    if (rpc === 'uscan_versions')
      return reply([
        { id: 'local', version: 1, purpose: 'screening', body: 'Ensayo', effective_at: stamp },
      ]);
    if (rpc === 'uscan_consents')
      return reply([{ id: consent, decision: 'accepted', withdrawn_at: null, decided_at: stamp }]);
    if (rpc === 'uscan_station_catalog') return reply(stations);
    // Devolver las mismas referencias a ambos sujetos obliga a probar la propiedad en SQL.
    if (rpc === 'uscan_runs') return reply(runs);
    return reply({}, 404);
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const project = { url: 'http://127.0.0.1:' + server.address().port, key: 'synthetic' };
    const execute = (station, reason = 'validation', token = 'local', ids = catalog) =>
      processStation(db, project, ids, token, {
        sessionId: session,
        station,
        reason,
        methodology: '0.1',
      });
    await assert.rejects(execute('visual', 'validation', 'expired'), { status: 401 });
    await assert.rejects(execute('visual', 'validation', 'other'), { code: '42501' });
    const first = rows.find((row) => row.code === 'V01');
    await assert.rejects(
      indicatorRepository(db)(subject, async (store) => {
        const result = calculateActivity(await store.read(first.run, first.id));
        await store.save(result, 'validation');
        await store.save({ ...result, sha256: '0'.repeat(64) }, 'validation');
      }),
      { code: '40001' },
    );
    assert.equal((await sql`select id from uscan.indicator_calculations`).length, 0);
    const results = [];
    for (const station of stations) {
      const [a, b] = await Promise.all([
        execute(station.code),
        execute(station.code, 'reprocessing'),
      ]);
      assert.deepEqual(a, b);
      assert.equal(a.records.length, 4);
      assert.equal(a.stationResult.expected, 12);
      assert.equal(a.stationResult.coverage.inconsistent, 0, station.code);
      assert.equal(a.stationResult.coverage.answered, station.code === 'visual' ? 8 : 12);
      results.push(...a.stationResult.activities);
    }
    assert.equal(results.length, 16);
    assert.equal(results.flatMap((r) => r.trace).length, 48);
    assert.ok(results.every((r) => r.items.every((i) => i.comparison === 'unavailable')));
    const item = (code) => results.find((r) => r.code === code).items[0];
    assert.equal(item('C02').restarts, 1);
    assert.equal(item('C02').exposureMs, 643);
    assert.equal(item('C02').activeMs, 321);
    assert.equal(item('T03').interruptions, 1);
    assert.equal(item('V03').coverage, 'skipped_activity');
    assert.deepEqual(item('V01').adaptations, ['contrast']);
    assert.equal(item('V01').helpCount, 1);
    const [stats] = await sql`select count(*)::int as total,
      count(distinct indicator_id)::int as definitions from uscan.indicator_calculations`;
    assert.deepEqual({ ...stats }, { total: 16, definitions: 16 });
    for (const check of await Promise.all([
      db`select current_user as role, nullif(current_setting('request.jwt.claims',true),'') as claims`,
      db`select current_user as role, nullif(current_setting('request.jwt.claims',true),'') as claims`,
    ])) {
      assert.deepEqual({ ...check[0] }, { role: 'uscan_test_processor', claims: null });
    }
    console.info(
      'Motor y SDK local: 16 fichas, 48 posiciones, 44 respuestas y 4 omisiones. Reprocesamiento concurrente y limpieza de identidad correctos.',
    );
  } finally {
    await db.end();
    await new Promise((resolve) => server.close(resolve));
  }
}
