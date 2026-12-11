import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { URL } from 'node:url';
import { createApp } from '../dist/app.js';
import { readEnvironment } from '../dist/config/environment.js';

test('contrato HTTP del perfil propio con el SDK y un proveedor local', async () => {
  const programId = '20000000-0000-4000-8000-000000000001',
    entryPeriodId = '20000000-0000-4000-8000-000000000002';
  const input = { programId, entryPeriodId };
  const periods = [
    { id: entryPeriodId, code: 'T1' },
    { id: programId, code: 'T2' },
  ];
  let stored = false,
    writes = 0;
  const upstream = createServer(async (req, res) => {
    assert.equal(req.headers.authorization, 'Bearer local-profile');
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/auth/v1/user')
      return res.end(JSON.stringify({ id: 'self', email_confirmed_at: '2026-01-01' }));
    if (req.url.endsWith('/uscan_my_access'))
      return res.end(JSON.stringify({ student: false, advisor: false, coordinator: false }));
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.endsWith('/uscan_entry_periods')) {
      const offset = Number(url.searchParams.get('offset'));
      res.setHeader('Content-Range', offset + '-' + offset + '/2');
      return res.end(JSON.stringify(periods.slice(offset, offset + 1)));
    }
    if (req.url.endsWith('/uscan_save_declaration')) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks));
      assert.deepEqual(body, {
        p_program: programId,
        p_period: entryPeriodId,
        p_create: body.p_create,
      });
      writes++;
      if (stored && body.p_create) {
        res.statusCode = 409;
        return res.end(JSON.stringify({ code: '23505', message: 'duplicate' }));
      }
      stored = true;
      res.statusCode = 204;
      return res.end();
    }
    if (req.url.endsWith('/uscan_student_identification'))
      return res.end(
        JSON.stringify(
          stored
            ? [
                {
                  linked: false,
                  program_id: programId,
                  program_name: 'P',
                  entry_period_id: entryPeriodId,
                  period_code: 'T',
                },
              ]
            : [],
        ),
      );
    res.end('[]');
  }).listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const server = createApp(readEnvironment({}), {
    key: 'test-publishable',
    url: 'http://127.0.0.1:' + upstream.address().port,
  }).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port + '/api/v1/student-profile/';
    const request = (path, method = 'GET', body) =>
      globalThis.fetch(base + path, {
        method,
        headers: { Authorization: 'Bearer local-profile', 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    assert.equal((await globalThis.fetch(base + 'me')).status, 401);
    assert.equal((await request('me?user_id=other')).status, 400);
    assert.equal((await request('other')).status, 404);
    assert.deepEqual((await (await request('catalogs')).json()).data, {
      programs: [],
      periods,
    });
    assert.deepEqual((await (await request('me')).json()).data, {
      binding: 'pending',
      academic: null,
    });
    for (const invalid of [
      {},
      { ...input, role: 'student' },
      { ...input, user_id: 'other' },
      { ...input, binding: 'linked' },
      { ...input, programId: 'invalid' },
    ]) {
      assert.equal((await request('me', 'POST', invalid)).status, 400);
    }
    assert.equal(writes, 0);
    assert.equal((await request('me', 'POST', input)).status, 201);
    assert.equal((await request('me', 'POST', input)).status, 409);
    assert.equal((await request('me', 'PUT', input)).status, 200);
    const saved = await request('me');
    assert.equal(saved.headers.get('cache-control'), 'no-store');
    assert.deepEqual((await saved.json()).data, {
      binding: 'pending',
      academic: { ...input, programName: 'P', periodCode: 'T' },
    });
  } finally {
    await Promise.all([server, upstream].map((s) => new Promise((resolve) => s.close(resolve))));
  }
});
