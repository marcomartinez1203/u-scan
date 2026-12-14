import type { JourneyClient } from '../screening/journey.repository.js';
import { ApiError } from '../../errors/api-error.js';
import { activityRows, sessionRow } from './results.schema.js';

function check(status: number, error: { code: string } | null) {
  if (!error) return;
  if (status === 401) throw new ApiError(401, 'ACCESS_DENIED', 'La sesión ha caducado.');
  if (status === 403 || error.code === '42501')
    throw new ApiError(403, 'PARTICIPATION_DENIED', 'No tienes acceso a esta consulta.');
  throw unavailable();
}
export const unavailable = () =>
  new ApiError(503, 'PARTICIPATION_UNAVAILABLE', 'No pudimos comprobar tu participación.');
export const missing = () =>
  new ApiError(404, 'SESSION_UNAVAILABLE', 'Este recorrido no está disponible.');

export async function readReceiptSession(client: JourneyClient, consent: string, id?: string) {
  const query = client.rpc('uscan_sessions').eq('consent_id', consent);
  const { data, error, status } = await (
    id
      ? query.eq('id', id)
      : query.order('started_at', { ascending: false }).order('id', { ascending: false }).limit(1)
  ).maybeSingle();
  check(status, error);
  if (!data) return null;
  const result = sessionRow.safeParse(data);
  if (!result.success) throw unavailable();
  if (result.data.consent_id !== consent || (id && result.data.id !== id)) throw missing();
  return result.data;
}
export async function readActivities(client: JourneyClient, id: string) {
  const { data, error, status } = await client.rpc('uscan_participation_v1', { p_session: id });
  check(status, error);
  const parsed = activityRows.safeParse(data);
  if (!parsed.success) throw unavailable();
  return parsed.data;
}
