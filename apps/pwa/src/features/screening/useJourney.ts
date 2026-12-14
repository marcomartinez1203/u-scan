import { useCallback, useEffect, useRef, useState } from 'react';
import type { Journey, JourneySession, JourneyStation } from '@u-scan/shared';
import { api } from '../../services/api';
import { HttpError } from '../../services/http-client';
import { stations } from './stations';

const path = 'v1/journey';
function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object';
}
function validStation(v: unknown): v is JourneyStation {
  return (
    object(v) &&
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    stations.some((s) => s.id === v.code) &&
    (v.state === 'pending' || v.state === 'in_progress' || v.state === 'completed')
  );
}
export function validSession(s: unknown): s is JourneySession {
  return (
    object(s) &&
    typeof s.id === 'string' &&
    typeof s.startedAt === 'string' &&
    Number.isFinite(Date.parse(s.startedAt)) &&
    ((s.state === 'open' && s.endedAt === null) ||
      ((s.state === 'completed' || s.state === 'stopped') &&
        typeof s.endedAt === 'string' &&
        Number.isFinite(Date.parse(s.endedAt))))
  );
}
function unpack(reply: unknown): Journey {
  if (!object(reply) || !object(reply.data)) throw new Error('Respuesta incompleta');
  const d = reply.data,
    s = d.session;
  if (
    typeof d.authorized !== 'boolean' ||
    !Array.isArray(d.stations) ||
    !d.stations.every(validStation) ||
    d.stations.length !== stations.length ||
    new Set(d.stations.map((x) => x.code)).size !== stations.length ||
    d.total !== stations.length ||
    typeof d.completed !== 'number' ||
    d.completed !== d.stations.filter((x) => x.state === 'completed').length
  )
    throw new Error('Recorrido inválido');
  if (
    (s !== null && (!d.authorized || !validSession(s))) ||
    (!s && d.stations.some((x) => x.state !== 'pending')) ||
    (s?.state === 'completed' && d.completed !== d.total)
  )
    throw new Error('Sesión inválida');
  return {
    authorized: d.authorized,
    session: s,
    stations: d.stations,
    total: d.total,
    completed: d.completed,
  };
}
function errorText(e: unknown) {
  if (e instanceof HttpError && e.status === 403)
    return 'Ya no tienes autorización para esta operación. Vuelve a consultar tu recorrido.';
  if (e instanceof HttpError && e.status === 409)
    return 'El estado de la sesión o su autorización ha cambiado. Vuelve a consultar el recorrido.';
  return 'No se pudo confirmar el estado con el servidor. Vuelve a consultar antes de repetir la operación.';
}
export async function readJourney(token: string, signal: AbortSignal, relative = '') {
  return unpack(
    await api.request(path + relative, { headers: { Authorization: 'Bearer ' + token }, signal }),
  );
}
export function useJourney(token: string) {
  const [data, setData] = useState<Journey>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const reading = useRef<AbortController | null>(null),
    writing = useRef<AbortController | null>(null);
  const refresh = useCallback(() => {
    reading.current?.abort();
    const controller = new AbortController();
    reading.current = controller;
    return readJourney(token, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setError('');
          return result;
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setData(undefined);
          setError(errorText(err));
        }
      });
  }, [token]);
  useEffect(() => {
    const sync = () => {
      if (!document.hidden && !writing.current) void refresh();
    };
    void refresh();
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    const clock = window.setInterval(sync, 30000);
    return () => {
      clearInterval(clock);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('focus', sync);
      reading.current?.abort();
      writing.current?.abort();
    };
  }, [refresh]);
  async function mutate(relative: string, method: 'POST' | 'PUT') {
    if (writing.current || !navigator.onLine) return;
    reading.current?.abort();
    const controller = new AbortController();
    writing.current = controller;
    setBusy(true);
    try {
      await api.request(path + '/sessions' + relative, {
        method,
        headers: { Authorization: 'Bearer ' + token },
        signal: controller.signal,
      });
      if (!controller.signal.aborted) return await refresh();
    } catch (err) {
      if (!controller.signal.aborted) {
        setData(undefined);
        setError(errorText(err));
      }
    } finally {
      writing.current = null;
      setBusy(false);
    }
  }
  return { data, error, busy, refresh, mutate };
}
