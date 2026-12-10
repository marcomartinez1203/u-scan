import { z } from 'zod';

export const healthRequest = z.object({
  params: z.strictObject({}),
  query: z.strictObject({}),
  body: z.undefined(),
});
