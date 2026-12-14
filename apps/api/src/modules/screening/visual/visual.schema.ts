import { z } from 'zod';
import { activitySchemas } from '../activity.schema.js';
export const visualCode = z.enum(['symbols', 'reading', 'contrast', 'difference']);
export const { command, plan } = activitySchemas(visualCode, false);
export type VisualCommand = z.infer<typeof command>;
