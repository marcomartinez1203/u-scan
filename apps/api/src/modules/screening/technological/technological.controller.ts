import type { readProject } from '../../../database/supabase.js';
import { activityController } from '../activity.controller.js';
import { command } from './technological.schema.js';
import { technologicalStation } from './technological.service.js';
export function technologicalController(project?: ReturnType<typeof readProject>) {
  return activityController('technological_station', command, technologicalStation, project);
}
