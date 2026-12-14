import type { RequestHandler } from 'express';
import type { readProject } from '../../database/supabase.js';
import { ApiError } from '../../errors/api-error.js';
import { accountAccess } from '../auth/account-access.js';
import { sessionParams, noFields } from './journey.schema.js';
import type { ZodType } from 'zod';
import type { JourneyClient } from './journey.repository.js';
export function activityController<T>(
  operation: string,
  command: ZodType<T>,
  station: (client: JourneyClient, id: string, action?: T) => Promise<unknown>,
  project?: ReturnType<typeof readProject>,
): RequestHandler {
  return async (req, res) => {
    res.locals.operation = operation;
    const { client, access } = await accountAccess(req, project);
    if (!access.student)
      throw new ApiError(403, 'STUDENT_REQUIRED', 'Se requiere una vinculación estudiantil.');
    const params = sessionParams.safeParse(req.params);
    const action = req.method === 'POST' ? command.safeParse(req.body) : undefined;
    if (
      !params.success ||
      !noFields.safeParse(req.query).success ||
      (action ? !action.success : req.body !== undefined)
    )
      throw new ApiError(400, 'INVALID_REQUEST', 'Revisa la acción y el ejercicio.');
    const data = await station(client, params.data.sessionId, action?.data);
    res.json({ data, requestId: res.locals.requestId });
  };
}
