import { Router } from 'express';
import type { readProject } from '../../database/supabase.js';
import { accountAccess } from '../auth/account-access.js';
import { ApiError } from '../../errors/api-error.js';
import { readStationCatalog } from './stations.repository.js';

export function stationRoutes(project?: ReturnType<typeof readProject>) {
  const router = Router();
  router.get('/', async (req, res) => {
    res.locals.operation = 'station_catalog';
    const { client, access } = await accountAccess(req, project);
    if (!access.student)
      throw new ApiError(
        403,
        'STUDENT_REQUIRED',
        'El recorrido requiere un perfil de estudiante vinculado.',
      );
    const data = await readStationCatalog(client);
    res.json({ data, requestId: res.locals.requestId });
  });
  return router;
}
