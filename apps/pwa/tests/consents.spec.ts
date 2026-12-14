import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { ConsentDecision, ConsentDocument, ConsentItem, ConsentReceipt } from '@u-scan/shared';
import { mockAuth } from './auth-fixture';

test('dos decisiones independientes, confirmación, historial y retirada', async ({
  page,
  context,
}) => {
  await mockAuth(page, 'student');
  const items: ConsentItem[] = (['screening', 'support'] as const).map((purpose, i) => ({
    purpose,
    document: {
      purpose,
      id: '00000000-0000-4000-8000-00000000000' + i,
      version: 1,
      effectiveAt: '2026-01-01T12:00:00Z',
      body: 'Texto de prueba local para la finalidad.',
    },
    latest: null,
  }));
  const receipts: ConsentReceipt[] = [];
  const mutations: string[] = [];
  await page.route('**/api/v1/consents**', async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    if (request.method() === 'POST') {
      mutations.push(path);
      if (path.endsWith('withdrawals')) {
        const row = receipts.find((r) => r.id === request.postDataJSON().consentId)!;
        row.withdrawnAt = '2026-02-02T16:00:00Z';
      } else {
        const item = items.find((i) => path.includes('/' + i.purpose + '/'))!;
        const row = {
          id: 'decision-' + receipts.length,
          document: item.document as ConsentDocument,
          decision: request.postDataJSON().decision as ConsentDecision,
          decidedAt: '2026-02-01T12:00:00Z',
          withdrawnAt: null,
        };
        item.latest = row;
        receipts.unshift(row);
      }
      return path.endsWith('withdrawals')
        ? route.fulfill({ status: 204 })
        : route.fulfill({ json: { data: { id: receipts[0]!.id } } });
    }
    if (path.endsWith('/access')) return route.fulfill({ status: 403, json: {} });
    return route.fulfill({
      json: { data: path.endsWith('/history') ? { entries: receipts, next: null } : items },
    });
  });
  await page.goto('/recorrido?estacion=visual');
  await expect(page.getByRole('dialog')).toContainText('necesitas una autorización');
  await page.getByRole('link', { name: 'Consultar mis autorizaciones' }).click();
  const screening = page.getByRole('region', { name: 'Tamizaje', exact: true });
  const support = page.getByRole('region', { name: 'Acompañamiento institucional', exact: true });
  const confirm = page.getByRole('button', { name: 'Confirmar decisión' });
  await support.getByRole('button', { name: 'Aceptar' }).click();
  await page.getByRole('button', { name: 'Volver sin guardar' }).click();
  expect(mutations).toHaveLength(0);
  await screening.getByRole('button', { name: 'Rechazar' }).click();
  await confirm.click();
  await expect(screening).toContainText('Autorización rechazada');
  await support.getByRole('button', { name: 'Aceptar' }).click();
  await confirm.click();
  await expect(support).toContainText('Autorización aceptada');
  await page.reload();
  await expect(screening).toContainText('Autorización rechazada');
  await support.getByRole('button', { name: 'Retirar autorización' }).click();
  await confirm.click();
  await expect(support).toContainText('Autorización retirada');
  await page.getByRole('button', { name: 'Consultar historial' }).click();
  await expect(page.getByRole('region', { name: 'Historial de decisiones' })).toContainText(
    'Retirada el',
  );
  await context.setOffline(true);
  await expect(page.getByText('Necesitas conexión para verificar tu sesión.')).toBeVisible();
  await expect(support).toHaveCount(0);
  await context.setOffline(false);
  await expect(screening).toContainText('Autorización rechazada');
  expect(mutations).toHaveLength(3);
});

test('borradores de solo lectura, reflujo y accesibilidad de la decisión', async ({ page }) => {
  await mockAuth(page, 'student');
  const items: ConsentItem[] = [
    { purpose: 'screening', document: null, latest: null },
    { purpose: 'support', document: null, latest: null },
  ];
  await page.route('**/api/v1/consents', (r) => r.fulfill({ json: { data: items } }));
  await page.goto('/autorizaciones');
  await expect(page.getByText('Propuesta pendiente de revisión institucional')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^(Aceptar|Rechazar)$/ })).toHaveCount(0);
  items[0]!.document = {
    purpose: 'screening',
    id: 'v',
    version: 2,
    body: 'Texto en el entorno de ensayo',
    effectiveAt: '2026-01-01T00:00:00Z',
  };
  await page.reload();
  await expect(page.getByRole('button', { name: 'Aceptar' })).toBeVisible();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const overflows = await page
      .locator('.consent-page')
      .evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect(overflows).toBe(false);
  }
  await page.setViewportSize({ width: 320, height: 740 });
  const audit = async () =>
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze()
      ).violations.map((v) => v.id),
    ).toEqual([]);
  await audit();
  const accept = page.getByRole('button', { name: 'Aceptar' });
  await accept.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toContainText('versión 2');
  await audit();
  await page.keyboard.press('Escape');
  await expect(accept).toBeFocused();
  await page.route('**/consents/screening/decisions', (route) =>
    route.fulfill({ status: 409, json: { error: { code: 'CONSENT_CHANGED' } } }),
  );
  await accept.click();
  items[0]!.document = {
    ...items[0]!.document!,
    id: 'v3',
    version: 3,
    body: 'Texto actualizado del ensayo',
  };
  await page.getByRole('button', { name: 'Confirmar decisión' }).click();
  await expect(page.getByRole('alert')).toContainText('La versión o el estado cambió');
  await page.getByRole('button', { name: 'Volver a consultar' }).click();
  await expect(page.getByText('Texto actualizado del ensayo')).toBeVisible();
  await expect(page.getByText('Sin decisión para esta versión')).toBeVisible();
});
