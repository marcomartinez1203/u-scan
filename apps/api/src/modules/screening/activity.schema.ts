import { z } from 'zod';

const key = z.uuid(),
  item = z.int().min(1).max(3);
const adaptation = z.enum(['text_enlargement', 'contrast', 'linear']);
export function activitySchemas<T extends string>(code: z.ZodType<T>, auditory: boolean) {
  const command = z
    .discriminatedUnion('kind', [
      z.strictObject({ key, kind: z.literal('finish') }),
      z.strictObject({
        key,
        kind: z.enum(['start', 'resume']),
        code,
        viewport: z.enum(['compact', 'medium', 'wide']),
      }),
      z.strictObject({
        key,
        kind: z.enum(['interrupt', 'pause', 'help', 'skip', 'skip_item', 'listen']),
        code,
        item,
      }),
      z.strictObject({
        key,
        kind: z.literal('answer'),
        code,
        item,
        answer: z.enum(['option_1', 'option_2', 'option_3', 'option_4']),
        ms: z.int().min(0).max(2147483647),
        adaptations: z
          .array(adaptation)
          .max(3)
          .refine((list) => new Set(list).size === list.length),
      }),
    ])
    .refine((a) => {
      if (a.kind === 'listen') return auditory;
      if (a.kind !== 'answer') return true;
      if (auditory)
        return a.answer !== 'option_4' && (a.code !== 'pairs' || a.answer !== 'option_3');
      return a.answer !== 'option_4' || a.code === 'symbols' || a.code === 'difference';
    });
  const plan = z
    .array(
      z.strictObject({
        code,
        state: z.enum(['active', 'pending', 'completed', 'skipped', 'interrupted', 'paused']),
        total: z.literal(3),
        done: z.int().min(0).max(3),
        answered: z.int().min(0).max(3),
        closed: z.boolean(),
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
  return { command, plan };
}
