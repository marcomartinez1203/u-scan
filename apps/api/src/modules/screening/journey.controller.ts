import type { RequestHandler } from 'express';
import type { z } from 'zod';
import type { readProject } from '../../database/supabase.js';
import { ApiError } from '../../errors/api-error.js';
import { accountAccess } from '../auth/account-access.js';
import { noFields, pageQuery, sessionParams, stationParams } from './journey.schema.js';
import {
  journey,
  beginJourney,
  closeJourney,
  visitStation,
  journeyHistory,
} from './journey.service.js';

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new ApiError(400, 'INVALID_REQUEST', 'Los parámetros del recorrido son inválidos.');
  return result.data;
}
type Operation = 'current' | 'history' | 'detail' | 'start' | 'enter' | 'stop' | 'finish';
export function journeyController(
  operation: Operation,
  project?: ReturnType<typeof readProject>,
): RequestHandler {
  return async (req, res) => {
    res.locals.operation = 'journey_' + operation;
    const { client, access } = await accountAccess(req, project);
    if (!access.student)
      throw new ApiError(403, 'STUDENT_REQUIRED', 'Se requiere un perfil estudiantil vinculado.');
    parse(noFields, req.body === undefined ? {} : req.body);
    if (operation !== 'history') parse(noFields, req.query);
    const reply = (data: unknown) => res.json({ data, requestId: res.locals.requestId });
    if (operation === 'current') {
      reply(await journey(client));
      return;
    }
    if (operation === 'start') {
      reply({ id: await beginJourney(client) });
      return;
    }
    if (operation === 'detail') {
      reply(await journey(client, parse(sessionParams, req.params).sessionId));
      return;
    }
    if (operation === 'history') {
      reply(await journeyHistory(client, parse(pageQuery, req.query).offset ?? 0));
      return;
    }
    if (operation === 'enter') {
      const { sessionId, stationId } = parse(stationParams, req.params);
      await visitStation(client, sessionId, stationId);
    } else {
      await closeJourney(
        client,
        parse(sessionParams, req.params).sessionId,
        operation === 'stop' ? 'stopped' : 'completed',
      );
    }
    res.sendStatus(204);
  };
}
