import { z } from 'zod';
import { auditoryCodes } from '@u-scan/shared';
import { activitySchemas } from '../activity.schema.js';
export const { command, plan } = activitySchemas(z.enum(auditoryCodes), true);
export type AuditoryCommand = z.infer<typeof command>;
