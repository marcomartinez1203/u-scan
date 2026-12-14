import { expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mockAuth } from './auth-fixture';
import { stations } from '../src/features/screening/stations';

import type { ActivityProgress, ActivityAction } from '@u-scan/shared';

export async function setupStation(
  page: Page,
  station: 'visual' | 'auditory' | 'cognitive' | 'technological',
  activities: readonly { code: string }[],
  unavailable = false,
) {
  await mockAuth(page, 'student');
  const id = '10000000-0000-4000-8000-000000000001';
  const rows: ActivityProgress[] = activities.map(({ code }) => ({
    code,
    state: 'pending',
    done: 0,
    answered: 0,
    total: 3,
    closed: false,
    ...(station === 'technological' ? { cursor: 0, attempt: null } : {}),
    ...(station === 'cognitive' ? { attempt: null } : {}),
  }));
  const sent: ActivityAction[] = [];
  await page.route('**/api/v1/journey', (route) =>
    route.fulfill({
      json: {
        data: {
          authorized: true,
          total: 4,
          completed: rows[0]?.closed ? 1 : 0,
          session: { id, state: 'open', startedAt: '2026-01-01T11:00:00Z', endedAt: null },
          stations: stations.map((s, i) => ({
            id: String(i),
            code: s.id,
            name: s.name,
            state: s.id === station ? (rows[0]?.closed ? 'completed' : 'in_progress') : 'pending',
          })),
        },
      },
    }),
  );
  await page.route('**/api/v1/journey/sessions/*/' + station, (route) => {
    if (unavailable) return route.fulfill({ status: 503, json: {} });
    if (route.request().method() === 'POST') {
      const a = route.request().postDataJSON() as ActivityAction;
      sent.push(a);
      if (a.kind === 'finish')
        rows.forEach((r) => {
          r.closed = true;
        });
      else {
        const row = rows.find((r) => r.code === a.code)!;
        if (a.kind === 'start' || a.kind === 'resume') row.state = 'active';
        if (station === 'technological' && (a.kind === 'present' || a.kind === 'step'))
          row.cursor = (row.cursor ?? 0) + 1;
        if (a.kind === 'present') {
          row.attempt = (a as typeof a & { key: string }).key;
          if (a.code === 'memory')
            return route.fulfill({
              json: {
                data: rows.map((r) =>
                  r === row ? { ...row, model: ['2.1', '3.1.2', '2.4.1.3'][row.done] } : r,
                ),
              },
            });
        }
        if (a.kind === 'pause') row.state = 'paused';
        if (a.kind === 'interrupt') row.state = 'interrupted';
        if (a.kind === 'skip') {
          row.state = 'skipped';
          row.done = 3;
        }
        if (a.kind === 'answer' || a.kind === 'skip_item') {
          if (station === 'cognitive' || station === 'technological') row.attempt = null;
          row.done++;
          if (a.kind === 'answer') row.answered++;
          if (row.done === 3) row.state = 'completed';
        }
      }
    }
    return route.fulfill({ json: { data: rows } });
  });
  await page.goto(
    station === 'visual'
      ? '/recorrido/visual'
      : station === 'cognitive'
        ? '/recorrido/cognitiva'
        : station === 'technological'
          ? '/recorrido/tecnologica'
          : '/recorrido/auditiva',
  );
  return sent;
}
export async function audit(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.locator('.visual-shell').evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
}
