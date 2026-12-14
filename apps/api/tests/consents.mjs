import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { URL } from 'node:url';
import { test } from 'node:test';
import { createApp } from '../dist/app.js';
import { readEnvironment } from '../dist/config/environment.js';

test('decisiones por finalidad, historial y acceso con el JWT del titular', async () => {
  const versions = ['screening', 'support'].map((purpose) => ({
    purpose,
    id: randomUUID(),
    version: 1,
    body: 'Documento de ensayo local',
    effective_at: '2026-01-01T00:00:00Z',
  }));
  const rows = [];
  const upstream = createServer(async (req, res) => {
    const actor = req.headers.authorization?.split(' ')[1];
    res.setHeader('Content-Type', 'application/json');
    const reply = (data, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    };
    const url = new URL(req.url, 'http://localhost'),
      path = url.pathname,
      params = url.searchParams;
    if (path === '/auth/v1/user') return reply({ id: actor, email_confirmed_at: '2026-01-01' });
    if (path.endsWith('/uscan_my_access'))
      return reply({ student: actor !== 'unlinked', coordinator: false, advisor: false });
    if (path.endsWith('/uscan_versions')) {
      const purpose = params.get('purpose');
      return reply(
        purpose ? versions.filter((v) => 'eq.' + v.purpose === purpose).slice(0, 1) : versions,
      );
    }
    if (path.endsWith('/uscan_consents')) {
      const owned = rows.filter((r) => r.student_id === actor);
      const version = params.get('version_id');
      return reply(
        version ? owned.filter((r) => 'eq.' + r.version_id === version).slice(0, 1) : owned,
      );
    }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const args = JSON.parse(Buffer.concat(chunks).toString());
    if (path.endsWith('/uscan_decide')) {
      const id = randomUUID();
      rows.unshift({
        id,
        student_id: actor,
        version_id: args.p_version,
        decision: args.p_decision,
        decided_at: new Date().toISOString(),
        withdrawn_at: null,
      });
      return reply(id);
    }
    if (path.endsWith('/uscan_withdraw')) {
      const row = rows.find((r) => r.id === args.p_consent && r.student_id === actor);
      if (!row) return reply({ code: '42501', message: 'unavailable' }, 403);
      row.withdrawn_at = new Date().toISOString();
      return reply(null, 204);
    }
    reply({}, 404);
  }).listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const api = createApp(readEnvironment({}), {
    key: 'test-publishable',
    url: 'http://127.0.0.1:' + upstream.address().port,
  }).listen(0, '127.0.0.1');
  try {
    await once(api, 'listening');
    const base = 'http://127.0.0.1:' + api.address().port + '/api/v1/consents';
    const request = (path, body, actor = 'self') =>
      globalThis.fetch(base + path, {
        headers: { Authorization: 'Bearer ' + actor, 'Content-Type': 'application/json' },
        method: body ? 'POST' : 'GET',
        body: JSON.stringify(body),
      });
    assert.equal((await globalThis.fetch(base)).status, 401);
    assert.equal((await request('?user=other')).status, 400);
    assert.equal((await request('/screening/access')).status, 403);
    const [screen, support] = versions;
    const decision = (doc, value) => ({ versionId: doc.id, decision: value });
    assert.equal(
      (
        await request('/screening/decisions', {
          ...decision(screen, 'accepted'),
          studentId: 'other',
        })
      ).status,
      400,
    );
    assert.equal(
      (await request('/screening/decisions', decision(screen, 'accepted'), 'unlinked')).status,
      403,
    );
    assert.equal(
      (await request('/screening/decisions', decision(support, 'accepted'))).status,
      409,
    );
    assert.equal((await request('/screening/decisions', decision(screen, 'declined'))).status, 200);
    assert.equal((await request('/support/decisions', decision(support, 'accepted'))).status, 200);
    assert.equal((await request('/support/decisions', decision(support, 'accepted'))).status, 200);
    assert.equal(rows.length, 2);
    assert.equal((await request('/support/access')).status, 204);
    assert.equal((await request('/screening/access')).status, 403);
    const response = await request('');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const items = (await response.json()).data;
    assert.deepEqual(
      items.map((i) => i.latest.decision),
      ['declined', 'accepted'],
    );
    const consentId = items[1].latest.id;
    assert.equal((await request('/withdrawals', { consentId }, 'other')).status, 403);
    assert.deepEqual(
      (await (await request('/history', undefined, 'other')).json()).data.entries,
      [],
    );
    assert.equal((await request('/withdrawals', { consentId })).status, 204);
    assert.equal((await request('/support/access')).status, 403);
    const log = (await (await request('/history')).json()).data.entries;
    assert.ok(log[0].withdrawnAt && log[0].decidedAt);
    assert.equal(log[0].document.version, 1);
    versions.unshift({ ...screen, id: randomUUID(), version: 2 });
    assert.equal((await request('/screening/decisions', decision(screen, 'accepted'))).status, 409);
    assert.equal((await (await request('')).json()).data[0].latest, null);
  } finally {
    await Promise.all(
      [api, upstream].map((server) => new Promise((resolve) => server.close(resolve))),
    );
  }
});
