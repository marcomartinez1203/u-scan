import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockAuth, testEmail, testPassword } from './auth-fixture';

async function login(page: Page, password = testPassword) {
  await page.getByLabel('Correo electrónico').fill(testEmail);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
}
test('acceso protegido, ingreso, restauración y salida', async ({ page }) => {
  const state = await mockAuth(page);
  await page.goto('/recorrido?estacion=visual');
  await expect(page).toHaveURL(/auth\/ingreso/);
  await login(page, 'incorrecta');
  await expect(page.getByRole('alert')).toContainText('incorrectos');
  await login(page);
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Estación visual');
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mi recorrido', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Mi cuenta' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/auth\/ingreso/);
  expect(state.logouts).toBe(1);
  await page.reload();
  await page.goto('/cuenta');
  await expect(page).toHaveURL(/auth\/ingreso/);
  await login(page);
  await expect(page).toHaveURL('/cuenta');
});
test('registro y confirmación PKCE sin matrícula automática', async ({ page }) => {
  const state = await mockAuth(page);
  state.student = false;
  await page.goto('/auth/registro');
  await page.getByLabel('Correo electrónico').fill(testEmail);
  await page.getByLabel('Nueva contraseña').fill(testPassword);
  await page.getByLabel('Repetir contraseña').fill(testPassword);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('status')).toContainText('confirma');
  await expect(page.getByRole('link', { name: 'Reenviar confirmación' })).toBeVisible();
  expect(state.challenge).toBeTruthy();
  await page.goto('/auth/confirmar?code=test-code');
  await expect(page).toHaveURL('/cuenta');
  expect(state.exchanges).toBe(1);
  await expect(page.getByText(/La Universidad debe vincular/)).toBeVisible();
  await page.goto('/recorrido');
  await expect(page).toHaveURL('/cuenta');
});
test('un enlace vencido permite reenviar la confirmación y completar PKCE sin otra cuenta', async ({
  page,
  context,
}) => {
  const state = await mockAuth(page);
  state.student = false;
  await page.goto(
    '/auth/confirmar?error=access_denied&error_code=otp_expired&error_description=privado',
  );
  await expect(page.getByRole('alert')).toContainText('venció');
  await expect(page.getByRole('alert')).not.toContainText('privado');
  await expect(page).toHaveURL('/auth/confirmar');
  await page.getByRole('link', { name: 'Reenviar confirmación' }).click();
  await expect(page).toHaveURL('/auth/reenviar');
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await page.getByLabel('Correo electrónico').fill(testEmail);
  const send = page.getByRole('button', { name: 'Enviar nuevo enlace' });
  await context.setOffline(true);
  await expect(send).toBeDisabled();
  await context.setOffline(false);
  const request = page.waitForRequest('**/auth/v1/resend*');
  await send.click();
  const sent = await request;
  expect(sent.postDataJSON()).toMatchObject({ type: 'signup', email: testEmail });
  expect(new URL(sent.url()).searchParams.get('redirect_to')).toBe(
    new URL('/auth/confirmar', page.url()).href,
  );
  await expect(page.getByRole('status')).toContainText('más reciente');
  expect(state.challenge).toBeTruthy();
  expect(state.exchanges).toBe(0);
  await page.goto('/auth/confirmar?code=test-code');
  await expect(page).toHaveURL('/cuenta');
  expect(state.exchanges).toBe(1);
});

test('distingue un enlace incompleto, un error en el fragmento y la falta de verificador local', async ({
  page,
}) => {
  const state = await mockAuth(page);
  await page.goto('/auth/confirmar');
  await expect(page.getByRole('alert')).toContainText('Falta el código');
  await page.goto('/auth/confirmar?code=ignored#error=access_denied&error_code=otp_expired');
  await expect(page.getByRole('alert')).toContainText('venció');
  await expect(page).toHaveURL('/auth/confirmar');
  await page.goto('/auth/confirmar?code=test-code');
  await expect(page.getByRole('alert')).toContainText('mismo navegador');
  await expect(page).toHaveURL('/auth/confirmar');
  expect(state.exchanges).toBe(0);
});

