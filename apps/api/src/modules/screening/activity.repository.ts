import type { ZodType } from 'zod';
import { ApiError } from '../../errors/api-error.js';
export function checkedPlan<T>(
  { data, error, status }: { data: unknown; error: { code: string } | null; status: number },
  plan: ZodType<T>,
  station: 'VISUAL' | 'AUDITORY' | 'COGNITIVE' | 'TECHNOLOGICAL',
) {
  if (error) {
    if (status === 401 || error.code === '42501')
      throw new ApiError(status === 401 ? 401 : 403, station + '_DENIED', 'Acceso no autorizado.');
    if (['23514', '23505', '40001', 'P0002'].includes(error.code))
      throw new ApiError(409, station + '_CHANGED', 'Vuelve a consultar la estación.');
  }
  const result = plan.safeParse(data);
  if (error || !result.success)
    throw new ApiError(503, station + '_UNAVAILABLE', 'Las actividades no están disponibles.');
  return result.data;
}
