import { useCallback, useEffect, useRef } from 'react';

export function useResponseTimer(exercise: string, suspended: boolean) {
  const time = useRef({ sum: 0, start: null as number | null });
  useEffect(() => {
    time.current = { sum: 0, start: null };
  }, [exercise]);
  const elapsed = useCallback(() => {
    const { sum, start } = time.current;
    return Math.round(sum + (start === null ? 0 : performance.now() - start));
  }, []);
  useEffect(() => {
    const stop = () => {
      const t = time.current;
      if (t.start !== null) {
        t.sum += performance.now() - t.start;
        t.start = null;
      }
    };
    const sync = () => {
      if (document.hidden || suspended) stop();
      else time.current.start ??= performance.now();
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [exercise, suspended]);
  return elapsed;
}
