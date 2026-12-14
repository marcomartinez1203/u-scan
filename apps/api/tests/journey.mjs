import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { URL } from 'node:url';
import { test } from 'node:test';
import { createApp } from '../dist/app.js';
import { readEnvironment } from '../dist/config/environment.js';

test('API del recorrido: consentimiento, sesiones, progreso y transiciones', async () => {
  const catalog = ['technological', 'cognitive', 'auditory', 'visual'].map((code) => ({
    id: randomUUID(),
    code,
    name: code,
  }));
  const version = randomUUID(),
    consent = randomUUID(),
    started = new Date().toISOString();
  let allowed = false,
    session = null;
  const runs = [];
  const upstream = createServer(async (req, res) => {
    const actor = req.headers.authorization?.split(' ')[1];
    const url = new URL(req.url, 'http://localhost');
    const rpc = url.pathname.split('/').pop();
    res.setHeader('Content-Type', 'application/json');
    const send = (data, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    };
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
    switch (rpc) {
      case 'user':
        return send({ id: actor, email_confirmed_at: started });
      case 'uscan_my_access':
        return send({ student: actor !== 'guest', advisor: false, coordinator: false });
      case 'uscan_station_catalog':
        return send(catalog);
      case 'uscan_versions':
        return send([
          { id: version, purpose: 'screening', version: 1, effective_at: started, body: 'Ensayo' },
        ]);
      case 'uscan_consents':
        return send(
          allowed
            ? [
                {
                  id: consent,
                  decision: 'accepted',
                  decided_at: started,
                  withdrawn_at: null,
                  version_id: version,
                },
              ]
            : [],
        );
      case 'uscan_sessions':
        return send(
          actor === 'alice' &&
            session &&
            (!url.searchParams.has('id') || url.searchParams.get('id') === 'eq.' + session.id) &&
            (!url.searchParams.has('state') || session.state === 'open')
            ? [session]
            : [],
        );
      case 'uscan_runs':
        return send(runs);
      case 'uscan_start':
        assert.equal(body.p_consent, consent);
        session ??= {
          id: randomUUID(),
          consent_id: consent,
          state: 'open',
          started_at: started,
          ended_at: null,
        };
        return send(session.id);
      case 'uscan_station':
        if (actor !== 'alice') return send({ code: '42501', message: 'unavailable' }, 403);
        assert.equal(body.p_finish, false);
        assert.equal(body.p_session, session.id);
        runs.push({
          id: randomUUID(),
          screening_id: session.id,
          station_id: body.p_station,
          started_at: started,
          completed_at: null,
        });
        return send(runs[0].id);
      case 'uscan_end':
        if (body.p_state === 'completed') return send({ code: '23514', message: 'pending' }, 400);
        session.state = 'stopped';
        session.ended_at = started;
        return send(null, 204);
      default:
        return send({}, 404);
    }
  }).listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const app = createApp(readEnvironment({}), {
    key: 'test-publishable',
    url: 'http://127.0.0.1:' + upstream.address().port,
  }).listen(0, '127.0.0.1');
  try {
    await once(app, 'listening');
    const root = 'http://127.0.0.1:' + app.address().port + '/api/v1/journey';
    const request = (path = '', method = 'GET', actor = 'alice', body) =>
      globalThis.fetch(root + path, {
        method,
        headers: { Authorization: 'Bearer ' + actor, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    assert.equal((await globalThis.fetch(root)).status, 401);
    assert.equal((await request('', 'GET', 'guest')).status, 403);
    assert.equal((await request('/sessions', 'POST')).status, 403);
    const preview = (await (await request()).json()).data;
    assert.equal(preview.authorized, false);
    assert.equal(preview.total, 4);
    assert.equal(preview.session, null);
    allowed = true;
    const id = (await (await request('/sessions', 'POST')).json()).data.id;
    assert.equal((await (await request('/sessions', 'POST')).json()).data.id, id);
    const enter = '/sessions/' + id + '/stations/' + catalog[0].id;
    assert.equal((await request(enter, 'PUT', 'alice', { completed: true })).status, 400);
    assert.equal((await request(enter, 'PUT', 'bob')).status, 403);
    assert.equal((await request('/sessions/' + id, 'GET', 'bob')).status, 404);
    assert.equal((await request(enter, 'PUT')).status, 204);
    const response = await request('/sessions/' + id);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const saved = (await response.json()).data;
    assert.equal(saved.stations.find((s) => s.id === catalog[0].id).state, 'in_progress');
    assert.equal(saved.completed, 0);
    assert.equal((await request('/sessions/' + id + '/finish', 'POST')).status, 409);
    assert.equal((await request('/sessions/' + id + '/stop', 'POST')).status, 204);
    assert.equal((await (await request('/sessions')).json()).data.sessions[0].state, 'stopped');
    allowed = false;
    assert.equal((await request(enter, 'PUT')).status, 403);
    assert.equal((await (await request()).json()).data.session, null);
  } finally {
    await Promise.all([app, upstream].map((s) => new Promise((resolve) => s.close(resolve))));
  }
});
