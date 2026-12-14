import { test, expect, type Page } from '@playwright/test';
import { activities } from '../src/features/screening/auditory/exercises';
import { setupStation, audit } from './station-fixture';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function soundCheck(page: Page) {
  await button(page, 'Reproducir audio').press('Enter');
  await button(page, 'Lo escucho cómodamente').click();
}
test('audio real, teclado, repetición y tiempo activo desde el final', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    let t = 0;
    Object.defineProperty(performance, 'now', { value: () => t });
    globalThis.addEventListener('tick', (e) => {
      t += (e as CustomEvent<number>).detail;
    });
  });
  const tick = (n: number) =>
    page.evaluate(
      (amount) => globalThis.dispatchEvent(new CustomEvent('tick', { detail: amount })),
      n,
    );
  const sent = await setupStation(page, 'auditory', activities);
  await expect(button(page, 'Lo escucho cómodamente')).toBeDisabled();
  await audit(page);
  const smallControls = await page
    .locator('.visual-shell :is(input,button,a)')
    .evaluateAll((nodes) =>
      nodes
        .filter(
          (n) => n.getBoundingClientRect().width < 44 || n.getBoundingClientRect().height < 44,
        )
        .map((n) => n.textContent),
    );
  expect(smallControls).toEqual([]);
  const slider = page.getByRole('slider');
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveValue('35');
  await expect(slider).toHaveCSS('outline-width', '3px');
  await expect(page.locator('audio')).toHaveJSProperty('currentTime', 0);
  await soundCheck(page);
  await page.getByText('Escucha el mensaje', { exact: true }).click();
  await tick(5000);
  await expect(button(page, 'Confirmar respuesta')).toBeDisabled();
  const play = button(page, 'Reproducir audio');
  await play.focus();
  await page.keyboard.press('Enter');
  await button(page, 'Pausar audio').click();
  await expect(page.locator('audio')).toHaveJSProperty('paused', true);
  await button(page, 'Reanudar audio').click();
  const choice = page.locator('.audio-choice').first();
  await expect(choice).toBeEnabled();
  await tick(135);
  await button(page, 'Repetir audio').click();
  await expect(choice).toBeDisabled();
  await tick(4400);
  await expect(choice).toBeEnabled();
  await button(page, 'Necesito ayuda').click();
  await expect(button(page, 'Volver al ejercicio')).toBeVisible();
  await tick(2500);
  await button(page, 'Volver al ejercicio').click();
  await button(page, 'Ampliar').click();
  await audit(page);
  await tick(215);
  await choice.click();
  await button(page, 'Confirmar respuesta').click();
  await expect(page.getByText(/omitidos · 1 de 3/)).toBeVisible();
  expect(sent.map((a) => a.kind)).toEqual(['start', 'listen', 'listen', 'help', 'answer']);
  expect(sent.at(-1)).toMatchObject({
    ms: 350,
    adaptations: ['text_enlargement', 'linear'],
    answer: 'option_1',
  });
});
test('fallo de reproducción y omisión íntegra sin sonido', async ({ page }) => {
  const sent = await setupStation(page, 'auditory', activities);
  // WebKit puede obtener medios fuera del interceptor de solicitudes.
  await page.locator('audio').evaluate((el) => {
    if (!(el instanceof HTMLAudioElement)) throw new Error('Falta el elemento de audio');
    el.src = 'data:audio/wav;base64,QUJD';
    el.load();
  });
  await page.getByRole('button', { name: /^(Reproducir|Reintentar) audio$/ }).click();
  await expect(page.getByRole('alert')).toContainText('No se pudo reproducir');
  for (const { name } of activities) {
    await page.getByText(name, { exact: true }).click();
    await button(page, 'Omitir actividad').click();
    await button(page, 'Confirmar omisión').click();
  }
  await button(page, 'Confirmar finalización').click();
  await expect(page.getByText(/Omisión íntegra/)).toBeVisible();
  expect(sent.filter((a) => a.kind === 'listen' || a.kind === 'answer')).toHaveLength(0);
});
test('práctica privada cuando falta la RPC, sin escrituras', async ({ page }) => {
  const sent = await setupStation(page, 'auditory', activities, true);
  await page.getByText(/Práctica opcional/).click();
  await button(page, 'Reproducir audio').click();
  await button(page, 'Dos tonos').click();
  await expect(page.getByText(/¡Así es!/)).toBeVisible();
  await button(page, 'Practicar sin sonido').click();
  await expect(page.locator('audio')).toHaveCount(0);
  await button(page, 'Dos objetos').click();
  await expect(page.getByText(/¡Así es!/)).toBeVisible();
  expect(sent).toEqual([]);
});
