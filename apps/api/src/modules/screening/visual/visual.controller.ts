import type { readProject } from '../../../database/supabase.js';
import { activityController } from '../activity.controller.js';
import { command } from './visual.schema.js';
import { visualStation } from './visual.service.js';
export function visualController(project?: ReturnType<typeof readProject>) {
  return activityController('visual_station', command, visualStation, project);
}
