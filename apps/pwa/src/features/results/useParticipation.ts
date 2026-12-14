import { useEffect, useState } from 'react';
import type { Availability, Participation, StationCode } from '@u-scan/shared';
import { HttpError } from '../../services/http-client';
import { fetchResults } from './results-api';

type Result = Availability | Participation | { state: 'error' | 'expired' | 'unavailable' };
export function useParticipation(token: string, id?: string, station?: StationCode) {
  const [result, setResult] = useState<Result>();
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let controller: AbortController | undefined;
    const hide = () => {
      controller?.abort();
      setResult(undefined);
    };
    const load = async () => {
      controller?.abort();
      if (document.hidden || !navigator.onLine) {
        hide();
        return;
      }
      controller = new AbortController();
      const { signal } = controller;
      try {
        const data = await fetchResults(token, signal, id, station);
        if (!signal.aborted) setResult(data);
      } catch (error) {
        if (signal.aborted) return;
        const status = error instanceof HttpError ? error.status : undefined;
        if (status === 403 && id) {
          hide();
          if (!document.hidden) {
            const retry = new AbortController();
            controller = retry;
            const check = await fetchResults(token, retry.signal).catch(() => null);
            if (!retry.signal.aborted)
              setResult({
                state:
                  check && 'state' in check && check.state === 'withdrawn'
                    ? 'withdrawn'
                    : 'consent_required',
                publication: 'not_enabled',
              });
          }
          return;
        }
        setResult({ state: status === 401 ? 'expired' : status === 404 ? 'unavailable' : 'error' });
      }
    };
    const refresh = () => void load();
    const visibility = () => (document.hidden ? hide() : refresh());
    const channel =
      typeof BroadcastChannel === 'function' ? new BroadcastChannel('uscan-consent') : null;
    if (channel)
      channel.onmessage = () => {
        hide();
        refresh();
      };
    void load();
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('offline', hide);
    return () => {
      controller?.abort();
      window.clearInterval(timer);
      channel?.close();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('offline', hide);
    };
  }, [token, id, station, revision]);
  return {
    result,
    retry: () => {
      setResult(undefined);
      setRevision((n) => n + 1);
    },
  };
}
