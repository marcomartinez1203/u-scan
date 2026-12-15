import { useEffect, useState } from 'react';
import {
  staffPaths,
  validAdvisors,
  validCases,
  validDetail,
  validSummary,
  validAck,
  type StaffRole,
  type StaffAction,
  type StaffView,
  type CommandBody,
  type CaseFilters,
  type OperationalSummary,
  type CaseList,
  type CaseDetail,
} from '@u-scan/shared';
import { api } from '../../services/api';
import { HttpError } from '../../services/http-client';

export type Scope = { role: StaffRole; token: string };
type Views = {
  summary: OperationalSummary;
  queue: CaseList;
  students: CaseList;
  student: CaseDetail;
  detail: CaseDetail;
  advisors: string[];
};
async function post(
  { token, role }: Scope,
  path: StaffView | StaffAction,
  input: CaseFilters | CommandBody,
  signal: AbortSignal,
  key?: string,
) {
  const response = await api.request('v1/institutional/' + staffPaths[path], {
    method: 'POST',
    signal,
    headers: { Authorization: 'Bearer ' + token, ...(key ? { 'Idempotency-Key': key } : {}) },
    body: { role, ...input },
  });
  if (!response || typeof response !== 'object' || !('data' in response)) throw new Error();
  return response.data;
}
export async function submit(
  scope: Scope,
  action: StaffAction,
  input: CommandBody,
  signal: AbortSignal,
  key: string,
) {
  const ack = await post(scope, action, input, signal, key);
  if (!validAck(ack) || ack.id !== input.id) throw new Error();
}
export function message(err: unknown) {
  if (err instanceof HttpError) {
    if (err.status === 401) return 'Tu sesión caducó. Vuelve a ingresar.';
    if (err.status === 403 || err.status === 404)
      return 'Acceso restringido. Revisa tus permisos y la asignación vigente.';
    if (err.status === 409)
      return 'La solicitud cambió. Comprueba el estado actual antes de continuar.';
    if (err.status === 400) return 'Revisa la referencia de solicitud y el intervalo de fechas.';
  }
  return 'No se pudo verificar la información. Revisa la conexión e inténtalo de nuevo.';
}
async function read<V extends StaffView>(
  scope: Scope,
  view: V,
  input: CaseFilters,
  signal: AbortSignal,
) {
  const data = await post(scope, view, input, signal);
  const valid =
    view === 'summary'
      ? validSummary(data)
      : view === 'advisors'
        ? validAdvisors(data)
        : view === 'queue' || view === 'students'
          ? validCases(data, scope.role)
          : validDetail(data, scope.role) && input.id === data.id;
  if (!valid) throw new Error();
  return data as Views[V];
}
const empty = {};
export function usePanel<V extends StaffView>(
  { role, token }: Scope,
  view: V,
  input: CaseFilters = empty,
) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<{
    input: CaseFilters;
    version: number;
    data?: Views[V];
    error?: string;
  }>();
  useEffect(() => {
    let current: AbortController | undefined;
    async function refresh() {
      current?.abort();
      if (document.hidden) {
        setState(undefined);
        return;
      }
      const { signal } = (current = new AbortController());
      try {
        const data = await read({ role, token }, view, input, signal);
        if (!signal.aborted) setState({ input, version, data });
      } catch (e) {
        if (!signal.aborted) setState({ input, version, error: message(e) });
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      current?.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [token, role, view, input, version]);
  const result = state?.input === input && state.version === version ? state : undefined;
  return { data: result?.data, error: result?.error, reload: () => setVersion((n) => n + 1) };
}
