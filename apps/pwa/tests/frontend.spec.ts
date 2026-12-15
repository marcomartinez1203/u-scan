import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mockAuth } from './auth-fixture';
test.beforeEach(async ({ page }) => {
  await mockAuth(page, 'student');
});
const heading = 'Explora a tu ritmo.';
async function audit(page: Page) {
  await expect(page.locator('ion-content')).toHaveClass(/hydrated/);
  await page.evaluate(() => document.fonts.ready);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  );
}
test('bienvenida, teclado, diálogo de instrucciones e historial', async ({ page }) => {
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/')) requests.push(new URL(r.url()).pathname);
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.getByRole('button', { name: 'Cómo funciona' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await audit(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Cómo funciona' })).toBeFocused();
  await page.getByRole('link', { name: 'Explorar mi recorrido' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(
    page.getByRole('navigation').getByRole('link', { name: 'Mi recorrido' }),
  ).toHaveAttribute('aria-current', 'page');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mi recorrido' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
  expect(errors).toEqual([]);
  expect(requests.every((path) => ['/api/v1/auth/access', '/api/v1/journey'].includes(path))).toBe(
    true,
  );
});
test('mapa y lista comparten cuatro nodos libres y accesibles', async ({ page }) => {
  await page.goto('/recorrido');
  for (const name of ['Tecnológica', 'Visual', 'Cognitiva', 'Auditiva']) {
    const node = page.getByRole('button', { name: new RegExp('^' + name + ' ') });
    await node.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toHaveAccessibleName('Estación ' + name.toLowerCase());
    await page.keyboard.press('Escape');
    await expect(node).toBeFocused();
    await expect(node).toHaveAccessibleName(name + ' Pendiente');
  }
  await page.getByRole('button', { name: 'Accesibilidad' }).click();
  await page.getByRole('checkbox').check();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Lista', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    page.getByRole('list', { name: 'Estaciones disponibles' }).getByRole('button'),
  ).toHaveCount(4);
  await page.getByRole('button', { name: 'Mapa', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Mapa', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
for (const width of [320, 768, 1440]) {
  test('accesibilidad y disposición a ' + width + ' px', async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width === 320 ? 740 : 900 });
    for (const path of ['/', '/recorrido']) {
      await page.goto(path);
      await audit(page);
      await page.screenshot({
        path: testInfo.outputPath(
          (path === '/' ? 'bienvenida' : 'recorrido') + '-' + width + '.png',
        ),
      });
      if (width === 320) await page.addStyleTag({ content: 'html{font-size:200%!important}' });
      const overflowing = await page
        .locator('header a,header button,main button,main h1, main h2, main a, footer')
        .evaluateAll((els) =>
          els
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.left < -1 || r.right > window.innerWidth + 1;
            })
            .map((el) => el.textContent),
        );
      expect(overflowing).toEqual([]);
    }
  });
}
test('Las palabras de la navegación y el título se mantienen completas al ampliar', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('heading', { name: heading }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  for (const [width, size] of [
    [393, 100],
    [320, 200],
    [640, 200],
  ] as const) {
    await page.setViewportSize({ width, height: 820 });
    await page.evaluate((percent) => {
      document.documentElement.style.fontSize = percent + '%';
    }, size);
    const broken = await page
      .locator('.header-inner a, .access-button, .hero h1')
      .evaluateAll((els) => {
        const errors: string[] = [];
        for (const el of els) {
          const bounds = el.getBoundingClientRect();
          if (
            bounds.left < -1 ||
            bounds.right > innerWidth + 1 ||
            el.scrollWidth > el.clientWidth + 1
          )
            errors.push(el.textContent ?? 'control');
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            for (const word of (node.textContent ?? '').matchAll(/\p{L}+/gu)) {
              const range = document.createRange();
              range.setStart(node, word.index);
              range.setEnd(node, word.index + word[0].length);
              if (range.getClientRects().length > 1) errors.push(word[0]);
            }
          }
        }
        return errors;
      });
    expect(broken, width + 'px al ' + size + '%').toEqual([]);
  }
});
test('movimiento reducido, modo oscuro y colores forzados', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
  await page.goto('/recorrido');
  await expect(page.getByRole('button', { name: 'Lista', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await audit(page);
  await page.goto('/');
  await audit(page);
  await page.emulateMedia({ forcedColors: 'active' });
  await page.getByRole('button', { name: 'Cómo funciona' }).focus();
  await expect(page.getByRole('button', { name: 'Cómo funciona' })).toHaveCSS(
    'outline-style',
    'solid',
  );
});
test('las rutas auxiliares y el retorno a bienvenida siguen disponibles', async ({ page }) => {
  for (const path of ['/verification', '/missing']) {
    await page.goto(path);
    await audit(page);
  }
  await page.getByRole('link', { name: 'Volver al inicio' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});
