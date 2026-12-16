import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockAuth } from './auth-fixture';
import type { ConsentItem, SupportRequest } from '@u-scan/shared';

const now = '2026-01-01T13:30:00Z';
const option = {
  id: '40000000-0000-4000-8000-000000000012',
  name: 'Opción local de prueba',
  purpose: 'Solo para la prueba aislada.',
};
async function audit(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: test.info().outputPath((page.url().split('/').pop() ?? 'support') + '.png'),
  });
  expect(
    await page.locator('.support-shell').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBeTruthy();
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(result.violations.map((v) => v.id)).toEqual([]);
}

test('Apoyo público y retorno al catálogo tras ingresar', async ({ page }) => {
  await mockAuth(page);
  await page.goto('/apoyo');
  await expect(page.getByRole('heading', { name: 'Apoyo', exact: true })).toBeVisible();
  await audit(page);
  await page.getByRole('link', { name: /Explorar opciones/ }).click();
  await expect(page).toHaveURL(/auth\/ingreso/);
  await expect.poll(() => page.evaluate(() => history.state?.usr?.from)).toBe('/apoyo/opciones');
});
test('Catálogo vacío y desconexión', async ({ page, context }) => {
  await mockAuth(page, 'student');
  await page.route('**/api/v1/support/types', (route) => route.fulfill({ json: { data: [] } }));
  await page.goto('/apoyo');
  await page.getByRole('link', { name: /Explorar opciones/ }).click();
  await expect(page.getByText('Sin opciones publicadas')).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText(/Necesitas conexión para consultar o enviar/)).toBeVisible();
  await expect(page.getByText('Sin opciones publicadas')).toHaveCount(0);
});
for (const width of [320, 768, 1280]) {
  test('Apoyo voluntario, historial y cancelación a ' + width + ' px', async ({ page }) => {
    test.setTimeout(50000);
    page.setDefaultTimeout(9500);
    await page.setViewportSize({ width, height: 820 });
    await mockAuth(page, 'student');
    const doc = {
      id: '40000000-0000-4000-8000-000000000021',
      purpose: 'support' as const,
      version: 1,
      effectiveAt: now,
      body: 'Documento sintético de acompañamiento',
    };
    const support: ConsentItem = { document: doc, latest: null, purpose: 'support' };
    let current: SupportRequest | undefined;
    const operations: string[] = [];
    await page.route('**/api/v1/consents**', (route) => {
      if (route.request().method() === 'POST') {
        const decision = route.request().postDataJSON().decision;
        support.latest = {
          id: '40000000-0000-4000-8000-000000000022',
          decision,
          document: doc,
          decidedAt: now,
          withdrawnAt: null,
        };
        return route.fulfill({ json: { data: { id: support.latest.id } } });
      }
      return route.fulfill({
        json: { data: [{ purpose: 'screening', document: null, latest: null }, support] },
      });
    });
    await page.route('**/api/v1/support/**', (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (req.method() === 'POST') {
        operations.push(req.headers()['idempotency-key'] ?? '');
        if (url.pathname.endsWith('/cancel') && current) {
          current = {
            ...current,
            revision: 2,
            closedAt: now,
            state: 'cancelled',
            events: [...current.events, { state: 'cancelled', at: now }],
          };
        } else {
          expect(req.postDataJSON()).toEqual({
            supportTypeId: option.id,
            consentId: support.latest?.id,
          });
          current = {
            id: '40000000-0000-4000-8000-000000000024',
            name: option.name,
            revision: 1,
            state: 'pending',
            openedAt: now,
            closedAt: null,
            updatedAt: now,
            needsAssignment: false,
            events: [{ state: 'pending', at: now }],
          };
        }
      }
      const data = url.pathname.endsWith('/types')
        ? [option]
        : url.searchParams.has('scope')
          ? { items: current ? [current] : [], next: null, limited: false }
          : current;
      return route.fulfill({ json: { data } });
    });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    await page.goto('/apoyo');
    await page.getByRole('link', { name: /Explorar opciones/ }).click();
    await page.getByRole('button', { name: /Opción local/ }).click();
    await button('Elegir esta opción').click();
    await expect(button('Rechazar')).toBeVisible();
    await audit(page);
    await button('Rechazar').click();
    await button('Confirmar decisión').click();
    await expect(page.getByText(/Decisión registrada/)).toBeVisible();
    await button('Aceptar').click();
    await button('Confirmar decisión').click();
    await expect(button('Confirmar y enviar')).toBeVisible();
    await audit(page);
    expect(operations).toHaveLength(0);
    await button('Confirmar y enviar').click();
    await button('Ver mi solicitud').click();
    await button('Cancelar esta solicitud').click();
    await page.keyboard.press('Escape');
    await expect(button('Cancelar esta solicitud')).toBeFocused();
    await audit(page);
    await button('Cancelar esta solicitud').click();
    await button('Confirmar cancelación').click();
    await expect(page.getByText(/Cancelación registrada/)).toBeVisible();
    await page.getByRole('link', { name: 'Ver historial' }).click();
    await expect(
      page.getByRole('main', { name: 'Historial' }).getByText('Cancelada'),
    ).toBeVisible();
    await audit(page);
    expect(operations).toHaveLength(2);
    expect(new Set(operations).size).toBe(2);
    expect(operations.every((k) => !!k)).toBe(true);
    expect(page.url()).not.toContain(option.id);
  });
}
