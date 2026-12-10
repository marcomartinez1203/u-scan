import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer, preview } from 'vite';

const pwaDir = fileURLToPath(new URL('../', import.meta.url));
const host = 'http://127.0.0.1';
const server = spawn(process.execPath, ['dist/server.js'], {
  cwd: new URL('../../api/', import.meta.url),
  env: {
    ...process.env,
    NODE_ENV: 'production',
    HOST: '127.0.0.1',
    PORT: '3000',
    CORS_ORIGINS: host + ':5173,' + host + ':4173',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let dev, production, browser;
try {
  const [line] = await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => {
      throw new Error(
        'La API de prueba no pudo iniciar. Comprueba la compilación y el puerto 3000.',
      );
    }),
  ]);
  assert.equal(JSON.parse(line).event, 'listening');
  const config = { root: pwaDir, logLevel: 'error' };
  dev = await createServer(config);
  await dev.listen();
  browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {},
  );
  const page = await browser.newPage();
  await page.goto(host + ':5173');
  const proxied = await page.evaluate(async () =>
    (await import('/src/services/api.ts')).api.request('v1/health'),
  );
  assert.equal(proxied.data.status, 'ok');
  const direct = await page.evaluate(async () =>
    (await fetch('http://127.0.0.1:3000/api/v1/health')).json(),
  );
  assert.equal(direct.data.status, 'ok');
  production = await preview(config);
  await page.goto(host + ':4173');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const observed = await page.evaluate(async () => {
    const response = await fetch('/api/v1/health');
    return [
      response.status,
      (await response.json()).data.status,
      response.headers.get('cache-control'),
      Boolean(await globalThis.caches.match('/api/v1/health')),
    ];
  });
  assert.deepEqual(observed, [200, 'ok', 'no-store', false]);
  await page.context().setOffline(true);
  assert.equal(
    await page.evaluate(() =>
      fetch('/api/v1/health').then(
        () => false,
        () => true,
      ),
    ),
    true,
  );
  const nextError = once(server.stderr, 'data', { signal: AbortSignal.timeout(5000) });
  const invalid = await fetch(host + ':3000/api/v1/health?private=privacy-probe', {
    headers: { Authorization: 'Bearer privacy-probe' },
  });
  assert.equal(invalid.status, 400);
  const [record] = await nextError;
  assert.equal(JSON.parse(record).code, 'INVALID_REQUEST');
  assert.ok(!record.toString().includes('privacy-probe'));
  console.log(
    'Verificados cliente web, proxy, CORS, respuesta sin caché, modo offline y registro de errores.',
  );
} finally {
  await browser?.close();
  await dev?.close();
  if (production) await new Promise((resolve) => production.httpServer.close(resolve));
  server.kill();
}
