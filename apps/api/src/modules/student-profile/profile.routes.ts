import { Router } from 'express';
import type { readProject } from '../../database/supabase.js';
import { profileController } from './profile.controller.js';

export function profileRoutes(project?: ReturnType<typeof readProject>) {
  const router = Router(),
    { profile, catalogs } = profileController(project);
  router.route('/me').get(profile).post(profile).put(profile);
  router.get('/catalogs', catalogs);
  return router;
}
