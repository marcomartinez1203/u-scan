import { test, expect } from '@playwright/test';
import { technologyCodes, technologyTasks } from '@u-scan/shared';
import { audit, setupStation } from './station-fixture';
const activities = technologyCodes.map((code) => ({ code, ...technologyTasks[code] }));
test('Campus de práctica accesible a 320 px, rutas alternativas y campos privados', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  const sent = await setupStation(page, 'technological', activities);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.getByRole('button', { name: /Conoce la dinámica/ }).press('Enter');
  await button('Club de lectura').press('Enter');
  await page.getByLabel('Cuentos').check();
  await button('Comprobar práctica').press('Enter');
  await expect(page.getByText('Coincide con el encargo.')).toBeVisible();
  expect(sent).toEqual([]);
  await button('Volver a las actividades').click();
  await page.getByText('Completa tu solicitud', { exact: true }).click();
  await button('Iniciar ejercicio').click();
  await page.getByRole('textbox').fill('PRIVADO');
  await button('Revisar solicitud').click();
  await expect(page.getByText('Usa cuatro letras.', { exact: true })).toBeVisible();
  await audit(page);
  await page.getByRole('textbox').fill('OTRO');
  await button('Revisar solicitud').click();
  await button('Confirmar respuesta').click();
  await expect(page.getByText('Respuesta guardada.')).toBeVisible();
  expect(JSON.stringify(sent)).not.toContain('PRIVADO');
  expect(JSON.stringify(sent)).not.toContain('OTRO');
  await button('Omitir actividad').click();
  await button('Confirmar omisión').click();
  await page.getByText('Encuentra tu destino', { exact: true }).click();
  await button('Iniciar ejercicio').click();
  await button('Todas las páginas').press('Enter');
  await button('Calendario').press('Enter');
  await button('Volver').press('Enter');
  await expect(button('Calendario')).toBeFocused();
  await button('Horario').press('Enter');
  await button('Elegir esta página').press('Enter');
  await audit(page);
  await button('Confirmar respuesta').click();
  expect(sent.filter((a) => a.kind === 'answer')).toHaveLength(2);
});
test('La pérdida de red conserva el ejercicio pendiente y las preferencias del campus son locales', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 768, height: 900 });
  const sent = await setupStation(page, 'technological', activities);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await page.getByText('Configura tu entorno', { exact: true }).click();
  await button('Iniciar ejercicio').click();
  await button('Mi espacio').click();
  await button('Preferencias').click();
  await button('Agenda').click();
  await audit(page);
  await context.setOffline(true);
  await expect(page.getByText('Necesitas conexión para verificar tu sesión.')).toBeVisible();
  await context.setOffline(false);
  await page.getByText('Configura tu entorno', { exact: true }).click();
  await button('Reiniciar ejercicio').click();
  await expect(button('Mi espacio')).toBeVisible();
  await button('Omitir ejercicio').click();
  await button('Iniciar ejercicio').click();
  await button('Día').click();
  await expect(page.getByText('Vista actual · Día')).toBeVisible();
  await button('Guardar vista simulada').click();
  await button('Confirmar respuesta').click();
  expect(sent.filter((a) => a.kind === 'answer')).toHaveLength(1);
});
