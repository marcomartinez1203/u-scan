import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../../types/database.generated.js';
import { ApiError } from '../../errors/api-error.js';

export async function readStationCatalog(client: SupabaseClient<Database>) {
  const { data, error, status } = await client.rpc('uscan_station_catalog');
  if (status === 401 || status === 403) {
    throw new ApiError(status, 'ACCESS_DENIED', 'Se requiere una sesión autorizada.');
  }
  if (error || !data) {
    throw new ApiError(503, 'DATABASE_UNAVAILABLE', 'El catálogo no está disponible.');
  }
  return data;
}
