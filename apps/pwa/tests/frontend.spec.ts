import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('inicia sin errores y permite interacción con teclado sin consultar una API', async ({
  page,
}) => {
  const errors: string[] = [];
  const apiRequests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api')) apiRequests.push(request.url());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Entorno de prueba', level: 1 })).toBeVisible();
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('banner')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Comprobar interacción' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('La interacción funciona correctamente.');
  expect(errors).toEqual([]);
  expect(apiRequests).toEqual([]);
});

test('navega, mueve el foco, recarga rutas y permite volver con el historial', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Verificación', exact: true }).click();
  await expect(page).toHaveURL('/verification');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page).toHaveTitle('Verificación de navegación | U-Scan');
  await expect(page.getByRole('link', { name: 'Verificación', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Verificación de navegación' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Entorno de prueba' })).toBeVisible();
});

test('permite recuperarse de una ruta desconocida', async ({ page }) => {
  await page.goto('/missing');
  await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
  await page.getByRole('link', { name: 'Volver al inicio' }).click();
  await expect(page.getByRole('heading', { name: 'Entorno de prueba' })).toBeFocused();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`accesibilidad automática y reflujo a 320 px en modo ${colorScheme}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('ion-content')).toHaveClass(/hydrated/);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
    const button = await page.getByRole('button').boundingBox();
    expect(button?.height).toBeGreaterThanOrEqual(44);
    expect(button?.width).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: testInfo.outputPath(`mobile-${colorScheme}.png`) });
    await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    const overflowing = await page.locator('main, header, footer, main *').evaluateAll((elements) =>
      elements
        .filter((element) => {
          const rect = element.getBoundingClientRect();
          return rect.left < 0 || rect.right > window.innerWidth;
        })
        .map((element) => element.tagName),
    );
    expect(overflowing).toEqual([]);
    await page.getByRole('button').click();
    await expect(page.getByRole('status')).toHaveText('La interacción funciona correctamente.');
    await page.screenshot({ path: testInfo.outputPath(`mobile-${colorScheme}-large-text.png`) });
  });
}

test('mantiene la base responsive en escritorio y colores forzados', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Entorno de prueba' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('desktop.png') });
  await page.emulateMedia({ forcedColors: 'active' });
  await page.getByRole('button').focus();
  await expect(page.getByRole('button')).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Space');
  await expect(page.getByRole('status')).toHaveText('La interacción funciona correctamente.');
});

test('las páginas auxiliares mantienen las bases de accesibilidad', async ({ page }) => {
  for (const path of ['/verification', '/missing']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  }
});
