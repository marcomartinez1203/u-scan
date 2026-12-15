import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function ready(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Explora a tu ritmo.' })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
          once: true,
        }),
      );
    }
  });
}

test('manifest, iconos y criterios de instalación de Chromium', async ({
  playwright,
}, testInfo) => {
  // Un contexto persistente evita el modo incógnito, que impide evaluar la instalación.
  const context = await playwright.chromium.launchPersistentContext(
    testInfo.outputPath('install-profile'),
    {
      headless: true,
      baseURL: 'http://127.0.0.1:4173',
      ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
    },
  );
  try {
    const page = await context.newPage();
    await ready(page);
    expect(await page.evaluate(() => window.isSecureContext)).toBe(true);
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    const response = await page.request.get('/manifest.webmanifest');
    expect(response.ok()).toBe(true);
    const manifest = await response.json();
    expect(manifest).toMatchObject({
      name: 'U-Scan',
      short_name: 'U-Scan',
      display: 'standalone',
      start_url: '/',
      scope: '/',
      id: '/',
      lang: 'es',
    });
    for (const icon of manifest.icons as { src: string; sizes: string; purpose: string }[]) {
      const size = Number(icon.sizes.split('x')[0]);
      expect([192, 512]).toContain(size);
      const info = await page.evaluate(async (src) => {
        const image = new Image();
        image.src = src;
        await image.decode();
        return { width: image.naturalWidth, height: image.naturalHeight };
      }, icon.src);
      expect(info).toEqual({ width: size, height: size });
    }
    expect(
      manifest.icons.filter((icon: { purpose: string }) => icon.purpose === 'maskable'),
    ).toHaveLength(2);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('sizes', '180x180');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Page.enable');
    await expect
      .poll(async () => (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors)
      .toEqual([]);
    await cdp.detach();
  } finally {
    await context.close();
  }
});

test('precarga solo recursos estáticos y no guarda solicitudes API ni rutas privadas', async ({
  page,
  context,
}) => {
  await ready(page);
  await context.route('**/api/v1/student-profile/me', (route) =>
    route.fulfill({
      headers: { 'Cache-Control': 'no-store' },
      json: { data: { binding: 'pending', academic: null } },
    }),
  );
  const profile = await page.evaluate(async () =>
    (await fetch('/api/v1/student-profile/me')).json(),
  );
  expect(profile.data.binding).toBe('pending');
  const support = '/api/v1/support/requests?scope=open';
  await context.route('**/api/v1/support/requests**', (route) =>
    route.fulfill({
      headers: { 'Cache-Control': 'no-store' },
      json: { data: { items: [], next: null, limited: false } },
    }),
  );
  expect(await page.evaluate(async (url) => (await fetch(url)).ok, support)).toBe(true);
  const queue = '/api/v1/institutional/referrals/search';
  await context.route('**' + queue, (route) =>
    route.fulfill({
      headers: { 'Cache-Control': 'no-store' },
      json: { data: { items: [], next: null, types: [] } },
    }),
  );
  expect(
    await page.evaluate(
      async (url) => (await fetch(url, { method: 'POST', body: '{}', cache: 'no-store' })).ok,
      queue,
    ),
  ).toBe(true);
  await context.route('**/api/v1/journey', (route) =>
    route.fulfill({ headers: { 'Cache-Control': 'no-store' }, json: { data: { session: null } } }),
  );
  const visual = '/api/v1/journey/sessions/10000000-0000-4000-8000-000000000001/visual';
  await context.route('**' + visual, (route) =>
    route.fulfill({ headers: { 'Cache-Control': 'no-store' }, json: { data: [] } }),
  );
  expect(await page.evaluate(async (url) => (await fetch(url)).ok, visual)).toBe(true);
  expect(
    await page.evaluate(async () => (await (await fetch('/api/v1/journey')).json()).data.session),
  ).toBeNull();
  await context.route('**/api/v1/consents/history', (route) =>
    route.fulfill({
      headers: { 'Cache-Control': 'no-store' },
      json: { data: { entries: [], next: null } },
    }),
  );
  const history = await page.evaluate(async () => (await fetch('/api/v1/consents/history')).json());
  expect(history.data.entries).toEqual([]);
  await context.route('**/api/v1/auth/access', (route) =>
    route.fulfill({ status: 401, headers: { 'Cache-Control': 'no-store' }, json: {} }),
  );
  await page.evaluate(async () => {
    // Sondas contra el servidor estático local, sin datos de estudiantes ni backend.
    await fetch('/api/pwa-cache-probe?probe=1', { cache: 'no-store' });
    await fetch('/api/v1/auth/access', { cache: 'no-store' });
    await fetch('/perfil', { cache: 'no-store' });
    await fetch('/autorizaciones', { cache: 'no-store' });
    await fetch('/auth/confirmar?code=local-test', { cache: 'no-store' });
    await fetch('/results/pwa-cache-probe', { cache: 'no-store' });
    await fetch('/auth/pwa-cache-probe', { method: 'POST', body: 'probe' });
  });
  const entries = await page.evaluate(async () => {
    const keys = await caches.keys();
    return (
      await Promise.all(
        keys.map(async (key) =>
          (await (await caches.open(key)).keys()).map((request) => request.url),
        ),
      )
    ).flat();
  });
  expect(entries.length).toBeGreaterThan(8);
  for (const entry of entries) {
    const url = new URL(entry);
    expect(url.origin).toBe('http://127.0.0.1:4173');
    expect(url.pathname).toMatch(
      /^\/(?:index\.html|manifest\.webmanifest|assets\/.+\.(?:js|css|woff2?)|icons\/.+\.(?:png|svg))$/,
    );
    expect(url.searchParams.has('probe')).toBe(false);
  }
  expect(entries.some((entry) => entry.includes('/icons/maskable-512.png'))).toBe(true);
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(1);
});

test('arranca offline, cambia de ruta y recupera la conexión sin errores', async ({
  page,
  context,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await ready(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Estás sin conexión' })).toBeVisible();
  await expect(
    page.getByText('Sin conexión. Solo está disponible', { exact: false }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 740 });
  await expect(page.locator('ion-content')).toHaveClass(/hydrated/);
  const accessibility = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('offline-mobile.png') });
  await page.getByRole('link', { name: 'Abrir pantalla disponible' }).click();
  await expect(page.getByRole('heading', { name: 'Verificación de navegación' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Verificación de navegación' })).toBeVisible();
  await page.goto('/offline');
  await expect(page.getByRole('heading', { name: 'Estás sin conexión' })).toBeVisible();
  const apiFailed = await page.evaluate(async () => {
    try {
      await fetch('/api/pwa-cache-probe?probe=1');
      return false;
    } catch {
      return true;
    }
  });
  expect(apiFailed).toBe(true);
  const privatePage = await context.newPage();
  await expect(privatePage.goto('/results/pwa-cache-probe')).rejects.toThrow();
  await privatePage.close();
  await context.setOffline(false);
  await expect(page.getByRole('heading', { name: 'Contenido sin conexión' })).toBeVisible();
  await page.getByRole('link', { name: 'Volver al inicio', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Explora a tu ritmo.' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('una versión nueva espera autorización y se activa al aceptar la actualización', async ({
  page,
}) => {
  await ready(page);
  const swPath = resolve('dist/sw.js');
  const original = await readFile(swPath, 'utf8');
  await page.evaluate(() => {
    document.documentElement.dataset.beforePwaUpdate = 'true';
  });
  try {
    // Cambia los bytes de un SW real generado por Workbox, sin reemplazar su comportamiento.
    await writeFile(swPath, `${original}\n// Prueba de actualización ${Date.now()}\n`, 'utf8');
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await expect
      .poll(() => page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).waiting)))
      .toBe(true);
    await expect(page.getByRole('button', { name: 'Actualizar ahora' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.dataset.beforePwaUpdate)).toBe(
      'true',
    );
    await page.getByRole('button', { name: 'Más tarde' }).click();
    await expect(page.getByRole('button', { name: 'Actualizar ahora' })).toHaveCount(0);
    expect(
      await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).waiting)),
    ).toBe(true);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.getByRole('button', { name: 'Actualizar ahora' }).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-before-pwa-update', 'true');
    await expect(page.getByRole('heading', { name: 'Explora a tu ritmo.' })).toBeVisible();
    expect(
      await page.evaluate(async () => Boolean((await navigator.serviceWorker.ready).waiting)),
    ).toBe(false);
  } finally {
    await writeFile(swPath, original, 'utf8');
  }
});
