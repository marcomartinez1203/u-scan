import { Router } from 'express';
import type { readProject } from '../../database/supabase.js';
import { supportController } from './support.controller.js';

export function supportRoutes(project?: ReturnType<typeof readProject>) {
  const router = Router();
  router.get('/types', supportController('catalog', project));
  router.get('/requests', supportController('list', project));
  router.get('/requests/:id', supportController('detail', project));
  router.post('/requests', supportController('send', project));
  router.post('/requests/:id/cancel', supportController('cancel', project));
  return router;
}
