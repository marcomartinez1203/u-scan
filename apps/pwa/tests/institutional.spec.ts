import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockAuth } from './auth-fixture';

const id = '40000000-0000-4000-8000-000000000041';
const type = '40000000-0000-4000-8000-000000000042';
const openedAt = '2026-01-01T13:30:00Z';
async function setup(page: Page, coordinator: boolean) {
  const auth = await mockAuth(page, 'student');
  auth.student = false;
  auth.advisor = !coordinator;
  auth.coordinator = coordinator;
  const state = { available: true, actions: [] as string[], filtered: false, closed: false };
  const item = {
    id,
    type: 'Apoyo de prueba',
    revision: 3,
    state: coordinator ? 'pending' : 'in_support',
    openedAt,
    assigned: !coordinator,
    label: null,
  };
  await page.route('**/api/v1/institutional/**', (route) => {
    const req = route.request(),
      path = req.url().split('/').pop();
    const reply = (data: unknown) => route.fulfill({ json: { data } });
    const body = req.postDataJSON();
    if (!state.available || body.role !== (coordinator ? 'coordinator' : 'advisor'))
      return route.fulfill({ status: 403, json: {} });
    if (path === 'summary')
      return reply({ pending: 1, in_review: 0, in_support: 0, unassigned: 1 });
    if (path === 'search') {
      state.filtered = body.state === 'pending' && body.type === type && body.unassigned;
      return reply({
        items: state.closed ? [] : [item],
        next: null,
        types: [{ id: type, name: item.type }],
      });
    }
    if (body.id !== id) return route.fulfill({ status: 404, json: {} });
    if (path === 'detail' || path === 'context')
      return reply({
        ...item,
        codes: coordinator ? [] : ['information_v1'],
        events: [{ action: 'create', role: 'student', at: openedAt, code: null }],
      });
    if (path === 'advisors') return reply(['Profesional A']);
    if (!req.headers()['idempotency-key'] || body.revision !== item.revision)
      return route.fulfill({ status: 409, json: {} });
    state.actions.push(path ?? '');
    if (path === 'finish') state.closed = true;
    item.revision++;
    return reply({ id, replayed: false });
  });
  return state;
}
async function audit(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: test.info().outputPath(name + '.png') });
  expect(
    await page.locator('.inst-shell').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  ).toBeTruthy();
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
}
test('Sin rol institucional la ruta directa vuelve a la cuenta', async ({ page }) => {
  await mockAuth(page, 'student');
  await page.goto('/institucional/estudiantes');
  await expect(page).toHaveURL(/\/cuenta$/);
  await expect(page.getByText('Panel de Bienestar')).toHaveCount(0);
});
for (const width of [320, 768, 1280]) {
  test('Coordinación, filtros y asignación a ' + width + ' px', async ({ page }) => {
    test.setTimeout(55000);
    page.setDefaultTimeout(8000);
    await page.setViewportSize({ width, height: 840 });
    const state = await setup(page, true);
    await page.goto('/institucional');
    await expect(page.getByText('Sin asignar', { exact: true })).toBeVisible();
    await audit(page, 'resumen');
    await page.getByText('Ver tabla de datos').click();
    await expect(page.getByRole('row', { name: 'Pendiente 1' })).toBeVisible();
    await page.getByRole('link', { name: 'Abrir bandeja' }).click();
    if (width < 928) await page.getByText('Filtros de búsqueda').click();
    await page.getByRole('combobox', { name: 'Estado' }).selectOption('pending');
    await page.getByRole('combobox', { name: 'Tipo de apoyo' }).selectOption(type);
    await page.getByLabel('Solo sin asignar').check();
    await page.getByRole('button', { name: 'Filtrar' }).click();
    await expect.poll(() => state.filtered).toBeTruthy();
    const open = page.getByRole('button', { name: /Abrir solicitud/ });
    await expect(open).toBeVisible();
    await audit(page, 'bandeja');
    await open.press('Enter');
    await page.getByLabel('Profesional responsable').selectOption({ label: 'Profesional A' });
    await audit(page, 'asignar');
    const assign = page.getByRole('button', { name: 'Asignar solicitud' });
    await assign.click();
    await page.keyboard.press('Escape');
    await expect(assign).toBeFocused();
    expect(state.actions).toEqual([]);
    await assign.click();
    await page.getByRole('button', { name: 'Confirmar' }).click();
    await expect(page.getByText('Asignación.')).toBeVisible();
    expect(state.actions).toEqual(['assign']);
    expect(page.url()).not.toContain(id);
  });
}
test('Doble rol, cambio de ámbito, retorno y texto al 200 %', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 840 });
  const auth = await mockAuth(page, 'student');
  auth.coordinator = true;
  auth.advisor = true;
  await page.route('**/api/v1/institutional/**', (route) => {
    const req = route.request();
    const view = req.url().endsWith('/summary');
    if (req.postDataJSON().role !== (view ? 'coordinator' : 'advisor'))
      return route.fulfill({ status: 403, json: {} });
    return route.fulfill({
      json: {
        data: view
          ? { pending: 0, in_review: 0, in_support: 0, unassigned: 0 }
          : { items: [], next: null, types: [] },
      },
    });
  });
  await page.goto('/institucional');
  await expect(page.getByText(/Sin solicitudes abiertas/)).toBeVisible();
  await page.getByRole('button', { name: 'Cambiar a profesional' }).click();
  await expect(page.getByText(/Sin solicitudes para esta consulta/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Reportes' })).toHaveCount(0);
  await page.goBack();
  await expect(page.getByText(/Sin solicitudes abiertas/)).toBeVisible();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await audit(page, 'texto-ampliado');
});
test('Profesional, ficha vinculada, actuación y cierre', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const state = await setup(page, false);
  await page.goto('/institucional/estudiantes');
  const open = page.getByRole('button', { name: /Abrir solicitud/ });
  await open.click();
  await expect(page.getByText('Perfil vinculado')).toBeVisible();
  let allowed = true;
  await page.route('**/api/v1/results/sharing', (route) => {
    expect(route.request().postDataJSON().action).toBe('read');
    return route.fulfill({
      json: {
        data: allowed
          ? [
              {
                closedAt: '2026-03-02T12:00:00Z',
                counts: { visual: 4, auditory: 6, cognitive: 0, technological: 5 },
              },
            ]
          : [],
      },
    });
  });
  await page.getByRole('button', { name: 'Consultar resúmenes' }).click();
  await expect(page.getByText('Visual · 4')).toBeVisible();
  await audit(page, 'resumen-compartido');
  allowed = false;
  await page.getByRole('button', { name: 'Actualizar resúmenes' }).click();
  await expect(page.getByText('Sin resúmenes disponibles.')).toBeVisible();
  await expect(page.getByText('Visual · 4')).toHaveCount(0);
  await page.getByLabel('Actuación realizada').selectOption('information_v1');
  await audit(page, 'seguimiento');
  await page.getByRole('button', { name: 'Registrar actuación' }).click();
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await open.click();
  await page.getByRole('button', { name: 'Finalizar acompañamiento' }).click();
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.getByText('Sin solicitudes para esta consulta.')).toBeVisible();
  expect(state.actions).toEqual(['follow-up', 'finish']);
});
test('Se oculta la ficha al perder permisos o conexión', async ({ page, context }) => {
  const state = await setup(page, false);
  await page.goto('/institucional');
  await page.getByRole('button', { name: /Abrir solicitud/ }).click();
  await expect(page.getByText('Historial de la solicitud')).toBeVisible();
  state.available = false;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByText(/Acceso restringido/)).toBeVisible();
  await expect(page.getByText('Apoyo de prueba')).toHaveCount(0);
  state.available = true;
  await page.getByRole('button', { name: 'Volver a consultar' }).click();
  await expect(page.getByText('Historial de la solicitud')).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByText('Apoyo de prueba')).toHaveCount(0);
  expect(state.actions).toEqual([]);
});
