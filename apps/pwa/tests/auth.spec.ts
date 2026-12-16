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
  const badge = page.getByText('Sesión activa', { exact: true });
  await expect(badge).toHaveCount(0);
  await login(page, 'incorrecta');
  await expect(page.getByRole('alert')).toContainText('incorrectos');
  await login(page);
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Estación visual');
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mi recorrido', exact: true })).toBeVisible();
  await expect(badge).toBeVisible();
  await page.getByRole('link', { name: 'Mi cuenta' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/auth\/ingreso/);
  await expect(badge).toHaveCount(0);
  expect(state.logouts).toBe(1);
  await page.reload();
  await page.goto('/cuenta');
  await expect(page).toHaveURL(/auth\/ingreso/);
  await login(page);
  await expect(page).toHaveURL('/cuenta');
});
async function register(page: Page) {
  await page.goto('/auth/registro');
  await page.getByLabel('Correo electrónico').fill(testEmail);
  await page.getByLabel('Nueva contraseña').fill(testPassword);
  await page.getByLabel('Repetir contraseña').fill(testPassword);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
}

test('registro con sesión directa sin verificación de correo ni matrícula automática', async ({
  page,
}) => {
  const state = await mockAuth(page);
  state.student = false;
  const signup = page.waitForRequest('**/auth/v1/signup*');
  await register(page);
  await expect(page).toHaveURL('/cuenta');
  expect(new URL((await signup).url()).searchParams.has('redirect_to')).toBe(false);
  await expect(page.getByText('Sesión activa', { exact: true })).toBeVisible();
  expect(state.signups).toBe(1);
  expect(state.exchanges).toBe(0);
  await expect(page.getByText(/La Universidad debe vincular/)).toBeVisible();
  await page.goto('/recorrido');
  await expect(page).toHaveURL('/cuenta');
});

test('evita generar correos cuando el proyecto todavía exige verificación', async ({ page }) => {
  const state = await mockAuth(page);
  state.directSignup = false;
  await register(page);
  await expect(page.getByRole('alert')).toContainText('registro está deshabilitado');
  expect(state.signups).toBe(0);
  await page.goto('/auth/ingreso');
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  await expect(page.getByRole('link', { name: /reenviar/i })).toHaveCount(0);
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
test('el indicador de sesión comparte fila con la marca y accesibilidad', async ({ page }) => {
  await mockAuth(page, 'student');
  await page.goto('/');
  const badge = page.getByText('Sesión activa', { exact: true });
  await expect(badge).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 375, 390, 540, 768, 930, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const aligned = await page.locator('.header-inner').evaluate((header) => {
      const boxes = [...header.querySelectorAll('.brand, .session-badge, .access-button')].map(
        (element) => element.getBoundingClientRect(),
      );
      return boxes.every(
        (box) =>
          box.left >= 0 &&
          box.right <= innerWidth &&
          boxes.every((other) => box.top < other.bottom && box.bottom > other.top),
      );
    });
    expect(aligned, 'Cabecera a ' + width + ' px').toBe(true);
  }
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
  await expect(page.getByText('Sesión activa', { exact: true })).toHaveCount(0);
  await expect(title).toHaveCount(0);
  await context.setOffline(false);
  await expect(title).toBeVisible();
  await expect(page.getByText('Sesión activa', { exact: true })).toBeVisible();
});
test('los formularios públicos mantienen accesibilidad y se recuperan al volver la conexión', async ({
  page,
  context,
}) => {
  await mockAuth(page);
  await page.setViewportSize({ width: 320, height: 740 });
  for (const path of ['/auth/ingreso', '/auth/registro', '/auth/recuperar']) {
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
