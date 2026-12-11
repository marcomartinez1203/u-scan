import { z } from 'zod';

export const academicSelection = z.strictObject({
  programId: z.uuid(),
  entryPeriodId: z.uuid(),
});
