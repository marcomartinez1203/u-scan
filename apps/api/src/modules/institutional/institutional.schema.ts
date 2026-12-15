import { z } from 'zod';
import { followUpCodes, openStates, type StaffAction, type StaffView } from '@u-scan/shared';
import { ApiError } from '../../errors/api-error.js';

const base = z.strictObject({ role: z.enum(['advisor', 'coordinator']) });
const single = base.extend({ id: z.uuid() });
const filters = base
  .extend({
    id: z.uuid().optional(),
    state: z.enum(openStates).optional(),
    type: z.uuid().optional(),
    unassigned: z.boolean().optional(),
    offset: z.int().min(0).max(1000000).optional(),
    from: z.iso.date().optional(),
    until: z.iso.date().optional(),
  })
  .refine((f) => !f.from || !f.until || f.from < f.until)
  .refine((f) => !f.unassigned || f.role === 'coordinator');
const command = single.extend({ revision: z.int().min(1).max(2147483647) });
export const invalid = () =>
  new ApiError(400, 'INVALID_REQUEST', 'Comprueba los datos de la operación institucional.');
function parse<T>(schema: z.ZodType<T>, body: unknown) {
  const result = schema.safeParse(body);
  if (!result.success) throw invalid();
  return result.data;
}
export function readInput(view: StaffView, body: unknown) {
  if (view === 'summary') return parse(base, body);
  if (view === 'queue' || view === 'students') return parse(filters, body);
  return parse(single, body);
}
export function writeInput(action: StaffAction, body: unknown) {
  if (action === 'assign')
    return parse(command.extend({ label: z.string().trim().min(1).max(80) }), body);
  if (action === 'follow_up') return parse(command.extend({ code: z.enum(followUpCodes) }), body);
  return parse(command, body);
}
export const operation = (value: unknown) => parse(z.uuid(), value);
