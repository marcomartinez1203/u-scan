import type { readProject } from '../../../database/supabase.js';
import { activityController } from '../activity.controller.js';
import { command } from './cognitive.schema.js';
import { cognitiveStation } from './cognitive.service.js';
export function cognitiveController(project?: ReturnType<typeof readProject>) {
  return activityController('cognitive_station', command, cognitiveStation, project);
}
