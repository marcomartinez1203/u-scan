import { Router } from 'express';
import type { readProject } from '../../database/supabase.js';
import { resultsController } from './results.controller.js';
export function resultsRoutes(project?: ReturnType<typeof readProject>) {
  const router = Router();
  router.get('/availability', resultsController('availability', project));
  router.get('/sessions/:sessionId', resultsController('summary', project));
  router.get('/sessions/:sessionId/stations/:station', resultsController('station', project));
  return router;
}
