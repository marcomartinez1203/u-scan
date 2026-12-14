import { z } from 'zod';
import { ApiError } from '../../errors/api-error.js';

export const empty = z.strictObject({});
export const listQuery = z.strictObject({
  scope: z.enum(['open', 'history']),
  offset: z
    .string()
    .regex(/^\d{1,8}$/)
    .transform(Number)
    .optional(),
});
export const caseParams = z.strictObject({ id: z.uuid() });
export const newRequest = z.strictObject({ supportTypeId: z.uuid(), consentId: z.uuid() });
export const cancellation = z.strictObject({ revision: z.int().positive().max(2147483647) });
export const operationKey = z.uuid();
export const result = z.strictObject({ id: z.uuid(), replayed: z.boolean() });
export function parse<T>(schema: z.ZodType<T>, value: unknown) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new ApiError(400, 'INVALID_REQUEST', 'Revisa la solicitud de apoyo.');
  return parsed.data;
}
