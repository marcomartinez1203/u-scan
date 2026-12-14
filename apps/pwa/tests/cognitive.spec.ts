import { test, expect, type Page } from '@playwright/test';
import { activities } from '../src/features/screening/cognitive/exercises';
import { setupStation, audit } from './station-fixture';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
async function begin(page: Page, name: string) {
  await page.getByText(name, { exact: true }).click();
  await button(page, 'Iniciar ejercicio').click();
}
test('Práctica opcional por teclado, correcciones y foco sin persistencia', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  const sent = await setupStation(page, 'cognitive', activities);
  await audit(page);
  await page.getByRole('button', { name: /Conoce la dinámica/ }).press('Enter');
  const press = (label: string) => button(page, label).press('Enter');
  await press('Botella');
  await press('Libreta');
  await press('Comprobar práctica');
  await expect(page.getByText(/El orden es distinto/)).toBeVisible();
  await press('Subir Libreta');
  await press('Comprobar práctica');
  await expect(page.getByText(/¡Coinciden!/)).toBeVisible();
  await audit(page);
  await press('Bajar Libreta');
  await press('Quitar Botella');
  await expect(button(page, 'Botella')).toBeFocused();
  await expect(button(page, 'Comprobar práctica')).toBeDisabled();
  await press('Volver a las actividades');
  expect(sent).toEqual([]);
});
test('Memoria separa exposición y reconstrucción, excluye la ayuda y registra el reinicio', async ({
  page,
}) => {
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
  const sent = await setupStation(page, 'cognitive', activities);
  await begin(page, 'Recuerda la secuencia');
  await expect(page.locator('.memory-order li')).toHaveText(['1Libro', '2Llave']);
  await audit(page);
  await tick(500);
  await button(page, 'Ocultar y responder').click();
  await expect(page.locator('.memory-order')).toHaveCount(0);
  await tick(300);
  await button(page, 'Reiniciar y volver a ver la secuencia').click();
  await expect(page.locator('.memory-order')).toBeVisible();
  await tick(1000);
  await button(page, 'Ocultar y responder').click();
  await expect(page.getByText('Reproduce el orden de los materiales.')).toBeFocused();
  await tick(100);
  await button(page, 'Necesito ayuda').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await tick(4000);
  await button(page, 'Volver al ejercicio').click();
  await button(page, 'Ampliar').click();
  await button(page, 'Reforzar contraste').click();
  await button(page, 'Reforzar contraste').click();
  await button(page, 'Llave').click();
  await button(page, 'Libro').click();
  await audit(page);
  await tick(150);
  await button(page, 'Confirmar respuesta').click();
  await expect(page.getByText('Respuesta guardada.')).toBeVisible();
  const presentations = sent.filter((a) => a.kind === 'present');
  expect(presentations).toHaveLength(2);
  expect(presentations[0]).toMatchObject({ attempt: null });
  expect(presentations[1]).toMatchObject({ attempt: expect.any(String) });
  expect(sent.filter((a) => a.kind === 'exposure').map((a) => a.ms)).toEqual([500, 1000]);
  expect(sent.filter((a) => a.kind === 'mode')).toHaveLength(3);
  expect(sent.at(-1)).toMatchObject({
    kind: 'answer',
    answer: '1.2',
    ms: 250,
    edits: 2,
    adaptations: expect.arrayContaining(['text_enlargement']),
  });
  await expect(page.getByText(/correcta|coinciden|orden es distinto/i)).toHaveCount(0);
});
test('Salir, pausar y recargar no recuperan la secuencia sin otro intento', async ({ page }) => {
  const sent = await setupStation(page, 'cognitive', activities);
  await begin(page, 'Recuerda la secuencia');
  await expect(page.locator('.memory-order')).toBeVisible();
  const visibility = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await visibility(true);
  await expect(page.getByText('Retomar · 0/3')).toBeVisible();
  await visibility(false);
  const resume = async () => {
    await page.getByText('Recuerda la secuencia', { exact: true }).click();
    await expect(page.locator('.memory-order')).toHaveCount(0);
    await button(page, 'Reiniciar ejercicio').click();
    await button(page, 'Ocultar y responder').click();
    await expect(button(page, 'Llave')).toBeVisible();
  };
  await resume();
  await button(page, 'Pausar').click();
  await expect(page.getByText('Reanudar · 0/3')).toBeVisible();
  await resume();
  await page.reload();
  await resume();
  expect(sent.filter((a) => a.kind === 'present')).toHaveLength(4);
  expect(sent.some((a) => a.kind === 'answer')).toBe(false);
});
test('Instrucciones visibles, directorio versionado y omisión parcial', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 980 });
  const sent = await setupStation(page, 'cognitive', activities);
  await begin(page, 'Sigue las instrucciones');
  await button(page, 'Agenda').click();
  await expect(page.getByText('Añade la guía.')).toBeVisible();
  await button(page, 'Confirmar respuesta').click();
  const skip = async () => {
    await button(page, 'Omitir actividad').click();
    await button(page, 'Confirmar omisión').click();
    await expect(page.getByText('Explora a tu ritmo')).toBeVisible();
  };
  await skip();
  await page.getByText('Encuentra el objetivo', { exact: true }).click();
  for (const position of [2, 5, 4]) {
    await button(page, 'Iniciar ejercicio').click();
    await expect(page.locator('.directory button').nth(position - 1)).toHaveText('B27');
    if (position === 2) await audit(page);
    await button(page, 'Omitir ejercicio').click();
  }
  await page.setViewportSize({ width: 1280, height: 800 });
  await begin(page, 'Organiza los pasos');
  await button(page, 'Adjuntar el documento').click();
  await audit(page);
  await skip();
  await page.getByText('Recuerda la secuencia', { exact: true }).click();
  await skip();
  await button(page, 'Confirmar finalización').click();
  await expect(page.getByText(/Participación parcial/)).toBeVisible();
  expect(sent.filter((a) => a.kind === 'answer')).toHaveLength(1);
});
test('Sin plan confirmado se permite practicar y no se envían respuestas', async ({ page }) => {
  const sent = await setupStation(page, 'cognitive', activities, true);
  await expect(page.getByText(/Las actividades no están disponibles/)).toBeVisible();
  await page.getByRole('button', { name: /Conoce la dinámica/ }).click();
  await expect(button(page, 'Botella')).toBeVisible();
  expect(sent).toEqual([]);
});

