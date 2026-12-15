import type { ActivityAction, ActivityProgress } from '@u-scan/shared';
import { api } from '../../../services/api';
import { HttpError } from '../../../services/http-client';
import {
  clearInterruption,
  readInterruption,
  rememberInterruption,
} from '../../../services/pending-interruption';

type Command = ActivityAction & { key: string };

export async function requestActivities(
  path: string,
  token: string,
  signal: AbortSignal,
  command?: Command,
): Promise<ActivityProgress[]> {
  // El desmontaje cancela la lectura de la respuesta, pero no el aviso de salida.
  const leaving = command?.kind === 'interrupt' && 'attempt' in command;
  const marker =
    leaving && command.attempt ? [command.attempt, command.key, command.layout].join('|') : null;
  if (marker) rememberInterruption(marker);
  const reply = await api.request(path, {
    ...(leaving ? { keepalive: true } : { signal }),
    headers: { Authorization: 'Bearer ' + token },
    ...(command ? { method: 'POST' as const, body: command } : {}),
  });
  if (
    !reply ||
    typeof reply !== 'object' ||
    !('data' in reply) ||
    !Array.isArray(reply.data) ||
    !reply.data.length
  )
    throw new Error('Sin plan');
  const rows: ActivityProgress[] = reply.data;
  if (
    rows.some(
      (r) =>
        !r ||
        typeof r.code !== 'string' ||
        !['active', 'paused', 'pending', 'interrupted', 'completed', 'skipped'].includes(r.state) ||
        ![r.total, r.answered, r.done].every(Number.isSafeInteger) ||
        r.total < 1 ||
        r.answered < 0 ||
        r.done < r.answered ||
        r.done > r.total ||
        typeof r.closed !== 'boolean' ||
        r.closed !== rows[0]?.closed,
    ) ||
    new Set(rows.map((r) => r.code)).size !== rows.length
  )
    throw new Error('Estado inválido');
  if (signal.aborted) return rows;
  if (command) {
    if (marker) clearInterruption(marker);
    return rows;
  }
  const saved = readInterruption();
  if (!saved) return rows;

  // Una recarga puede adelantarse al POST keepalive. El mismo UUID y la misma
  // presentación permiten a la RPC reconocer el reenvío sin otro evento.
  const [attempt, key, layout] = saved.split('|');
  const row = rows.find((r) => r.attempt === attempt);
  if (!row) return rows;
  if (
    row.closed ||
    row.state !== 'active' ||
    !row.attempt ||
    !key ||
    !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(key) ||
    !layout ||
    !/^(compact|medium|wide)\.(grid|linear)\.(base|large)\.(standard|contrast)$/.test(layout)
  ) {
    clearInterruption(saved);
    return rows;
  }
  try {
    return await requestActivities(path, token, signal, {
      kind: 'interrupt',
      key,
      attempt: row.attempt,
      code: row.code,
      item: row.done + 1,
      layout,
    });
  } catch (error) {
    if (error instanceof HttpError && error.status && [400, 403, 404, 409].includes(error.status))
      clearInterruption(saved);
    throw error;
  }
}
