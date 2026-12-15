import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { ActivityAction, ActivityProgress, Presentation } from '@u-scan/shared';
import { HttpError } from '../../../services/http-client';
import { requestActivities } from './activity-api';

export function viewport() {
  return window.innerWidth < 600 ? 'compact' : window.innerWidth < 1024 ? 'medium' : 'wide';
}
export function useActivitySession(path: string, token: string) {
  const [rows, setRows] = useState<ActivityProgress[]>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const send = useCallback(
    async (action?: ActivityAction) => {
      if (pending.current) return;
      const controller = new AbortController();
      pending.current = controller;
      setBusy(true);
      try {
        const fresh = await requestActivities(
          path,
          token,
          controller.signal,
          action ? { ...action, key: crypto.randomUUID() } : undefined,
        );
        if (controller.signal.aborted) return;
        // El modelo de memoria solo vive en la fase de exposición, nunca en el plan recuperable.
        setRows(
          fresh.map((row) => {
            const saved = { ...row };
            delete saved.model;
            return saved;
          }),
        );
        setError('');
        return fresh;
      } catch (e) {
        if (!controller.signal.aborted) {
          setRows(undefined);
          setError(
            e instanceof HttpError && e.status === 403
              ? 'Revisa tu autorización antes de continuar.'
              : e instanceof HttpError && e.status === 503
                ? 'Las actividades no están disponibles en este momento.'
                : 'No se pudo confirmar el avance. Consulta el estado antes de continuar.',
          );
        }
      } finally {
        if (pending.current === controller) {
          pending.current = null;
          setBusy(false);
        }
      }
    },
    [path, token],
  );
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) void send();
    });
    return () => {
      controller.abort();
      pending.current?.abort();
      pending.current = null;
    };
  }, [send]);
  return { rows, send, error, busy };
}

export function useInterruption(
  code: string,
  item: number,
  onInterrupt: (action: ActivityAction) => void,
) {
  useEffect(() => {
    const leave = () => {
      if (document.hidden) onInterrupt({ code, item, kind: 'interrupt' });
    };
    document.addEventListener('visibilitychange', leave);
    return () => document.removeEventListener('visibilitychange', leave);
  }, [onInterrupt, code, item]);
}

// Los dos avisos del navegador pueden corresponder a una sola salida del ejercicio.
export function useAttemptInterruption(
  fields: Presentation & { code: string; item: number },
  act: (action: ActivityAction) => Promise<boolean>,
  hide: () => void,
  interrupted: boolean,
  busy: boolean,
) {
  const sent = useRef(false);
  const send = useEffectEvent(() => {
    if (busy || sent.current) return;
    sent.current = true;
    void act({ ...fields, kind: 'interrupt' });
  });
  const leave = useEffectEvent(() => {
    hide();
    // Iniciar fetch en el evento. Al cerrar puede no haber otro render.
    send();
  });
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) leave();
    };
    window.addEventListener('pagehide', leave);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', leave);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, []);
  // Si había una operación en curso, usar el intento que confirmó el servidor.
  useEffect(() => {
    if (interrupted && !busy) send();
  }, [interrupted, busy]);
}
