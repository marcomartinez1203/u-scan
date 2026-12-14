import { z } from 'zod';
export const sessionParams = z.strictObject({ sessionId: z.uuid() });
export const stationParams = sessionParams.extend({ stationId: z.uuid() });
export const pageQuery = z.strictObject({
  offset: z
    .string()
    .regex(/^\d{1,8}$/)
    .transform(Number)
    .optional(),
});
export const noFields = z.strictObject({});
export const stationCodes = ['visual', 'auditory', 'cognitive', 'technological'] as const;
export const sessionState = z.enum(['open', 'completed', 'stopped']);
