import { Router } from 'express';
import type { readProject } from '../../database/supabase.js';
import { resultsController } from './results.controller.js';
import { sharingController } from './sharing.js';
export function resultsRoutes(project?: ReturnType<typeof readProject>) {
  const router = Router();
  router.post('/sharing', sharingController(project));
  router.get('/availability', resultsController('availability', project));
  router.get('/sessions/:sessionId', resultsController('summary', project));
  router.get('/sessions/:sessionId/stations/:station', resultsController('station', project));
  return router;
}
