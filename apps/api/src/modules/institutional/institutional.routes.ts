import { Router } from 'express';
import { staffPaths, type StaffAction, type StaffView } from '@u-scan/shared';
import type { readProject } from '../../database/supabase.js';
import { institutionalController } from './institutional.controller.js';

export function institutionalRoutes(project?: ReturnType<typeof readProject>) {
  const router = Router();
  router.get('/access', institutionalController('access', project));
  for (const key of Object.keys(staffPaths) as (StaffView | StaffAction)[]) {
    router.post('/' + staffPaths[key], institutionalController(key, project));
  }
  return router;
}
