import { Router } from 'express';
import { z } from 'zod';
import type { readProject } from '../../database/supabase.js';
import { ApiError } from '../../errors/api-error.js';
import { accountAccess } from './account-access.js';

export function authRoutes(project?: ReturnType<typeof readProject>) {
  const router = Router();
  router.get('/access', async (req, res) => {
    res.locals.operation = 'account_access';
    if (!z.strictObject({}).safeParse(req.query).success)
      throw new ApiError(400, 'INVALID_REQUEST', 'La consulta no admite parámetros.');
    const { access } = await accountAccess(req, project);
    res.json({ data: access, requestId: res.locals.requestId });
  });
  return router;
}
