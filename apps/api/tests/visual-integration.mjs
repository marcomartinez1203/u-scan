import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import console from 'node:console';
import { createApp } from '../dist/app.js';
import { readEnvironment } from '../dist/config/environment.js';

// Solo se invoca desde el clúster desechable del ensayo de concurrencia.
export async function installVisual(sql) {
  const ddl = await readFile(
    new URL('../../../supabase/migrations/20261212000300_visual_v1.sql', import.meta.url),
    'utf8',
  );
  await sql.begin((tx) => tx.unsafe(ddl).simple());
}
export async function testVisual(sql, subject, stranger, session) {
  const execute = (user, action) =>
    sql.begin(async (tx) => {
      await tx`SELECT set_config('request.jwt.claim.sub',${user},true)`;
      await tx`SET LOCAL ROLE authenticated`;
      return action(tx);
    });
  const [run] = await execute(
    subject,
    (tx) =>
      tx`SELECT public.uscan_station(${session},(SELECT id FROM uscan.stations WHERE code='visual'),false) id`,
  );
  const stamp = new Date().toISOString();
  const upstream = createServer(async (req, res) => {
    const user = req.headers.authorization === 'Bearer owner' ? subject : stranger;
    const rpc = req.url.split('?')[0].split('/').pop();
    res.setHeader('content-type', 'application/json');
    const reply = (data, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(data));
    };
    if (rpc === 'user') return reply({ id: user, email_confirmed_at: stamp });
    if (rpc === 'uscan_my_access')
      return reply({ student: true, advisor: false, coordinator: false });
    if (rpc === 'uscan_versions')
      return reply([
        { id: 'local', version: 1, body: 'Local', purpose: 'screening', effective_at: stamp },
      ]);
    if (rpc === 'uscan_consents')
      return reply([{ id: 'local', decision: 'accepted', withdrawn_at: null, decided_at: stamp }]);
    if (rpc !== 'uscan_visual_v1') return reply({}, 404);
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const { p_session, p_command } = JSON.parse(raw);
    try {
      const [out] = await execute(
        user,
        (tx) =>
          tx`select public.uscan_visual_v1(${p_session},${p_command === null ? null : tx.json(p_command)}) data`,
      );
      reply(out.data);
    } catch (err) {
      if (!['42501', '23514', '23505'].includes(err.code)) console.error(err.message, err.where);
      reply({ code: err.code, message: 'local' }, 400);
    }
  }).listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const app = createApp(readEnvironment({}), {
    url: 'http://127.0.0.1:' + upstream.address().port,
    key: 'test',
  }).listen(0, '127.0.0.1');
  try {
    await once(app, 'listening');
    const request = (body, user = 'owner') =>
      globalThis.fetch(
        'http://127.0.0.1:' +
          app.address().port +
          '/api/v1/journey/sessions/' +
          session +
          '/visual',
        {
          headers: { Authorization: 'Bearer ' + user, 'Content-Type': 'application/json' },
          method: body ? 'POST' : 'GET',
          body: JSON.stringify(body),
        },
      );
    const send = async (command) => {
      const result = await request(command ? { key: randomUUID(), ...command } : undefined);
      assert.equal(result.status, 200, command?.kind);
      assert.equal(result.headers.get('cache-control'), 'no-store');
      return (await result.json()).data;
    };
    assert.equal((await request(undefined, 'other')).status, 403);
    assert.equal((await request({ kind: 'finish', key: randomUUID(), score: 5 })).status, 400);
    assert.equal((await request({ kind: 'finish', key: randomUUID() })).status, 409);
    const plan = await send();
    assert.equal(plan.length, 4);
    for (const { code } of plan) {
      await send({ kind: 'start', code, viewport: 'compact' });
      if (code === 'contrast') {
        await send({ code, kind: 'skip', item: 1 });
        continue;
      }
      if (code === 'symbols') {
        await send({ code, kind: 'help', item: 1 });
        await send({ code, kind: 'pause', item: 1 });
        await send({ kind: 'resume', code, viewport: 'medium' });
      }
      for (const item of [1, 2, 3]) {
        if (code === 'reading' && item === 2) {
          await send({ code, kind: 'skip_item', item });
          continue;
        }
        const answer = {
          code,
          item,
          key: randomUUID(),
          kind: 'answer',
          answer: 'option_2',
          ms: 123,
          adaptations: ['contrast'],
        };
        await Promise.all([send(answer), send(answer)]);
        assert.equal((await request({ ...answer, adaptations: [] })).status, 409);
        assert.equal((await request({ ...answer, key: randomUUID() })).status, 409);
      }
    }
    const final = await send({ kind: 'finish' });
    assert.ok(final.every((r) => r.closed && r.done === 3));
    assert.deepEqual(await send(), final);
    assert.equal(
      final.reduce((n, r) => n + r.answered, 0),
      8,
    );
    const [saved] =
      await sql`SELECT count(*)::int n FROM uscan.responses WHERE run_id=${run.id} AND duration_ms=123`;
    assert.equal(saved.n, 8);
    console.info(
      'Integración visual local: Express + SDK + adaptador HTTP + PostgreSQL. Reintentos, respuesta, omisión, cierre y relectura correctos.',
    );
  } finally {
    await Promise.all([app, upstream].map((s) => new Promise((resolve) => s.close(resolve))));
  }
}
