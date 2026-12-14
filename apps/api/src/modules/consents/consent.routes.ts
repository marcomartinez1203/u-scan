import { Router, type Request } from 'express';
import { z } from 'zod';
import { accountAccess } from '../auth/account-access.js';
import type { readProject } from '../../database/supabase.js';
import { ApiError } from '../../errors/api-error.js';
import { decisionSchema, historyQuery, purposeSchema, withdrawalSchema } from './consent.schema.js';
import {
  currentConsent,
  history,
  recordDecision,
  requireConsent,
  withdraw,
} from './consent.service.js';

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success)
    throw new ApiError(400, 'INVALID_REQUEST', 'La solicitud de autorización es inválida.');
  return result.data;
}
export function consentRoutes(project?: ReturnType<typeof readProject>) {
  const router = Router();
  const authenticated = async (req: Request, student = false) => {
    const { client, access } = await accountAccess(req, project);
    if (student && !access.student)
      throw new ApiError(403, 'STUDENT_REQUIRED', 'Se requiere un perfil estudiantil vinculado.');
    return client;
  };
  router.use((_req, res, next) => {
    res.locals.operation = 'consents';
    next();
  });
  router.get('/', async (req, res) => {
    const client = await authenticated(req);
    parse(z.strictObject({}), req.query);
    const data = await Promise.all([
      currentConsent(client, 'screening'),
      currentConsent(client, 'support'),
    ]);
    res.json({ data, requestId: res.locals.requestId });
  });
  router.get('/history', async (req, res) => {
    const client = await authenticated(req);
    const { offset } = parse(historyQuery, req.query);
    res.json({ data: await history(client, offset ?? 0), requestId: res.locals.requestId });
  });
  router.get('/:purpose/access', async (req, res) => {
    const client = await authenticated(req, true);
    parse(z.strictObject({}), req.query);
    await requireConsent(client, parse(purposeSchema, req.params.purpose));
    res.sendStatus(204);
  });
  router.post('/:purpose/decisions', async (req, res) => {
    const client = await authenticated(req, true);
    parse(z.strictObject({}), req.query);
    const purpose = parse(purposeSchema, req.params.purpose);
    const { versionId, decision } = parse(decisionSchema, req.body);
    const id = await recordDecision(client, purpose, versionId, decision);
    res.json({ data: { id }, requestId: res.locals.requestId });
  });
  router.post('/withdrawals', async (req, res) => {
    const client = await authenticated(req, true);
    parse(z.strictObject({}), req.query);
    const { consentId } = parse(withdrawalSchema, req.body);
    await withdraw(client, consentId);
    res.sendStatus(204);
  });
  return router;
}
