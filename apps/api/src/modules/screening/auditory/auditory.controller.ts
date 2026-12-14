import type { readProject } from '../../../database/supabase.js';
import { activityController } from '../activity.controller.js';
import { command } from './auditory.schema.js';
import { auditoryStation } from './auditory.service.js';
export function auditoryController(project?: ReturnType<typeof readProject>) {
  return activityController('auditory_station', command, auditoryStation, project);
}
