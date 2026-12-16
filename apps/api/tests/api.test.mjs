import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { createApp } from '../dist/app.js';
import { readEnvironment } from '../dist/config/environment.js';
import { errorHandler } from '../dist/middlewares/error-handler.js';

const allowed = 'http://127.0.0.1:5173';
let server;
let root;
before(async () => {
  server = createApp(readEnvironment({ CORS_ORIGINS: allowed })).listen(0, '127.0.0.1');
  await once(server, 'listening');
  root = 'http://127.0.0.1:' + server.address().port;
});
after(() => new Promise((resolve) => server.close(resolve)));

test('valida la configuración antes de escuchar', () => {
  for (const input of [
    { PORT: '65536' },
    { PORT: '' },
    { NODE_ENV: 'unknown' },
    { CORS_ORIGINS: '*' },
    { CORS_ORIGINS: allowed + '/path' },
  ]) {
    assert.throws(() => readEnvironment(input), /Configuración inválida/);
  }
  assert.deepEqual(readEnvironment({ NODE_ENV: 'production' }).CORS_ORIGINS, []);
  assert.deepEqual(readEnvironment({ CORS_ORIGINS: allowed + '/' }).CORS_ORIGINS, [allowed]);
});

test('Vercel puede invocar directamente la aplicación exportada sin arrancar el servidor local', async () => {
  const { default: handler } = await import('../dist/app.js');
  assert.equal(typeof handler, 'function');
  const http = createServer(handler).listen(0, '127.0.0.1');
  try {
    await once(http, 'listening');
    const base = 'http://127.0.0.1:' + http.address().port;
    const health = await globalThis.fetch(base + '/api/v1/health');
    assert.equal(health.status, 200);
    assert.deepEqual((await health.json()).data, { status: 'ok' });
    const access = await globalThis.fetch(base + '/api/v1/auth/access');
    assert.equal(access.status, 401);
    assert.equal((await access.json()).error.code, 'ACCESS_DENIED');
  } finally {
    await new Promise((resolve) => http.close(resolve));
  }
});

test('health devuelve el contrato, un identificador propio y las cabeceras', async () => {
  const res = await globalThis.fetch(root + '/api/v1/health', {
    headers: { Origin: allowed, 'X-Request-Id': 'externo' },
  });
  assert.equal(res.status, 200);
  const id = res.headers.get('x-request-id');
  assert.match(id, /^[a-f0-9-]{36}$/);
  assert.deepEqual(await res.json(), { data: { status: 'ok' }, requestId: id });
  assert.equal(res.headers.get('access-control-allow-origin'), allowed);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-powered-by'), null);
});
test('acepta el preflight del frontend', async () => {
  const res = await globalThis.fetch(root + '/api/v1/health', {
    method: 'OPTIONS',
    headers: { Origin: allowed, 'Access-Control-Request-Method': 'GET' },
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('access-control-allow-origin'), allowed);
  assert.match(res.headers.get('access-control-allow-methods'), /GET/);
});

test('el catálogo propaga el token de cada solicitud al RPC de Supabase', async () => {
  const seen = [];
  const rpc = createServer((req, res) => {
    const token = req.headers.authorization;
    const valid = [
      'Bearer context-a',
      'Bearer context-b',
      'Bearer adviser',
      'Bearer guest',
    ].includes(token);
    res.writeHead(valid ? 200 : 401, { 'Content-Type': 'application/json' });
    if (!valid) return res.end(JSON.stringify({ code: 'bad_jwt', message: 'Invalid JWT' }));
    if (req.url === '/auth/v1/user')
      return res.end(
        JSON.stringify({
          id: 'isolated-context',
          is_anonymous: token === 'Bearer guest',
          user_metadata: { role: 'coordinator' },
        }),
      );
    if (req.url === '/rest/v1/rpc/uscan_my_access')
      return res.end(
        JSON.stringify({
          student: token !== 'Bearer adviser',
          advisor: token === 'Bearer adviser',
          coordinator: false,
        }),
      );
    seen.push([req.url, token]);
    res.end('[]');
  }).listen(0, '127.0.0.1');
  await once(rpc, 'listening');
  const api = createApp(readEnvironment({}), {
    url: 'http://127.0.0.1:' + rpc.address().port,
    key: 'test-publishable',
  }).listen(0, '127.0.0.1');
  try {
    await once(api, 'listening');
    for (const token of ['context-a', 'context-b']) {
      const response = await globalThis.fetch(
        'http://127.0.0.1:' + api.address().port + '/api/v1/stations',
        {
          headers: { Authorization: 'Bearer ' + token },
        },
      );
      assert.equal(response.status, 200);
      assert.deepEqual((await response.json()).data, []);
      assert.equal(response.headers.get('cache-control'), 'no-store');
    }
    assert.deepEqual(seen, [
      ['/rest/v1/rpc/uscan_station_catalog', 'Bearer context-a'],
      ['/rest/v1/rpc/uscan_station_catalog', 'Bearer context-b'],
    ]);
    const request = (path, token) =>
      globalThis.fetch('http://127.0.0.1:' + api.address().port + '/api/v1/' + path, {
        headers: { Authorization: 'Bearer ' + token },
      });
    assert.equal((await request('stations', 'adviser')).status, 403);
    assert.equal((await request('auth/access', 'invalid')).status, 401);
    assert.equal((await request('auth/access', 'guest')).status, 401);
    assert.equal((await request('auth/access?user_id=someone', 'context-a')).status, 400);
    assert.deepEqual((await (await request('auth/access', 'adviser')).json()).data, {
      student: false,
      advisor: true,
      coordinator: false,
    });
  } finally {
    await Promise.all([api, rpc].map((server) => new Promise((resolve) => server.close(resolve))));
  }
});

for (const [name, path, options, status, code] of [
  [
    'origen rechazado',
    '/api/v1/health',
    { headers: { Origin: 'https://otro.example' } },
    403,
    'ORIGIN_DENIED',
  ],
  ['ruta sin versión', '/api/health', {}, 404, 'NOT_FOUND'],
  ['catálogo sin sesión', '/api/v1/stations', {}, 401, 'ACCESS_DENIED'],
  ['consulta inválida', '/api/v1/health?extra=1', {}, 400, 'INVALID_REQUEST'],
  [
    'JSON mal formado',
    '/api/v1/health',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' },
    400,
    'INVALID_BODY',
  ],
  [
    'límite JSON',
    '/api/v1/health',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: 'a'.repeat(16384) }),
    },
    413,
    'PAYLOAD_TOO_LARGE',
  ],
  [
    'formato no admitido',
    '/api/v1/health',
    { method: 'POST', body: 'text' },
    415,
    'UNSUPPORTED_MEDIA_TYPE',
  ],
]) {
  test(name, async () => {
    const res = await globalThis.fetch(root + path, options);
    assert.equal(res.status, status);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const result = await res.json();
    assert.equal(result.requestId, res.headers.get('x-request-id'));
    assert.equal(result.error.code, code);
    if (status === 403) assert.equal(res.headers.get('access-control-allow-origin'), null);
  });
}

test('un error inesperado produce 500 con mensaje público', () => {
  let body;
  let status;
  const response = {
    locals: { requestId: 'test' },
    status(value) {
      status = value;
      return this;
    },
    json(value) {
      body = value;
    },
  };
  errorHandler(new Error('detalle privado'), {}, response, assert.fail);
  assert.equal(status, 500);
  assert.deepEqual(body, {
    requestId: 'test',
    error: { code: 'INTERNAL_ERROR', message: 'Ocurrió un error interno.' },
  });
});
