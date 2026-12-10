import type { RequestHandler } from 'express';
import type { ApiResponse } from '../../types/response.js';
import { getHealth } from './health.service.js';

export const healthController: RequestHandler = (_req, res) => {
  res.locals.operation = 'health';
  const response: ApiResponse<ReturnType<typeof getHealth>> = {
    data: getHealth(),
    requestId: res.locals.requestId,
  };
  res.json(response);
};
