import { isCatalog, isSupportList, isSupportRequest, type SupportCreate } from '@u-scan/shared';
import { api } from '../../services/api';
import { HttpError } from '../../services/http-client';
import { readConsents } from '../consents/consent-api';

async function request(
  path: string,
  token: string,
  signal: AbortSignal,
  body?: unknown,
  key?: string,
) {
  const response = await api.request('v1/support/' + path, {
    signal,
    method: body ? 'POST' : 'GET',
    body,
    headers: { Authorization: 'Bearer ' + token, ...(key ? { 'Idempotency-Key': key } : {}) },
  });
  if (!response || typeof response !== 'object' || !('data' in response)) throw new Error();
  return response.data;
}
export async function catalog(token: string, signal: AbortSignal) {
  const data = await request('types', token, signal);
  if (!isCatalog(data)) throw new Error();
  return data;
}
export async function authorization(token: string, signal: AbortSignal) {
  const item = (await readConsents(token, signal)).find((i) => i.purpose === 'support');
  if (!item) throw new Error();
  return item;
}
export async function list(token: string, signal: AbortSignal, history: boolean, offset: number) {
  const data = await request(
    'requests?scope=' + (history ? 'history' : 'open') + '&offset=' + offset,
    token,
    signal,
  );
  if (!isSupportList(data)) throw new Error();
  return data;
}
export async function detail(token: string, signal: AbortSignal, id: string) {
  const data = await request('requests/' + encodeURIComponent(id), token, signal);
  if (!isSupportRequest(data) || data.id !== id) throw new Error();
  return data;
}
export async function send(token: string, signal: AbortSignal, body: SupportCreate, key: string) {
  const data = await request('requests', token, signal, body, key);
  if (!isSupportRequest(data)) throw new Error();
  return data;
}
export async function cancel(
  token: string,
  signal: AbortSignal,
  id: string,
  revision: number,
  key: string,
) {
  const data = await request(
    'requests/' + encodeURIComponent(id) + '/cancel',
    token,
    signal,
    { revision },
    key,
  );
  if (!isSupportRequest(data) || data.id !== id || data.state !== 'cancelled') throw new Error();
  return data;
}
export function supportError(err: unknown, writing = false) {
  if (err instanceof HttpError) {
    if (err.status === 401) return 'Tu sesión caducó. Vuelve a ingresar.';
    if (err.status === 403 || err.status === 404)
      return 'Acceso limitado. Revisa tu autorización y vuelve a Mis solicitudes.';
    if (err.status === 409)
      return 'Cambió el estado, la opción o la autorización. Vuelve a consultar antes de continuar.';
  }
  return writing
    ? 'No pudimos confirmar la operación. Revisa Mis solicitudes antes de volver a intentarlo.'
    : 'No pudimos consultar esta información. Comprueba tu conexión y vuelve a intentarlo.';
}
