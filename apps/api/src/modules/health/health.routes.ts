import { Router } from 'express';
import { validateRequest } from '../../middlewares/validate-request.js';
import { healthController } from './health.controller.js';
import { healthRequest } from './health.schema.js';

export const healthRoutes = Router();
healthRoutes.get('/', validateRequest(healthRequest), healthController);
