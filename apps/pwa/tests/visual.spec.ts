import { test, expect, type Page } from '@playwright/test';
import { activities } from '../src/features/screening/visual/exercises';
import { setupStation, audit } from './station-fixture';
const setup = (page: Page, unavailable = false) =>
  setupStation(page, 'visual', activities, unavailable);
test('pérdida de confirmación, relectura y participación parcial', async ({ page }) => {
  const sent = await setup(page);
  await page.getByText('Lee el aviso', { exact: true }).click();
  await page.getByRole('button', { name: 'Omitir ejercicio' }).click();
  await expect(page.getByText(/omitidos · 1 de 3/)).toBeVisible();
  await page.route('**/api/v1/journey/sessions/*/visual', (route) => route.abort(), { times: 1 });
  await page.locator('.exercise-options button').first().click();
  await page.getByRole('button', { name: 'Confirmar respuesta' }).click();
  await expect(page.getByRole('alert')).toContainText('No se pudo confirmar');
  await page.getByRole('button', { name: 'Volver a consultar' }).click();
  await expect(page.getByText(/omitidos · 1 de 3/)).toBeVisible();
  await page.locator('.exercise-options button').first().click();
  await page.getByRole('button', { name: 'Confirmar respuesta' }).click();
  await expect(page.getByText(/omitidos · 2 de 3/)).toBeVisible();
  for (const name of [
    'Lee el aviso',
    'Distingue el mensaje',
    'Encuentra el símbolo',
    'Encuentra la diferencia',
  ]) {
    if (name !== 'Lee el aviso') await page.getByText(name, { exact: true }).click();
    await page.getByRole('button', { name: 'Omitir actividad' }).click();
    await page.getByRole('button', { name: 'Confirmar omisión' }).click();
  }
  await page.getByRole('button', { name: 'Confirmar finalización' }).click();
  await expect(page.getByText(/Participación parcial/)).toBeVisible();
  expect(sent.filter((a) => a.kind === 'answer')).toHaveLength(1);
});
test('práctica local sin enviar respuestas cuando el servidor no está disponible', async ({
  page,
}) => {
  const sent = await setup(page, true);
  await expect(page.getByRole('alert')).toContainText('no están disponibles');
  await page.getByText(/Práctica opcional/).click();
  await page.getByRole('button', { name: 'Triángulo' }).click();
  await expect(page.getByText(/figuras son distintas/)).toBeVisible();
  await page.getByRole('button', { name: 'Círculo' }).click();
  await expect(page.getByText(/¡Coinciden!/)).toBeVisible();
  expect(sent).toEqual([]);
  await audit(page);
});
test('doce ejercicios visuales, teclado, ayuda, pausas, adaptaciones y recuperación', async ({
  page,
  context,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 780 });
  const sent = await setup(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await expect(page.getByText('Encuentra el símbolo')).toBeVisible();
  await audit(page);
  for (const activity of activities) {
    await page.getByText(activity.name, { exact: true }).click();
    await expect(button('Pausar')).toBeVisible();
    if (activity.code === 'symbols') {
      await button('Necesito ayuda').click();
      await page.keyboard.press('Escape');
      await button('Pausar').click();
      await expect(page.getByText('Reanudar · 0/3')).toBeVisible();
      await page.reload();
      await page.getByText(activity.name, { exact: true }).click();
      await button('Ampliar').click();
      await button('Reforzar contraste').click();
    }
    for (let i = 0; i < 3; i++) {
      await expect(
        page.getByText('Ejercicios resueltos u omitidos · ' + i + ' de 3'),
      ).toBeVisible();
      if (i === 0) {
        await audit(page);
        await page
          .locator('.visual-card')
          .screenshot({ path: testInfo.outputPath(activity.code + '.png') });
      }
      const option = page.locator('.exercise-options button').first();
      await option.focus();
      await page.keyboard.press('Enter');
      await expect(option).toHaveAttribute('aria-pressed', 'true');
      await button('Confirmar respuesta').click();
    }
    await expect(page.getByText('Explora a tu ritmo')).toBeVisible();
    await page.setViewportSize({ width: activity.code === 'symbols' ? 768 : 1366, height: 900 });
  }
  await button('Confirmar finalización').click();
  await expect(page.getByText(/Participación completa/)).toBeVisible();
  const answers = sent.filter((a) => a.kind === 'answer');
  expect(answers).toHaveLength(12);
  expect(answers.every((a) => Number.isInteger(a.ms) && a.ms > 0)).toBe(true);
  expect(answers[0]?.adaptations).toEqual(['text_enlargement', 'contrast']);
  await context.setOffline(true);
  await expect(page.getByText(/Necesitas conexión/)).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText(/Participación completa/)).toBeVisible();
});
test('omitir todas las actividades requiere confirmación y conserva la participación diferenciada', async ({
  page,
}) => {
  await setup(page);
  for (const { name } of activities) {
    await page.getByText(name, { exact: true }).click();
    await page.getByRole('button', { name: 'Omitir actividad' }).click();
    await page.getByRole('button', { name: 'Confirmar omisión' }).click();
  }
  await page.getByRole('button', { name: 'Confirmar finalización' }).click();
  await expect(page.getByText(/Omisión íntegra/)).toBeVisible();
});
