import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { createApp } from '../dist/app.js';
import { readEnvironment } from '../dist/config/environment.js';
import { definitions } from '../dist/modules/screening/indicators/definitions.js';
import { projectParticipation } from '../dist/modules/results/results.service.js';
const makeRows = () =>
  definitions.map((d) => ({
    station_code: d.station,
    activity_code: d.activity,
    activity_version: 1,
    participation_state: 'completed',
    total: 3,
    answered: 3,
    skipped_items: 0,
    skipped_remainder: 0,
  }));
test('El resumen descarta conteos desconocidos y rechaza conflictos y versiones fuera del catálogo', () => {
  const rows = makeRows();
  rows[1] = { ...rows[1], participation_state: 'unavailable', answered: null };
  assert.equal(projectParticipation(rows, 'visual')[0].completeRecord, false);
  rows[0].skipped_items = 1;
  assert.throws(() => projectParticipation(rows), { status: 503 });
  rows[0].skipped_items = 0;
  rows[0].activity_version = 2;
  assert.throws(() => projectParticipation(rows), { status: 503 });
});
test('La API comprueba titular y recibo al entregar el historial y limita el detalle a una estación', async () => {
  const id = randomUUID(),
    consent = randomUUID(),
    version = randomUUID(),
    now = new Date().toISOString();
  let withdrawn = false,
    withdrawDuringRead = false,
    session = true,
    invalid = false;
  const auth = createServer((req, res) => {
    const rpc = req.url.split('?')[0].split('/').pop();
    const user = req.headers.authorization?.slice(7);
    function reply(data) {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(data));
    }
    switch (rpc) {
      case 'user':
        return reply({ id: user, email_confirmed_at: now });
      case 'uscan_my_access':
        return reply({ student: user !== 'staff', advisor: user === 'staff', coordinator: false });
      case 'uscan_versions':
        return reply([
          { id: version, purpose: 'screening', version: 1, body: 'Ensayo', effective_at: now },
        ]);
      case 'uscan_consents':
        return reply([
          {
            id: consent,
            decision: 'accepted',
            decided_at: now,
            withdrawn_at: withdrawn ? now : null,
          },
        ]);
      case 'uscan_sessions':
        return reply(
          session && user !== 'other'
            ? [
                {
                  id,
                  consent_id: user === 'changed' ? randomUUID() : consent,
                  state: 'completed',
                  ended_at: now,
                },
              ]
            : [],
        );
      case 'uscan_participation_v1': {
        const rows = makeRows();
        if (withdrawDuringRead) withdrawn = true;
        if (invalid) rows[0].answer_code = 'private';
        return reply(rows);
      }
      default:
        res.statusCode = 404;
        reply({});
    }
  }).listen(0, '127.0.0.1');
  await once(auth, 'listening');
  const app = createApp(readEnvironment({}), {
    url: 'http://127.0.0.1:' + auth.address().port,
    key: 'test',
  }).listen(0, '127.0.0.1');
  try {
    await once(app, 'listening');
    const get = async (path, status = 200, user = 'owner') => {
      const response = await globalThis.fetch(
        'http://127.0.0.1:' + app.address().port + '/api/v1/results/' + path,
        { headers: user ? { Authorization: 'Bearer ' + user } : {} },
      );
      assert.equal(response.status, status);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      const body = await response.json();
      assert.ok(!JSON.stringify(body).includes(consent) && !JSON.stringify(body).includes(id));
      if (status !== 200) assert.equal(body.data, undefined);
      return body.data;
    };
    const path = 'sessions/' + id;
    await get(path, 401, '');
    await get(path, 403, 'staff');
    await get(path, 404, 'other');
    await get(path, 404, 'changed');
    await get('sessions/' + randomUUID(), 404);
    await get(path + '?student=other', 400);
    await get(path + '/stations/unknown', 400);
    session = false;
    assert.equal((await get('availability')).state, 'pending');
    session = true;
    const data = await get(path);
    assert.equal(data.publication, 'not_enabled');
    assert.equal(data.stations.length, 4);
    assert.equal(data.stations.flatMap((s) => s.activities).length, 16);
    const detail = await get(path + '/stations/auditory');
    assert.deepEqual(detail.stations, [data.stations[1]]);
    invalid = true;
    await get(path, 503);
    invalid = false;
    withdrawDuringRead = true;
    await get(path, 403);
    assert.equal((await get('availability')).state, 'withdrawn');
    await get(path, 403);
  } finally {
    await Promise.all([app, auth].map((s) => new Promise((resolve) => s.close(resolve))));
  }
});
