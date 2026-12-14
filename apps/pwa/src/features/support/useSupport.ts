import { useEffect, useRef, useState } from 'react';
import { supportError } from './support-api';

export function refreshSupport() {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel('uscan-support');
  channel.postMessage('refresh');
  channel.close();
}

export function useSupport<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [data, setData] = useState<T>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [version, setVersion] = useState(0);
  const active = useRef<AbortController | null>(null);
  function reload() {
    setError('');
    setData(undefined);
    setVersion((n) => n + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void load(signal)
      .then((result) => {
        if (!signal.aborted) setData(result);
      })
      .catch((err: unknown) => {
        if (!signal.aborted) setError(supportError(err));
      });
    const channel =
      typeof BroadcastChannel === 'function' ? new BroadcastChannel('uscan-support') : null;
    if (channel) channel.onmessage = reload;
    const restore = () => {
      if (!document.hidden && !active.current) reload();
    };
    document.addEventListener('visibilitychange', restore);
    return () => {
      controller.abort();
      channel?.close();
      document.removeEventListener('visibilitychange', restore);
    };
  }, [load, version]);
  useEffect(() => () => active.current?.abort(), []);
  async function write<R>(save: (signal: AbortSignal) => Promise<R>, done: (value: R) => void) {
    if (active.current || !navigator.onLine) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    try {
      const result = await save(controller.signal);
      if (!controller.signal.aborted) done(result);
    } catch (err) {
      if (!controller.signal.aborted) {
        setData(undefined);
        setError(supportError(err, true));
      }
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return { data, error, busy, write, reload };
}
