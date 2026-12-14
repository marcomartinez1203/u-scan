import type { RequestHandler } from 'express';
import type { readProject } from '../../database/supabase.js';
import { accountAccess } from '../auth/account-access.js';
import { noFields } from '../screening/journey.schema.js';
import { ApiError } from '../../errors/api-error.js';
import { availability, participation } from './results.service.js';
import { detailParams } from './results.schema.js';

export function resultsController(
  operation: 'availability' | 'summary' | 'station',
  project?: ReturnType<typeof readProject>,
): RequestHandler {
  return async (req, res) => {
    res.locals.operation = 'results_' + operation;
    const { client, access } = await accountAccess(req, project);
    if (!access.student)
      throw new ApiError(403, 'STUDENT_REQUIRED', 'Se requiere una cuenta vinculada.');
    const invalid = () =>
      new ApiError(400, 'INVALID_REQUEST', 'Revisa los parámetros de consulta.');
    if (req.body !== undefined || !noFields.safeParse(req.query).success) throw invalid();
    if (operation === 'availability') {
      res.json({ data: await availability(client), requestId: res.locals.requestId });
      return;
    }
    const parsed = detailParams.safeParse(req.params);
    if (!parsed.success || (operation === 'station') !== (parsed.data.station !== undefined))
      throw invalid();
    const { sessionId, station } = parsed.data;
    res.json({
      data: await participation(client, sessionId, station),
      requestId: res.locals.requestId,
    });
  };
}
