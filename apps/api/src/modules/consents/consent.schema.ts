import { z } from 'zod';

export const purposeSchema = z.enum(['screening', 'support']);
export const decisionSchema = z.strictObject({
  versionId: z.uuid(),
  decision: z.enum(['accepted', 'declined']),
});
export const withdrawalSchema = z.strictObject({ consentId: z.uuid() });
export const historyQuery = z.strictObject({
  offset: z
    .string()
    .regex(/^\d{1,8}$/)
    .transform(Number)
    .optional(),
});
