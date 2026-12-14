import { technologicalController } from './technological/technological.controller.js';
import { cognitiveController } from './cognitive/cognitive.controller.js';
import { auditoryController } from './auditory/auditory.controller.js';
import { Router } from 'express';
import type { readProject } from '../../database/supabase.js';
import { journeyController } from './journey.controller.js';
import { visualController } from './visual/visual.controller.js';
export function journeyRoutes(project?: ReturnType<typeof readProject>) {
  const router = Router();
  router.get('/', journeyController('current', project));
  router.get('/sessions', journeyController('history', project));
  router.post('/sessions', journeyController('start', project));
  router.get('/sessions/:sessionId', journeyController('detail', project));
  router
    .route('/sessions/:sessionId/visual')
    .get(visualController(project))
    .post(visualController(project));
  router
    .route('/sessions/:sessionId/auditory')
    .get(auditoryController(project))
    .post(auditoryController(project));
  router
    .route('/sessions/:sessionId/cognitive')
    .get(cognitiveController(project))
    .post(cognitiveController(project));
  router
    .route('/sessions/:sessionId/technological')
    .get(technologicalController(project))
    .post(technologicalController(project));
  router.put('/sessions/:sessionId/stations/:stationId', journeyController('enter', project));
  router.post('/sessions/:sessionId/stop', journeyController('stop', project));
  router.post('/sessions/:sessionId/finish', journeyController('finish', project));
  return router;
}
