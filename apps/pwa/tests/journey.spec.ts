import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { Journey } from '@u-scan/shared';
import { mockAuth } from './auth-fixture';
import { stations } from '../src/features/screening/stations';

test('recorrido confirmado por el servidor, pausa, segundo dispositivo y retirada', async ({
  page,
  browser,
  context,
}) => {
  const data: Journey = {
    authorized: true,
    session: null,
    completed: 0,
    total: 4,
    stations: stations.map((s, i) => ({
      id: '20000000-0000-4000-8000-00000000000' + i,
      code: s.id,
      name: s.name,
      state: 'pending',
    })),
  };
  const id = '10000000-0000-4000-8000-000000000001';
  let fail = false;
  async function connect(device: Page) {
    await mockAuth(device, 'student');
    await device.route('**/api/v1/journey**', async (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname;
      if (req.method() === 'GET') {
        if (path.endsWith('/sessions'))
          return route.fulfill({
            json: { data: { sessions: data.session ? [data.session] : [], next: null } },
          });
        return route.fulfill({ json: { data } });
      }
      if (!data.authorized) return route.fulfill({ status: 403, json: {} });
      if (fail) return route.fulfill({ status: 503, json: {} });
      if (req.method() === 'POST' && path.endsWith('/sessions')) {
        data.session = { id, state: 'open', startedAt: '2026-01-01T13:00:00Z', endedAt: null };
        return route.fulfill({ json: { data: { id } } });
      }
      if (req.method() === 'PUT') {
        const target = data.stations.find((s) => path.endsWith('/' + s.id))!;
        target.state = 'in_progress';
      }
      return route.fulfill({ status: 204 });
    });
  }
  await connect(page);
  await page.goto('/recorrido');
  await expect(page.getByText('Sin sesión activa.')).toBeVisible();
  await page.getByRole('button', { name: 'Iniciar recorrido' }).click();
  await expect(page.getByText('Sesión en curso.')).toBeVisible();
  await page.getByRole('button', { name: 'Tecnológica Pendiente' }).click();
  fail = true;
  await page.getByRole('button', { name: 'Entrar en la estación' }).click();
  await expect(page.getByRole('alert')).toContainText('No se pudo confirmar');
  await expect(page.getByText(/Tu entrada está guardada/)).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Volver a consultar' }).click();
  await page.getByRole('button', { name: 'Entrar en la estación' }).click();
  await expect(
    page.getByRole('dialog').getByRole('link', { name: 'Continuar en la estación tecnológica' }),
  ).toHaveAttribute('href', '/recorrido/tecnologica');
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Tecnológica En progreso' })).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '0');
  await page.getByRole('link', { name: 'Pausar y salir' }).click();
  await expect(page).toHaveURL('/cuenta');
  const second = await browser.newContext({ baseURL: 'http://127.0.0.1:5173' });
  try {
    const device = await second.newPage();
    await connect(device);
    await device.goto('/recorrido');
    await device.getByRole('button', { name: 'Continuar recorrido' }).click();
    await expect(device.getByRole('button', { name: 'Tecnológica En progreso' })).toBeFocused();
    await device.getByRole('button', { name: 'Consultar sesiones anteriores' }).click();
    await device.getByRole('button', { name: / · En curso/ }).click();
    await expect(device.getByRole('region', { name: 'Historial de sesiones' })).toContainText(
      'Tecnológica · En progreso',
    );
  } finally {
    await second.close();
  }
  await page.goto('/recorrido');
  await expect(page.getByRole('button', { name: 'Continuar recorrido' })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText('Necesitas conexión para verificar tu sesión.')).toBeVisible();
  data.authorized = false;
  data.session = null;
  data.stations.forEach((s) => {
    s.state = 'pending';
  });
  await context.setOffline(false);
  await expect(
    page.getByRole('link', { name: 'Revisar consentimiento de tamizaje' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar recorrido' })).toHaveCount(0);
});

for (const action of ['stop', 'finish'] as const) {
  test('avance y cierre confirmado por el servidor · ' + action, async ({ page }) => {
    await page.setViewportSize({ width: action === 'stop' ? 320 : 1024, height: 740 });
    await mockAuth(page, 'student');
    const id = '10000000-0000-4000-8000-000000000001';
    let state: 'open' | 'stopped' | 'completed' = 'open';
    let completed = 1;
    await page.route('**/api/v1/journey**', (route) => {
      const req = route.request();
      if (req.method() === 'POST') {
        expect(new URL(req.url()).pathname).toBe('/api/v1/journey/sessions/' + id + '/' + action);
        state = action === 'finish' ? 'completed' : 'stopped';
        return route.fulfill({ status: 204 });
      }
      const data: Journey = {
        session: {
          id,
          state,
          startedAt: '2026-01-01T13:00:00Z',
          endedAt: state === 'open' ? null : '2026-01-01T13:30:00Z',
        },
        authorized: true,
        total: 4,
        completed,
        stations: stations.map((s, i) => ({
          id: '20000000-0000-4000-8000-00000000000' + i,
          code: s.id,
          name: s.name,
          state: i < completed ? 'completed' : 'pending',
        })),
      };
      return route.fulfill({ json: { data } });
    });
    await page.goto('/recorrido');
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');
    await expect(page.getByRole('button', { name: 'Finalizar recorrido' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Visual Completada' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.locator('.journey-progress').evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    const audit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(audit.violations.map((v) => v.id)).toEqual([]);
    if (action === 'stop') {
      await page.getByRole('button', { name: 'Cerrar sin terminar' }).click();
      await page.keyboard.press('Escape');
      expect(state).toBe('open');
      await page.getByRole('button', { name: 'Cerrar sin terminar' }).click();
      await page.getByRole('button', { name: 'Confirmar cierre' }).click();
      await expect(page.getByText('Sesión interrumpida.')).toBeVisible();
    } else {
      completed = 4;
      await page.reload();
      await expect(page.getByRole('progressbar')).toHaveAttribute('value', '4');
      await page.route('**/api/v1/results/sessions/' + id, (route) =>
        route.fulfill({
          json: {
            data: {
              closedAt: '2026-01-01T13:30:00Z',
              publication: 'not_enabled',
              stations: stations.map((s) => ({
                station: s.id,
                completeRecord: false,
                activities: [],
              })),
            },
          },
        }),
      );
      await page.getByRole('button', { name: 'Finalizar recorrido' }).click();
      await expect(page.getByRole('heading', { name: 'Recorrido finalizado' })).toBeVisible();
      await expect(page.getByText('Cerrada', { exact: true })).toHaveCount(4);
      await page.getByRole('link', { name: 'Volver a Mi recorrido' }).click();
      await expect(page.getByText('Sesión finalizada.')).toBeVisible();
    }
    await expect(page.getByRole('button', { name: 'Iniciar otra sesión' })).toBeVisible();
  });
}
