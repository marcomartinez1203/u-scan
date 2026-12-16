import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { readEnvironment, type Environment } from './config/environment.js';
import { ApiError } from './errors/api-error.js';
import { errorHandler } from './middlewares/error-handler.js';
import { requestLog } from './middlewares/request-log.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { stationRoutes } from './modules/screening/stations.routes.js';
import { journeyRoutes } from './modules/screening/journey.routes.js';
import { resultsRoutes } from './modules/results/results.routes.js';
import { supportRoutes } from './modules/support/support.routes.js';
import { institutionalRoutes } from './modules/institutional/institutional.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { profileRoutes } from './modules/student-profile/profile.routes.js';
import { consentRoutes } from './modules/consents/consent.routes.js';
import { readProject, serverClient } from './database/supabase.js';

export function createApp(config: Environment, project?: ReturnType<typeof readProject>) {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.use(requestLog, helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (origin === undefined || config.CORS_ORIGINS.includes(origin))
          return callback(null, true);
        callback(new ApiError(403, 'ORIGIN_DENIED', 'Origen no autorizado.'));
      },
      methods: ['GET', 'HEAD', 'POST', 'PUT'],
      allowedHeaders: ['Accept', 'Content-Type', 'Authorization', 'Idempotency-Key'],
      exposedHeaders: ['X-Request-Id'],
    }),
  );
  app.use((req, _res, next) => {
    const hasBody =
      req.headers['transfer-encoding'] !== undefined || Number(req.headers['content-length']) > 0;
    if (hasBody && !req.is('application/json'))
      return next(new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Usa application/json.'));
    next();
  });
  app.use(express.json({ limit: '16kb', inflate: false }));
  app.use('/api/v1/health', healthRoutes);
  app.use('/api/v1/auth', authRoutes(project));
  app.use('/api/v1/student-profile', profileRoutes(project));
  app.use('/api/v1/consents', consentRoutes(project));
  app.use('/api/v1/stations', stationRoutes(project));
  app.use('/api/v1/journey', journeyRoutes(project));
  app.use('/api/v1/results', resultsRoutes(project));
  app.use('/api/v1/support', supportRoutes(project));
  app.use('/api/v1/institutional', institutionalRoutes(project));
  app.use((_req, _res, next) => next(new ApiError(404, 'NOT_FOUND', 'Ruta no encontrada.')));
  app.use(errorHandler);
  return app;
}

// Vercel invoca Express directamente. Solo server.ts abre un puerto local.
export const environment = readEnvironment(process.env);
const project =
  process.env.SUPABASE_URL || process.env.SUPABASE_PUBLISHABLE_KEY
    ? readProject(process.env)
    : undefined;
const app = createApp(environment, project);
if (project) app.locals.supabase = serverClient(project);
export default app;
