import { z } from 'zod';
import { technologyCodes } from '@u-scan/shared';

const code = z.enum(technologyCodes);
const key = z.uuid();
const item = z.int().min(1).max(3);
const ms = z.int().min(0).max(2147483647);
const fields = {
  key,
  code,
  item,
  attempt: z.uuid().nullable(),
  layout: z
    .string()
    .regex(/^(compact|medium|wide)\.(grid|linear)\.(base|large)\.(standard|contrast)$/),
};
const token = z.string().regex(/^[a-z_]{1,60}$/);
export const command = z.discriminatedUnion('kind', [
  z.strictObject({ key, kind: z.literal('finish') }),
  z.strictObject({
    key,
    code,
    kind: z.enum(['start', 'resume']),
    viewport: z.enum(['compact', 'medium', 'wide']),
  }),
  z.strictObject({
    ...fields,
    kind: z.enum(['present', 'help', 'interrupt', 'pause', 'skip', 'skip_item']),
  }),
  z.strictObject({ ...fields, kind: z.literal('mode'), attempt: key }),
  z.strictObject({
    ...fields,
    kind: z.literal('step'),
    attempt: key,
    cursor: ms,
    move: token,
    ms,
  }),
  z.strictObject({
    ...fields,
    kind: z.literal('answer'),
    attempt: key,
    answer: token,
    ms,
    cursor: ms,
    adaptations: z
      .array(z.enum(['contrast', 'linear', 'text_enlargement']))
      .max(3)
      .refine((a) => new Set(a).size === a.length),
  }),
]);
export type TechnologicalCommand = z.infer<typeof command>;
export const plan = z
  .array(
    z.strictObject({
      code,
      state: z.enum(['pending', 'active', 'paused', 'interrupted', 'completed', 'skipped']),
      total: z.literal(3),
      done: z.int().min(0).max(3),
      answered: z.int().min(0).max(3),
      closed: z.boolean(),
      attempt: key.nullable(),
      cursor: ms,
    }),
  )
  .length(4)
  .refine(
    (rows) =>
      new Set(rows.map((r) => r.code)).size === 4 &&
      rows.every(
        (r) =>
          r.closed === rows[0]?.closed &&
          r.answered <= r.done &&
          (r.done === 3) === (r.state === 'completed' || r.state === 'skipped') &&
          (!r.closed || r.done === 3),
      ),
  );
