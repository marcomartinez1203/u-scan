import type { SupabaseClient } from '@supabase/supabase-js';
import type { AcademicSelection } from '@u-scan/shared';
import type { Database } from '../../types/database.generated.js';
import { ApiError } from '../../errors/api-error.js';

export type ProfileClient = SupabaseClient<Database>;

function check(error: { code: string } | null, status: number) {
  if (!error) return;
  if (status === 401) throw new ApiError(401, 'ACCESS_DENIED', 'La sesión ha caducado.');
  switch (error.code) {
    case '23505':
      throw new ApiError(
        409,
        'DUPLICATE_DECLARATION',
        'Ya existe una declaración para esta cuenta.',
      );
    case '23503':
      throw new ApiError(422, 'INVALID_CATALOG', 'El programa o el periodo ya no está disponible.');
    case '42501':
      throw new ApiError(
        403,
        'PROFILE_READ_ONLY',
        'La cuenta no tiene permiso para modificar estos datos.',
      );
    case 'P0002':
      throw new ApiError(404, 'DECLARATION_MISSING', 'No existe una declaración pendiente.');
    default:
      throw new ApiError(503, 'PROFILE_UNAVAILABLE', 'No se pudo acceder a los datos académicos.');
  }
}

export async function readIdentification(client: ProfileClient) {
  const { data, error, status } = await client.rpc('uscan_student_identification').maybeSingle();
  check(error, status);
  return data;
}

async function allOptions<T>(
  page: (offset: number) => PromiseLike<{
    data: T[] | null;
    count: number | null;
    status: number;
    error: { code: string } | null;
  }>,
) {
  const options: T[] = [];
  for (;;) {
    const result = await page(options.length);
    check(result.error, result.status);
    if (!result.data?.length) return options;
    options.push(...result.data);
    if (result.count !== null && options.length >= result.count) return options;
  }
}

export function readPrograms(client: ProfileClient) {
  return allOptions((offset) =>
    client.rpc('uscan_programs', {}, { count: 'exact' }).range(offset, offset + 499),
  );
}
export function readPeriods(client: ProfileClient) {
  return allOptions((offset) =>
    client.rpc('uscan_entry_periods', {}, { count: 'exact' }).range(offset, offset + 499),
  );
}

export async function saveDeclaration(
  client: ProfileClient,
  selection: AcademicSelection,
  create: boolean,
) {
  const { error, status } = await client.rpc('uscan_save_declaration', {
    p_program: selection.programId,
    p_period: selection.entryPeriodId,
    p_create: create,
  });
  check(error, status);
}
