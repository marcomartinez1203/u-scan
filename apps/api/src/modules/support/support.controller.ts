import type { RequestHandler } from 'express';
import type { readProject } from '../../database/supabase.js';
import { accountAccess } from '../auth/account-access.js';
import { ApiError } from '../../errors/api-error.js';
import {
  parse,
  empty,
  caseParams,
  newRequest,
  listQuery,
  operationKey,
  cancellation,
} from './support.schema.js';
import * as service from './support.service.js';

export function supportController(
  action: 'catalog' | 'list' | 'detail' | 'send' | 'cancel',
  project?: ReturnType<typeof readProject>,
): RequestHandler {
  return async (req, res) => {
    res.locals.operation = 'support_' + action;
    const { client, access } = await accountAccess(req, project);
    if (action !== 'catalog' && !access.student)
      throw new ApiError(403, 'STUDENT_REQUIRED', 'Se requiere un perfil estudiantil vinculado.');
    const respond = (data: unknown, status = 200) =>
      res.status(status).json({ data, requestId: res.locals.requestId });
    if (action !== 'list') parse(empty, req.query);
    if (action === 'send' || action === 'cancel') {
      const key = parse(operationKey, req.get('Idempotency-Key'));
      if (action === 'send') {
        const result = await service.send(client, parse(newRequest, req.body), key);
        respond(result.item, result.replayed ? 200 : 201);
      } else {
        const { id } = parse(caseParams, req.params);
        respond(await service.cancel(client, id, parse(cancellation, req.body).revision, key));
      }
      return;
    }
    if (req.body !== undefined)
      throw new ApiError(400, 'INVALID_REQUEST', 'La consulta no admite contenido.');
    if (action === 'catalog') respond(await service.catalog(client));
    if (action === 'detail')
      respond(await service.detail(client, parse(caseParams, req.params).id));
    if (action === 'list') {
      const { scope, offset } = parse(listQuery, req.query);
      respond(await service.list(client, scope, offset ?? 0));
    }
  };
}
