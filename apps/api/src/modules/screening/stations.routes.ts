import { Router } from 'express';
import { serverClient, type readProject } from '../../database/supabase.js';
import { ApiError } from '../../errors/api-error.js';
import { readStationCatalog } from './stations.repository.js';

export function stationRoutes(project?: ReturnType<typeof readProject>) {
  const router = Router();
  router.get('/', async (req, res) => {
    res.locals.operation = 'station_catalog';
    const token = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') ?? '')?.[1];
    if (!token) throw new ApiError(401, 'ACCESS_DENIED', 'Se requiere una sesión autorizada.');
    if (!project)
      throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'El catálogo no está disponible.');
    const data = await readStationCatalog(serverClient(project, token));
    res.json({ data, requestId: res.locals.requestId });
  });
  return router;
}