test('recuperación, cambio de contraseña y enlace inválido', async ({ page }) => {
  const state = await mockAuth(page);
  await page.goto('/auth/nueva-clave');
  await expect(page).toHaveURL('/auth/recuperar');
  await page.getByLabel('Correo electrónico').fill(testEmail);
  await page.getByRole('button', { name: 'Enviar instrucciones' }).click();
  await expect(page.getByRole('status')).toContainText('Si hay una cuenta');
  await page.goto('/auth/confirmar?code=test-code');
  await expect(page).toHaveURL('/auth/nueva-clave');
  await page.reload();
  await page.locator('form').getByLabel('Nueva contraseña').fill(testPassword);
  const resetAudit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(resetAudit.violations.map((violation) => violation.id)).toEqual([]);
  await page.getByLabel('Repetir contraseña').fill('otra');
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  expect(state.updates).toBe(0);
  await page.getByLabel('Repetir contraseña').fill(testPassword);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByRole('status')).toContainText('actualizó');
  expect(state.updates).toBe(1);
  await page.goto('/auth/confirmar?code=invalid');
  await expect(page.getByRole('alert')).toContainText('enlace');
});
test('renueva una sesión vencida y deniega el acceso si falla la renovación', async ({ page }) => {
  const st = await mockAuth(page, 'expired');
  await page.goto('/recorrido');
  await expect(page.getByRole('heading', { name: 'Mi recorrido' })).toBeVisible();
  expect(st.refreshes).toBeGreaterThan(0);
  st.refresh = false;
  await page.evaluate(() => {
    const key = 'sb-uscan-test-auth-token',
      value = JSON.parse(localStorage.getItem(key)!);
    value.expires_at = 1;
    localStorage.setItem(key, JSON.stringify(value));
  });
  await page.reload();
  await expect(page).toHaveURL(/auth\/ingreso/);
});
test('una cuenta de Bienestar recibe sus permisos, sin acceso al recorrido estudiantil', async ({
  page,
}) => {
  const st = await mockAuth(page);
  st.student = false;
  st.advisor = true;
  st.coordinator = true;
  await page.goto('/auth/ingreso');
  await login(page);
  await expect(page).toHaveURL('/cuenta');
  await expect(page.getByText('Funciones asignadas: Acompañamiento y Coordinación.')).toBeVisible();
  await page.goto('/recorrido');
  await expect(page).toHaveURL('/cuenta');
});
test('suspende el recorrido sin conexión y revalida el acceso al reconectar', async ({
  page,
  context,
}) => {
  await mockAuth(page, 'student');
  await page.goto('/recorrido');
  const title = page.getByRole('heading', { name: 'Mi recorrido' });
  await expect(title).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText('Necesitas conexión para verificar tu sesión.')).toBeVisible();
  await expect(title).toHaveCount(0);
  await context.setOffline(false);
  await expect(title).toBeVisible();
});
test('los formularios públicos mantienen accesibilidad y se recuperan al volver la conexión', async ({
  page,
  context,
}) => {
  await mockAuth(page);
  await page.setViewportSize({ width: 320, height: 740 });
  for (const path of ['/auth/ingreso', '/auth/registro', '/auth/reenviar', '/auth/recuperar']) {
    await page.goto(path);
    await expect(page.getByRole('button', { name: 'Accesibilidad' })).toBeVisible();
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(result.violations.map((v) => v.id)).toEqual([]);
  }
  await context.setOffline(true);
  await expect(page.getByRole('button', { name: 'Enviar instrucciones' })).toBeDisabled();
  await context.setOffline(false);
  await expect(page.getByRole('button', { name: 'Enviar instrucciones' })).toBeEnabled();
});
