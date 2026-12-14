import type { StationCode } from '@u-scan/shared';
import { definitions, engineVersion, snapshotSchema, type Observation } from './definitions.js';
import { observeItem, orderedSource } from './interactions.js';

function sufficiency(items: Observation[]) {
  if (items.some((i) => i.coverage === 'inconsistent')) return 'inconsistent';
  if (!items.some((i) => i.coverage === 'answered')) return 'unobserved';
  return items.every((i) => i.reason === 'observed') ? 'available' : 'partial';
}

export function calculateActivity(input: unknown) {
  const snapshot = snapshotSchema.parse(input);
  const source = orderedSource(snapshot.source);
  const def = definitions.find((d) => d.code === source.code);
  if (!def || source.spec !== def.spec || source.definition !== def.definition)
    throw new Error('Definición o estímulo sin revisión habilitada.');
  const items = [1, 2, 3].map((item) => observeItem(def, source, item));
  return {
    station: def.station,
    run: source.run,
    indicator: source.indicator,
    code: def.code,
    engineVersion,
    sha256: snapshot.sha256,
    sufficiency: sufficiency(items),
    items,
    trace: items.map((value, index) => {
      const item = index + 1;
      const responses = source.responses.filter((r) => r.item === item);
      const cut = responses[0]?.cut ?? source.events.length;
      const events = source.events.slice(0, cut);
      const local = events.filter((e) => e.item === item);
      return {
        item,
        execution: source.execution,
        spec: def.spec,
        cut,
        responses: responses.map((r) => r.id),
        attempts: local
          .filter((e) => e.kind === 'present' || e.kind === 'restart')
          .map((e) => e.id),
        viewport: events.filter((e) => e.kind === 'viewport').at(-1)?.detail ?? null,
        presentation:
          local.filter((e) => ['present', 'restart', 'presentation_mode'].includes(e.kind)).at(-1)
            ?.detail ?? null,
        help:
          value.helpCount === undefined ? 'unknown' : value.helpCount ? 'recorded' : 'not_recorded',
        discontinuity: local.some((e) => ['interrupt', 'pause', 'restart'].includes(e.kind)),
      };
    }),
  };
}
export type Calculation = ReturnType<typeof calculateActivity>;

export function consolidate(station: StationCode, calculations: Calculation[]) {
  const expected = definitions.filter((d) => d.station === station);
  if (
    calculations.length !== 4 ||
    new Set(calculations.map((c) => c.run)).size !== 1 ||
    new Set(calculations.map((c) => c.indicator)).size !== 4
  )
    throw new Error('Ejecución de estación inconsistente.');
  const activities = expected.map((def) => {
    const result = calculations.find((c) => c.station === station && c.code === def.code);
    if (!result) throw new Error('Falta una actividad de la estación.');
    return result;
  });
  const items = activities.flatMap((c) => c.items);
  const coverage = {
    answered: 0,
    skipped_item: 0,
    skipped_activity: 0,
    missing: 0,
    interrupted: 0,
    inconsistent: 0,
  };
  for (const item of items) coverage[item.coverage]++;
  return { station, activities, coverage, expected: items.length, status: 'experimental' as const };
}
