import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types/database.generated.js';
import { ApiError } from '../../errors/api-error.js';
import { sessionState } from './journey.schema.js';

export type JourneyClient = SupabaseClient<Database>;
type SessionRow = Database['public']['Functions']['uscan_sessions']['Returns'][number];
function checked<T>(result: { data: T; error: { code: string } | null; status: number }): T {
  if (!result.error) return result.data;
  if (result.status === 401 || result.error.code === '42501')
    throw new ApiError(
      result.status === 401 ? 401 : 403,
      'JOURNEY_DENIED',
      'No tienes acceso a esta operación.',
    );
  if (['23514', '23505', '40001', 'P0002'].includes(result.error.code))
    throw new ApiError(
      409,
      'JOURNEY_CHANGED',
      'Consulta el estado del recorrido antes de continuar.',
    );
  throw new ApiError(503, 'JOURNEY_UNAVAILABLE', 'No se pudo comprobar el recorrido.');
}
function session(row: SessionRow) {
  return {
    id: row.id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    state: sessionState.parse(row.state),
  };
}
export async function readSession(client: JourneyClient, id?: string) {
  if (!id) {
    const active = checked(await client.rpc('uscan_sessions').eq('state', 'open').maybeSingle());
    if (active) return session(active);
  }
  const query = client.rpc('uscan_sessions');
  const result = id
    ? await query.eq('id', id).maybeSingle()
    : await query
        .order('started_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();
  const row = checked(result);
  if (id && !row) throw new ApiError(404, 'SESSION_UNAVAILABLE', 'La sesión no está disponible.');
  return row ? session(row) : null;
}
export async function sessionHistory(client: JourneyClient, offset: number) {
  const rows =
    checked(
      await client
        .rpc('uscan_sessions')
        .order('started_at', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + 20),
    ) ?? [];
  return { sessions: rows.slice(0, 20).map(session), next: rows.length > 20 ? offset + 20 : null };
}
export async function stationRuns(client: JourneyClient, id: string) {
  return checked(await client.rpc('uscan_runs').eq('screening_id', id)) ?? [];
}
export async function startSession(client: JourneyClient, consent: string) {
  const id = checked(await client.rpc('uscan_start', { p_consent: consent }));
  if (!id) throw new ApiError(503, 'JOURNEY_UNAVAILABLE', 'No se pudo confirmar la sesión.');
  return id;
}
export async function enterStation(client: JourneyClient, id: string, station: string) {
  checked(
    await client.rpc('uscan_station', { p_session: id, p_station: station, p_finish: false }),
  );
}
export async function endSession(
  client: JourneyClient,
  id: string,
  state: 'stopped' | 'completed',
) {
  checked(await client.rpc('uscan_end', { p_session: id, p_state: state }));
}
