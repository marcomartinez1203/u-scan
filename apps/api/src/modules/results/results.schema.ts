import { z } from 'zod';
import { participationStates } from '@u-scan/shared';
import { sessionParams, stationCodes, sessionState } from '../screening/journey.schema.js';
export const detailParams = sessionParams.extend({ station: z.enum(stationCodes).optional() });
export const sessionRow = z.object({
  id: z.uuid(),
  consent_id: z.uuid(),
  state: sessionState,
  ended_at: z.iso.datetime({ offset: true }).nullable(),
});
const count = z.int().min(0).max(3).nullable();
export const activityRows = z
  .array(
    z.strictObject({
      station_code: z.enum(stationCodes),
      activity_code: z.string().nullable(),
      activity_version: z.literal(1).nullable(),
      participation_state: z.enum([...participationStates, 'unavailable']),
      total: count,
      answered: count,
      skipped_items: count,
      skipped_remainder: count,
    }),
  )
  .max(16);
