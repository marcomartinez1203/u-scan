import type {
  ConsentDecision,
  ConsentDocument,
  ConsentHistory,
  ConsentItem,
  ConsentPurpose,
  ConsentReceipt,
} from '@u-scan/shared';
import { api } from '../../services/api';
import { HttpError } from '../../services/http-client';

const base = 'v1/consents';
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}
const isDate = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const isPurpose = (value: unknown) => value === 'screening' || value === 'support';
function validDocument(value: unknown): value is ConsentDocument {
  return (
    record(value) &&
    typeof value.id === 'string' &&
    isPurpose(value.purpose) &&
    typeof value.version === 'number' &&
    Number.isInteger(value.version) &&
    value.version > 0 &&
    typeof value.body === 'string' &&
    value.body.trim() !== '' &&
    isDate(value.effectiveAt)
  );
}
function validReceipt(value: unknown): value is ConsentReceipt {
  return (
    record(value) &&
    typeof value.id === 'string' &&
    (value.decision === 'accepted' || value.decision === 'declined') &&
    isDate(value.decidedAt) &&
    (value.withdrawnAt === null || isDate(value.withdrawnAt)) &&
    validDocument(value.document)
  );
}
function validItem(value: unknown): value is ConsentItem {
  if (!record(value) || !isPurpose(value.purpose)) return false;
  if (value.document === null) return value.latest === null;
  return (
    validDocument(value.document) &&
    value.document.purpose === value.purpose &&
    (value.latest === null ||
      (validReceipt(value.latest) &&
        value.latest.document.id === value.document.id &&
        value.latest.document.purpose === value.purpose))
  );
}
async function read(path: string, token: string, signal: AbortSignal) {
  const reply = await api.request(base + path, {
    headers: { Authorization: 'Bearer ' + token },
    signal,
  });
  if (!reply || typeof reply !== 'object' || !('data' in reply))
    throw new Error('Respuesta incompleta');
  return reply.data;
}
export async function readConsents(token: string, signal: AbortSignal): Promise<ConsentItem[]> {
  const data = await read('', token, signal);
  if (
    !Array.isArray(data) ||
    data.length !== 2 ||
    !data.every(validItem) ||
    new Set(data.map((item) => item.purpose)).size !== 2
  )
    throw new Error('Documentos inválidos');
  return data;
}
export async function readHistory(
  offset: number,
  token: string,
  signal: AbortSignal,
): Promise<ConsentHistory> {
  const data = await read('/history?offset=' + offset, token, signal);
  if (
    !record(data) ||
    !Array.isArray(data.entries) ||
    !data.entries.every(validReceipt) ||
    !(
      data.next === null ||
      (typeof data.next === 'number' && Number.isSafeInteger(data.next) && data.next > offset)
    )
  )
    throw new Error('Historial inválido');
  return { entries: data.entries, next: data.next };
}
export type Change =
  | { kind: 'withdraw'; purpose: ConsentPurpose; id: string; version: number }
  | { kind: ConsentDecision; purpose: ConsentPurpose; id: string; version: number };
export async function saveChange(change: Change, token: string, signal: AbortSignal) {
  const withdrawal = change.kind === 'withdraw';
  const reply = await api.request(
    base + (withdrawal ? '/withdrawals' : '/' + change.purpose + '/decisions'),
    {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
      signal,
      body: withdrawal ? { consentId: change.id } : { versionId: change.id, decision: change.kind },
    },
  );
  if (
    withdrawal
      ? reply !== undefined
      : !(record(reply) && record(reply.data) && typeof reply.data.id === 'string')
  )
    throw new Error('Confirmación incompleta');
}
export async function checkScreening(token: string, signal: AbortSignal) {
  const reply = await api.request(base + '/screening/access', {
    headers: { Authorization: 'Bearer ' + token },
    signal,
  });
  if (reply !== undefined) throw new Error('Permiso sin confirmar');
}
export function message(error: unknown) {
  if (error instanceof HttpError) {
    if (error.status === 409)
      return 'La versión o el estado cambió. Revisa el documento vigente antes de decidir.';
    if (error.status === 403)
      return 'La autorización ya no está disponible para esta operación. Consulta el estado actual.';
    if (error.status === 401) return 'La sesión ha caducado. Vuelve a ingresar.';
  }
  return 'No se pudo confirmar el estado. Comprueba tu conexión y vuelve a consultar antes de repetir la operación.';
}