test('Al desconectar se retira el modelo y se recupera el intento sin omitir ni responder', async ({
  page,
  context,
}) => {
  const sent = await setupStation(page, 'cognitive', activities);
  await begin(page, 'Recuerda la secuencia');
  await expect(page.locator('.memory-order')).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText('Necesitas conexión para verificar tu sesión.')).toBeVisible();
  await expect(page.locator('.memory-order')).toHaveCount(0);
  await context.setOffline(false);
  await page.getByText('Recuerda la secuencia', { exact: true }).click();
  await expect(button(page, 'Reiniciar ejercicio')).toBeVisible();
  await expect(page.locator('.memory-order')).toHaveCount(0);
  expect(sent.map((a) => a.kind)).toEqual(['start', 'present']);
});

test('Una respuesta cuya confirmación se pierde se reconcilia antes de continuar', async ({
  page,
}) => {
  const sent = await setupStation(page, 'cognitive', activities);
  await begin(page, 'Sigue las instrucciones');
  await button(page, 'Guía').click();
  await page.route('**/api/v1/journey/sessions/*/cognitive', (route) => route.abort('failed'), {
    times: 1,
  });
  await button(page, 'Confirmar respuesta').click();
  await expect(page.getByText(/No se pudo confirmar el avance/)).toBeVisible();
  await expect(button(page, 'Confirmar respuesta')).toHaveCount(0);
  await button(page, 'Volver a consultar').click();
  await expect(button(page, 'Reiniciar ejercicio')).toBeVisible();
  expect(sent.map((a) => a.kind)).toEqual(['start', 'present']);
});
