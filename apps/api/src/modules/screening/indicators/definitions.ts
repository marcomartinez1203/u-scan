import { createHash } from 'node:crypto';
import { z } from 'zod';
import bank from './keys.v1.json' with { type: 'json' };
import { stationCodes } from '../journey.schema.js';

export const engineVersion = '0.1.0';
export const manifestHash = createHash('sha256').update(JSON.stringify(bank)).digest('hex');
if (
  manifestHash !== 'ab481e8ab08a4000d41fc1a0969ea098f18c63f5460c994f5ab69c970e9cc954' ||
  bank.comparisonAuthorized ||
  bank.status !== 'experimental'
) {
  throw new Error('Revisión metodológica no habilitada.');
}

// Solo se exporta la identificación del banco. Las claves siguen pendientes de aprobación.
export const definitions = bank.definitions.map(({ code, specRef }) => {
  const [station, , activity] = specRef.split('/');
  return {
    code,
    spec: specRef,
    station: z.enum(stationCodes).parse(station),
    activity: z.string().min(1).parse(activity),
    definition: ['descriptive', bank.methodology, specRef, manifestHash].join('/'),
  };
});
export type Definition = (typeof definitions)[number];
export const validationRequest = z.strictObject({
  sessionId: z.uuid(),
  station: z.enum(stationCodes),
  reason: z.enum(['validation', 'reprocessing']),
  methodology: z.literal('0.1'),
});
export const indicatorIds = z
  .record(z.string(), z.uuid())
  .refine(
    (ids) =>
      Object.keys(ids).length === definitions.length &&
      new Set(Object.values(ids)).size === definitions.length &&
      definitions.every((d) => ids[d.code]),
  );
const item = z.int().min(1).max(3);
const event = z.strictObject({
  id: z.uuid(),
  n: z.int().positive(),
  item: item.nullable(),
  detail: z.string().nullable(),
  kind: z.enum([
    'start',
    'viewport',
    'pause',
    'resume',
    'interrupt',
    'skip',
    'complete',
    'skip_item',
    'help',
    'adaptation_on',
    'adaptation_off',
    'listen',
    'replay',
    'receipt',
    'present',
    'restart',
    'presentation_mode',
    'exposure',
    'edits',
    'comparison',
    'tech_step',
    'tech_time',
  ]),
});
const response = z.strictObject({
  id: z.uuid(),
  item,
  sequence: z.int().positive(),
  cut: z.int().positive(),
  answer: z.string().nullable(),
  ms: z.number().nullable(),
});
export const snapshotSchema = z.strictObject({
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  source: z.strictObject({
    run: z.uuid(),
    indicator: z.uuid(),
    activity: z.uuid(),
    execution: z.uuid().nullable(),
    code: z.string(),
    definition: z.string(),
    spec: z.string(),
    state: z
      .enum(['pending', 'active', 'paused', 'interrupted', 'skipped', 'completed'])
      .nullable(),
    responses: z.array(response),
    events: z.array(event),
  }),
});
export type Event = z.infer<typeof event>;
export type Response = z.infer<typeof response>;
export type Source = z.infer<typeof snapshotSchema>['source'];
export type Coverage =
  'answered' | 'skipped_item' | 'skipped_activity' | 'interrupted' | 'missing' | 'inconsistent';
export type Observation = {
  coverage: Coverage;
  reason: 'observed' | 'omitted' | 'incomplete' | 'conflict' | 'missing_time' | 'missing_context';
  comparison: 'unavailable';
  activeMs?: number;
  helpCount?: number;
  interruptions?: number;
  adaptations?: string[];
  restarts?: number;
  replays?: number;
  exposureMs?: number;
  edits?: number;
  steps?: number;
};
