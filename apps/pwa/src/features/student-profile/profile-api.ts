import type { AcademicCatalogs, AcademicSelection, StudentProfile } from '@u-scan/shared';
import { api } from '../../services/api';
import { HttpError } from '../../services/http-client';

const base = 'v1/student-profile/';
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}
function hasStrings(value: unknown, fields: string[]) {
  return record(value) && fields.every((key) => typeof value[key] === 'string');
}
function validProfile(value: unknown): value is StudentProfile {
  if (!record(value) || (value.binding !== 'pending' && value.binding !== 'linked')) return false;
  return value.academic === null
    ? value.binding === 'pending'
    : hasStrings(value.academic, ['programId', 'entryPeriodId', 'programName', 'periodCode']);
}
function validCatalogs(value: unknown): value is AcademicCatalogs {
  return (
    record(value) &&
    Array.isArray(value.programs) &&
    Array.isArray(value.periods) &&
    value.programs.every((p) => hasStrings(p, ['id', 'name', 'code'])) &&
    value.periods.every((p) => hasStrings(p, ['id', 'code']))
  );
}
async function read<T>(
  path: string,
  token: string,
  signal: AbortSignal,
  valid: (value: unknown) => value is T,
): Promise<T> {
  const response = await api.request(base + path, {
    signal,
    headers: { Authorization: 'Bearer ' + token },
  });
  if (!record(response) || !valid(response.data)) throw new Error('Respuesta inválida');
  return response.data;
}
export const readProfile = (token: string, signal: AbortSignal) =>
  read('me', token, signal, validProfile);
export const readCatalogs = (token: string, signal: AbortSignal) =>
  read('catalogs', token, signal, validCatalogs);
export function saveProfile(
  token: string,
  selection: AcademicSelection,
  create: boolean,
  signal: AbortSignal,
) {
  return api.request(base + 'me', {
    method: create ? 'POST' : 'PUT',
    signal,
    headers: { Authorization: 'Bearer ' + token },
    body: selection,
  });
}
export function profileError(error: unknown) {
  if (error instanceof HttpError) {
    switch (error.status) {
      case 401:
        return 'Tu sesión caducó. Vuelve a ingresar.';
      case 403:
        return 'Tu perfil institucional es de solo lectura. Vuelve a consultar tus datos.';
      case 404:
      case 409:
        return 'La identificación cambió. Vuelve a consultar tu perfil antes de guardar.';
      case 400:
      case 422:
        return 'Comprueba las opciones disponibles para el programa y el periodo.';
    }
  }
  return 'No se pudo completar la solicitud. Comprueba tu conexión y vuelve a intentarlo.';
}
