import { expect, test } from '@playwright/test';
import { technologyCodes } from '@u-scan/shared';
import { activities } from '../src/features/screening/cognitive/exercises';
import { setupStation } from './station-fixture';

test('Un aviso de otro intento no se aplica al plan actual y se elimina al salir', async ({
  page,
}) => {
  const sent = await setupStation(page, 'cognitive', activities);
  await page.getByText('Recuerda la secuencia', { exact: true }).waitFor();
  await page.evaluate(() => {
    sessionStorage.setItem(
      'uscan:pending-interruption',
      [crypto.randomUUID(), crypto.randomUUID(), 'wide.grid.base.standard'].join('|'),
    );
  });
  await page.reload();
  await page.getByText('Recuerda la secuencia', { exact: true }).waitFor();
  expect(sent).toEqual([]);
  await page.goto('/cuenta');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL('/auth/ingreso');
  expect(
    await page.evaluate(() => sessionStorage.getItem('uscan:pending-interruption')),
  ).toBeNull();
});

for (const station of ['cognitive', 'technological'] as const) {
  test(
    station + ' · reintenta una salida perdida una sola vez con la misma clave',
    async ({ page }) => {
      const memory = station === 'cognitive';
      const sent = await setupStation(
        page,
        station,
        memory ? activities : technologyCodes.map((code) => ({ code })),
      );
      const title = memory ? 'Recuerda la secuencia' : 'Configura tu entorno';
      await page.getByText(title, { exact: true }).click();
      await page.getByRole('button', { name: 'Iniciar ejercicio' }).click();
      await (
        memory ? page.locator('.memory-order') : page.getByRole('button', { name: 'Mi espacio' })
      ).waitFor();

      const path = '**/api/v1/journey/sessions/*/' + station;
      let dropped: unknown;
      await page.route(
        path,
        async (route) => {
          dropped = route.request().postDataJSON();
          await route.abort();
        },
        { times: 1 },
      );
      const calls = await page.evaluate(() => {
        const original = window.fetch;
        const keepalive: boolean[] = [];
        window.fetch = (url, options) => {
          keepalive.push(!!options?.keepalive);
          return original(url, options);
        };
        Object.defineProperty(document, 'hidden', { value: true, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('pagehide'));
        window.fetch = original;
        return keepalive;
      });
      expect(calls).toEqual([true]);
      await expect(page.getByText(/No se pudo confirmar el avance/)).toBeVisible();
      await page.reload();
      await expect(page.getByText('Retomar · 0/3')).toBeVisible();
      expect(sent.filter((a) => a.kind === 'interrupt')).toEqual([dropped]);
      await page.reload();
      await page.getByText(title, { exact: true }).click();
      await expect(page.getByRole('button', { name: 'Reiniciar ejercicio' })).toBeVisible();
      await expect(page.locator('.memory-order')).toHaveCount(0);
      expect(sent.map((a) => a.kind)).toEqual(['start', 'present', 'interrupt', 'resume']);
      expect(
        await page.evaluate(() => sessionStorage.getItem('uscan:pending-interruption')),
      ).toBeNull();
    },
  );
}
