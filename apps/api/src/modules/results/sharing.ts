import { z } from 'zod';
import type { RequestHandler } from 'express';
import type { readProject } from '../../database/supabase.js';
import { accountAccess } from '../auth/account-access.js';
import { ApiError } from '../../errors/api-error.js';
import { noFields, stationCodes } from '../screening/journey.schema.js';
import type { JourneyClient } from '../screening/journey.repository.js';

const version = {
  caseId: z.uuid(),
  assignment: z.int().positive(),
  generation: z.int().nonnegative(),
};
const request = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('options'), sessionId: z.uuid() }),
  z.strictObject({ action: z.enum(['share', 'withdraw']), sessionId: z.uuid(), ...version }),
  z.strictObject({ action: z.literal('read'), caseId: z.uuid() }),
]);
const counts = z.partialRecord(z.enum(stationCodes), z.int().nonnegative());
const summaries = z.array(z.strictObject({ closedAt: z.iso.datetime({ offset: true }), counts }));
const choices = z.strictObject({
  counts: counts.nullable(),
  options: z.array(
    z.strictObject({
      ...version,
      type: z.string().min(1),
      advisor: z.string().min(1),
      shared: z.boolean(),
    }),
  ),
});

async function sharing(client: JourneyClient, input: z.infer<typeof request>) {
  const { data, error, status } = await client.rpc('uscan_sharing_v1', {
    p_action: input.action,
    ...('sessionId' in input && { p_session: input.sessionId }),
    ...('caseId' in input && { p_case: input.caseId }),
    ...('assignment' in input && {
      p_assignment: input.assignment,
      p_generation: input.generation,
    }),
  });
  if (status === 401) throw new ApiError(401, 'ACCESS_DENIED', 'La sesión ha caducado.');
  if (error?.code === 'P0002')
    throw new ApiError(404, 'SHARE_MISSING', 'La solicitud o el recorrido no está disponible.');
  if (error?.code === '42501' || status === 403) throw denied();
  if (error && ['23514', '23505'].includes(error.code))
    throw new ApiError(409, 'SHARE_CHANGED', 'Los permisos cambiaron. Vuelve a consultar.');
  const parsed = (input.action === 'read' ? summaries : choices).safeParse(data);
  if (error || !parsed.success)
    throw new ApiError(503, 'SHARE_UNAVAILABLE', 'No se pudo verificar el acceso al resumen.');
  return parsed.data;
}
const denied = () => new ApiError(403, 'SHARE_DENIED', 'Acceso restringido.');
export function sharingController(project?: ReturnType<typeof readProject>): RequestHandler {
  return async (req, res) => {
    res.locals.operation = 'participation_sharing';
    const { client, access } = await accountAccess(req, project);
    const parsed = request.safeParse(req.body);
    if (!parsed.success || !noFields.safeParse(req.query).success)
      throw new ApiError(400, 'INVALID_REQUEST', 'Revisa la solicitud.');
    if (!(parsed.data.action === 'read' ? access.advisor : access.student)) throw denied();
    res.json({ data: await sharing(client, parsed.data), requestId: res.locals.requestId });
  };
}
