import { z } from 'zod';
import { cognitiveCodes, cognitiveSize } from '@u-scan/shared';

const code = z.enum(cognitiveCodes);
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
const order = z.string().regex(/^[1-6](\.[1-6]){0,3}$/);
export const command = z
  .discriminatedUnion('kind', [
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
      kind: z.literal('exposure'),
      code: z.literal('memory'),
      attempt: key,
      ms,
    }),
    z.strictObject({
      ...fields,
      kind: z.literal('answer'),
      attempt: key,
      answer: order,
      ms,
      edits: ms,
      adaptations: z
        .array(z.enum(['contrast', 'linear', 'text_enlargement']))
        .max(3)
        .refine((a) => new Set(a).size === a.length),
    }),
  ])
  .refine((a) => {
    if (a.kind !== 'answer') return true;
    const ids = a.answer.split('.');
    const size = cognitiveSize(a.code, a.item);
    const max = a.code === 'target' ? 6 : a.code === 'instructions' ? 4 : size;
    return (
      ids.length === size && new Set(ids).size === size && ids.every((id) => Number(id) <= max)
    );
  });
export type CognitiveCommand = z.infer<typeof command>;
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
      model: order.optional(),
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
          (!r.closed || r.done === 3) &&
          (!r.model ||
            (r.code === 'memory' &&
              r.state === 'active' &&
              r.model.split('.').length === r.done + 2)),
      ),
  );
