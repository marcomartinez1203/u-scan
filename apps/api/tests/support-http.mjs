import { createServer } from 'node:http';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../dist/app.js';
import { readEnvironment } from '../dist/config/environment.js';

// Sustituye Auth y el transporte de PostgREST. Las consultas se ejecutan con RLS en PostgreSQL local.
export async function supportHttp(as, owner, other, type, consent, panel) {
  const upstream = createServer(async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    const user = panel?.actors[token] ?? (token === 'owner' ? owner : other);
    const rpc = req.url.split('?')[0].split('/').pop();
    const reply = (value, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(value));
    };
    if (rpc === 'user') return reply({ id: user, email_confirmed_at: new Date().toISOString() });
    if (rpc === 'uscan_my_access' && !panel)
      return reply({ student: true, advisor: false, coordinator: false });
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const p = JSON.parse(raw || '{}');
    try {
      const result = await as(user, async (tx) => {
        if (rpc === 'uscan_my_access') return (await tx`select * from public.uscan_my_access()`)[0];
        if (rpc === 'uscan_sharing_v1')
          return (
            await tx`select public.uscan_sharing_v1(${p.p_action},${p.p_session ?? null},${p.p_case ?? null},${p.p_assignment ?? null},${p.p_generation ?? null}) as data`
          )[0].data;
        if (rpc === 'uscan_institutional_read_v1')
          return (
            await tx`select public.uscan_institutional_read_v1(${p.p_role},${p.p_view},${p.p_case ?? null},${p.p_state ?? null},${p.p_type ?? null},${p.p_unassigned},${p.p_offset},${p.p_from ?? null},${p.p_until ?? null}) as data`
          )[0].data;
        if (rpc === 'uscan_institutional_action_v1')
          return (
            await tx`select public.uscan_institutional_action_v1(${p.p_action},${p.p_case},${p.p_revision},${p.p_operation},${p.p_label ?? null},${p.p_code ?? null}) as data`
          )[0].data;
        if (rpc === 'uscan_versions')
          return tx`select * from public.uscan_versions() where purpose='support' order by effective_at desc limit 1`;
        if (rpc === 'uscan_consents')
          return tx`select c.* from public.uscan_consents() c join public.uscan_versions() v on c.version_id=v.id where v.purpose='support' order by c.decided_at desc limit 1`;
        if (rpc === 'uscan_support_types_v1')
          return (await tx`select public.uscan_support_types_v1() as data`)[0].data;
        if (rpc === 'uscan_support_read_v1')
          return (
            await tx`select public.uscan_support_read_v1(${p.p_scope},${p.p_offset ?? 0},${p.p_case ?? null}) as data`
          )[0].data;
        if (rpc === 'uscan_support_action_v1')
          return (
            await tx`select public.uscan_support_action_v1(${p.p_action},${p.p_operation},${p.p_case ?? null},${p.p_revision ?? null},${p.p_support ?? null},${p.p_consent ?? null}) as data`
          )[0].data;
        throw new Error('RPC inesperada');
      });
      reply(result);
    } catch (err) {
      reply({ code: err.code }, 400);
    }
  }).listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const server = createApp(readEnvironment({}), {
    url: 'http://127.0.0.1:' + upstream.address().port,
    key: 'local',
  }).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    async function call(path, status, body, key, user = 'owner') {
      const response = await globalThis.fetch(
        'http://127.0.0.1:' +
          server.address().port +
          '/api/v1/' +
          (path === 'results/sharing' ? '' : panel ? 'institutional/' : 'support/') +
          path,
        {
          method: body ? 'POST' : 'GET',
          headers: {
            ...(user ? { Authorization: 'Bearer ' + user } : {}),
            ...(key ? { 'Idempotency-Key': key } : {}),
            ...(body ? { 'Content-Type': 'application/json' } : {}),
          },
          body: JSON.stringify(body),
        },
      );
      assert.equal(response.status, status, path);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      const result = await response.json();
      assert.ok(!JSON.stringify(result).includes(consent));
      return result.data;
    }
    if (panel) return await panel.run(call);
    await call('types', 401, undefined, undefined, '');
    assert.equal((await call('types', 200))[0].id, type);
    const body = { supportTypeId: type, consentId: consent },
      key = randomUUID();
    await call('requests', 400, body);
    await call('requests', 400, { ...body, studentId: other }, key);
    await call('requests', 403, body, key, 'other');
    const first = await call('requests', 201, body, key);
    assert.equal(first.state, 'pending');
    assert.equal((await call('requests', 200, body, key)).id, first.id);
    assert.ok((await call('requests?scope=open', 200)).items.some((item) => item.id === first.id));
    const path = 'requests/' + first.id;
    await call(path, 404, undefined, undefined, 'other');
    await call(path + '/cancel', 409, { revision: 2 }, randomUUID());
    assert.equal(
      (await call(path + '/cancel', 200, { revision: 1 }, randomUUID())).state,
      'cancelled',
    );
    assert.equal((await call(path, 200)).events.length, 2);
    assert.equal((await call('requests?scope=history', 200)).items[0].id, first.id);
  } finally {
    server.close();
    upstream.close();
  }
}
