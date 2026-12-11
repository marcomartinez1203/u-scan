import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { StudentProfile } from '@u-scan/shared';
import { mockAuth } from './auth-fixture';

test('identificación, actualización y privacidad al perder conexión', async ({ page, context }) => {
  const session = await mockAuth(page, 'student');
  session.student = false;
  const program = {
    id: '20000000-0000-4000-8000-000000000001',
    code: 'P',
    name: 'Opción del ensayo',
  };
  const periods = [
    { id: '20000000-0000-4000-8000-000000000002', code: 'T1' },
    { id: '20000000-0000-4000-8000-000000000003', code: 'T2' },
  ] as const;
  const writes: string[] = [];
  const profile: StudentProfile = { binding: 'pending', academic: null };
  await page.route('**/student-profile/catalogs', (route) =>
    route.fulfill({ json: { data: { programs: [program], periods } } }),
  );
  await page.route('**/student-profile/me', async (route) => {
    const request = route.request();
    if (request.method() !== 'GET') {
      const { programId, entryPeriodId } = request.postDataJSON();
      expect(programId).toBe(program.id);
      const period = periods.find((p) => p.id === entryPeriodId)!;
      profile.academic = {
        programId,
        entryPeriodId,
        programName: program.name,
        periodCode: period.code,
      };
      writes.push(request.method());
      return route.fulfill({
        status: request.method() === 'POST' ? 201 : 200,
        json: { data: { saved: true } },
      });
    }
    return route.fulfill({ json: { data: profile } });
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/cuenta');
  await page.getByRole('link', { name: 'Mi perfil estudiantil' }).click();
  await page.getByRole('link', { name: 'Completar identificación' }).click();
  const save = page.getByRole('button', { name: 'Guardar datos académicos' });
  await save.click();
  expect(writes).toEqual([]);
  await expect(page.getByLabel('Programa académico')).toBeFocused();
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(audit.violations.map((v) => v.id)).toEqual([]);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const select = await page.getByLabel('Programa académico').boundingBox();
    expect(select!.x).toBeGreaterThanOrEqual(0);
    expect(select!.x + select!.width).toBeLessThanOrEqual(width);
  }
  await page.getByLabel('Programa académico').selectOption(program.id);
  await page.getByLabel('Periodo de ingreso').selectOption(periods[0].id);
  await save.click();
  await expect(page.getByRole('status')).toContainText('se guardaron');
  await page.reload();
  await expect(page.getByText('T1', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Actualizar datos académicos' }).click();
  await page.getByLabel('Periodo de ingreso').selectOption(periods[1].id);
  await save.click();
  await expect(page.getByText('T2', { exact: true })).toBeVisible();
  expect(writes).toEqual(['POST', 'PUT']);
  await context.setOffline(true);
  await expect(page.getByText('Necesitas conexión para verificar tu sesión.')).toBeVisible();
  await expect(page.getByText(program.name)).toHaveCount(0);
  await context.setOffline(false);
  await expect(page.getByText(program.name)).toBeVisible();
  await page.goto('/recorrido');
  await expect(page).toHaveURL('/cuenta');
});

test('catálogos vacíos, reintento y perfil institucional de solo lectura', async ({ page }) => {
  await mockAuth(page, 'student');
  let linked = false,
    unavailable = true;
  await page.route('**/student-profile/me', (route) =>
    route.fulfill(
      unavailable
        ? { status: 503, json: {} }
        : {
            json: {
              data: linked
                ? {
                    binding: 'linked',
                    academic: {
                      programId: 'p',
                      entryPeriodId: 't',
                      programName: 'P',
                      periodCode: 'T',
                    },
                  }
                : { binding: 'pending', academic: null },
            },
          },
    ),
  );
  await page.route('**/student-profile/catalogs', (route) =>
    route.fulfill({ json: { data: { programs: [], periods: [] } } }),
  );
  await page.goto('/identificacion');
  await expect(page.getByRole('alert')).toBeVisible();
  unavailable = false;
  await page.getByRole('button', { name: 'Reintentar' }).click();
  await expect(page.getByRole('button', { name: 'Guardar datos académicos' })).toBeDisabled();
  await expect(page.getByRole('status')).toContainText('publicar los programas y los periodos');
  linked = true;
  await page.reload();
  await expect(page.getByText('Vinculación institucional confirmada')).toBeVisible();
  await expect(page.getByRole('combobox')).toHaveCount(0);
});
