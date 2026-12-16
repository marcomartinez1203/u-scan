import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockAuth } from './auth-fixture';
import { stations } from '../src/features/screening/stations';
import { topics } from '../src/features/results/catalog';
import type { ActivityParticipation } from '@u-scan/shared';

const id = '30000000-0000-4000-8000-000000000009';
const closedAt = '2026-01-01T13:30:00Z';
async function audit(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: test
      .info()
      .outputPath(
        'view-' +
          (page.url().split('/').pop() ?? 'page') +
          '-' +
          (await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)) +
          '.png',
      ),
  });
  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(report.violations.map((r) => r.id)).toEqual([]);
  expect(
    await page.locator('.results-shell').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBeTruthy();
}
test('La orientación es pública y no consulta datos del recorrido', async ({ page }) => {
  const calls: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/api/v1/results')) calls.push(r.url());
  });
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  await page.getByRole('link', { name: 'Opciones de apoyo' }).click();
  await expect(page.getByRole('heading', { name: 'Bienestar Universitario' })).toBeVisible();
  await audit(page);
  expect(calls).toEqual([]);
});
for (const width of [320, 768, 1280]) {
  test(
    'Cierre, consulta, navegación accesible y retirada a ' + width + ' px',
    async ({ page, context }) => {
      await page.setViewportSize({ width, height: 850 });
      await mockAuth(page, 'student');
      let closed = false,
        withdrawn = false;
      await page.route('**/api/v1/journey**', (route) => {
        if (route.request().method() === 'POST') {
          closed = true;
          return route.fulfill({ status: 204 });
        }
        return route.fulfill({
          json: {
            data: {
              authorized: true,
              total: 4,
              completed: 4,
              session: {
                id,
                startedAt: '2026-01-01T13:00:00Z',
                state: closed ? 'completed' : 'open',
                endedAt: closed ? closedAt : null,
              },
              stations: stations.map((s) => ({
                id: s.id,
                code: s.id,
                name: s.name,
                state: 'completed',
              })),
            },
          },
        });
      });
      const rows = stations.map((s) => ({
        station: s.id,
        completeRecord: s.id !== 'technological',
        activities:
          s.id === 'technological'
            ? []
            : Object.keys(topics[s.id].activities).map((activity, i): ActivityParticipation => {
                const entry = {
                  activity,
                  total: 3,
                  answered: 0,
                  skippedItems: 0,
                  skippedRemainder: 0,
                };
                if (s.id === 'auditory') return { ...entry, state: 'skipped', skippedRemainder: 3 };
                if (s.id === 'visual' && i === 0)
                  return {
                    ...entry,
                    state: 'partial',
                    answered: 1,
                    skippedItems: 1,
                    skippedRemainder: 1,
                  };
                if (s.id === 'visual' && i === 1)
                  return { ...entry, state: 'interrupted', answered: 1 };
                if (s.id === 'visual' && i === 2) return { ...entry, state: 'pending' };
                return { ...entry, state: 'completed', answered: 3 };
              }),
      }));
      await page.route('**/api/v1/results/**', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/availability'))
          return route.fulfill({
            json: {
              data: { state: withdrawn ? 'withdrawn' : 'completed', publication: 'not_enabled' },
            },
          });
        if (withdrawn) return route.fulfill({ status: 403, json: {} });
        expect(path).toContain('/sessions/' + id);
        return route.fulfill({
          json: {
            data: {
              closedAt,
              publication: 'not_enabled',
              stations: path.endsWith(id)
                ? rows
                : rows.filter((r) => path.endsWith('/' + r.station)),
            },
          },
        });
      });
      let shared = false;
      await page.route('**/api/v1/results/sharing', (route) => {
        const body = route.request().postDataJSON();
        expect(body.sessionId).toBe(id);
        if (body.action !== 'options') shared = body.action === 'share';
        return route.fulfill({
          json: {
            data: {
              counts: { visual: 5, auditory: 0, cognitive: 12 },
              options: [
                {
                  caseId: 'test',
                  type: 'Apoyo local',
                  advisor: 'Profesional A',
                  generation: shared ? 1 : 0,
                  assignment: 2,
                  shared,
                },
              ],
            },
          },
        });
      });
      await page.goto('/recorrido');
      await page.getByRole('button', { name: 'Finalizar recorrido' }).click();
      await expect(page.getByRole('heading', { name: 'Recorrido finalizado' })).toBeVisible();
      await audit(page);
      await page.getByRole('link', { name: 'Ver mi participación' }).click();
      await expect(page.getByText('Participación omitida')).toBeVisible();
      await expect(page.getByText('Detalle incompleto')).toBeVisible();
      await audit(page);
      await page.getByRole('button', { name: 'Consultar profesionales y permisos' }).click();
      await page.getByRole('button', { name: /Revisar y compartir/ }).click();
      await expect(page.getByRole('dialog')).toContainText('Visual · 5');
      expect(shared).toBe(false);
      await audit(page);
      await page.getByRole('button', { name: 'Autorizar y compartir' }).click();
      await expect(page.getByText('Resumen compartido')).toBeVisible();
      await page.getByRole('button', { name: /Retirar acceso/ }).click();
      await expect(page.getByText('Sin compartir', { exact: true })).toBeVisible();
      expect(shared).toBe(false);
      const visual = page.getByRole('link', { name: /^Visual/ });
      await visual.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByText('Interrumpida', { exact: true })).toBeVisible();
      await expect(page.getByText('Pendiente', { exact: true })).toBeVisible();
      await expect(page.getByText('Participación parcial', { exact: true })).toBeVisible();
      await expect(page.getByText('Realizada', { exact: true })).toBeVisible();
      await audit(page);
      await page.getByRole('link', { name: 'Volver a mi participación' }).click();
      await expect(visual).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByText('Interrumpida', { exact: true })).toBeVisible();
      expect(page.url()).not.toContain(id);
      if (width === 320) {
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '200%';
        });
        await audit(page);
        await expect(page.locator('.main-nav')).toHaveCSS('position', 'static');
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '';
        });
      }
      await context.setOffline(true);
      await expect(page.getByText('Interrumpida', { exact: true })).toHaveCount(0);
      await context.setOffline(false);
      await expect(page.getByText('Interrumpida', { exact: true })).toBeVisible();
      withdrawn = true;
      await page.evaluate(() => {
        const b = new BroadcastChannel('uscan-consent');
        b.postMessage('refresh');
        b.close();
      });
      await expect(page.getByText(/Retiraste tu autorización/)).toBeVisible();
      await expect(page.getByText('Interrumpida', { exact: true })).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Conocer opciones de apoyo' })).toBeVisible();
    },
  );
}
