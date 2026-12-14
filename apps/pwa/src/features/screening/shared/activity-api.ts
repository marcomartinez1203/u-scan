import type { ActivityAction, ActivityProgress } from '@u-scan/shared';
import { api } from '../../../services/api';

export async function requestActivities(
  path: string,
  token: string,
  signal: AbortSignal,
  command?: ActivityAction & { key: string },
) {
  const reply = await api.request(path, {
    signal,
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
  return rows;
}
