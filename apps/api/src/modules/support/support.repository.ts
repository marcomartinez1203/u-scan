import { isCatalog, isSupportList, isSupportRequest } from '@u-scan/shared';
import type { ConsentClient } from '../consents/consent.repository.js';
import type { Database } from '../../types/database.generated.js';
import { ApiError } from '../../errors/api-error.js';
import { result } from './support.schema.js';

const unavailable = () =>
  new ApiError(503, 'SUPPORT_UNAVAILABLE', 'No se pudo confirmar la información de apoyo.');
export function checked({
  data,
  error,
  status,
}: {
  data: unknown;
  error: { code: string } | null;
  status: number;
}) {
  if (!error) return data;
  if (status === 401) throw new ApiError(401, 'ACCESS_DENIED', 'Tu sesión ha caducado.');
  if (error.code === 'P0002')
    throw new ApiError(404, 'CASE_UNAVAILABLE', 'Solicitud no disponible.');
  if (error.code === '42501')
    throw new ApiError(403, 'SUPPORT_DENIED', 'Revisa tus permisos de acceso.');
  if (['23514', '23503', '23505', '40001'].includes(error.code))
    throw new ApiError(
      409,
      'SUPPORT_CHANGED',
      'El estado o la autorización cambió. Vuelve a consultar.',
    );
  throw unavailable();
}
export async function catalog(client: ConsentClient) {
  const data = checked(await client.rpc('uscan_support_types_v1'));
  if (!isCatalog(data)) throw unavailable();
  return data;
}
export async function list(client: ConsentClient, scope: 'open' | 'history', offset: number) {
  const data = checked(
    await client.rpc('uscan_support_read_v1', { p_scope: scope, p_offset: offset }),
  );
  if (
    !isSupportList(data) ||
    data.items.some((item) => !!item.closedAt !== (scope === 'history') || item.events.length)
  )
    throw unavailable();
  return data;
}
export async function detail(client: ConsentClient, id: string) {
  const data = checked(
    await client.rpc('uscan_support_read_v1', { p_scope: 'detail', p_case: id }),
  );
  if (!isSupportRequest(data) || data.id !== id || data.events.at(-1)?.state !== data.state)
    throw unavailable();
  return data;
}
export async function mutate(
  client: ConsentClient,
  params: Database['public']['Functions']['uscan_support_action_v1']['Args'],
) {
  const parsed = result.safeParse(checked(await client.rpc('uscan_support_action_v1', params)));
  if (!parsed.success || (params.p_case && params.p_case !== parsed.data.id)) throw unavailable();
  return parsed.data;
}
