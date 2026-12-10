import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { PwaContext } from './context';

export function PwaProvider({ children }: { children: ReactNode }) {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>();
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [reloadAvailable, setReloadAvailable] = useState(false);
  const onNeedReload = useCallback(() => setReloadAvailable(true), []);
  const onRegisteredSW = useCallback(
    (_url: string, value: ServiceWorkerRegistration | undefined) => {
      setRegistration(value);
    },
    [],
  );
  const onRegisterError = useCallback(() => {
    setError(
      'No se pudo preparar el uso sin conexión. Puedes seguir usando la aplicación con conexión.',
    );
  }, []);
  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh, setNeedRefresh],
  } = useRegisterSW({ immediate: true, onRegisteredSW, onRegisterError, onNeedReload });

  useEffect(() => {
    if (!registration) return;
    const workers = new Set<ServiceWorker>();
    const reportWaiting = () => {
      if (registration.waiting && navigator.serviceWorker.controller) setNeedRefresh(true);
    };
    const watchInstalling = () => {
      const worker = registration.installing;
      if (worker && !workers.has(worker)) {
        workers.add(worker);
        worker.addEventListener('statechange', reportWaiting);
      }
    };
    const checkForUpdate = () => {
      if (!navigator.onLine || document.visibilityState !== 'visible') return;
      reportWaiting();
      // Una comprobación fallida no interrumpe el uso offline ni recarga la página.
      void registration
        .update()
        .then(reportWaiting)
        .catch(() => undefined);
    };
    registration.addEventListener('updatefound', watchInstalling);
    watchInstalling();
    reportWaiting();
    window.addEventListener('online', checkForUpdate);
    window.addEventListener('focus', checkForUpdate);
    document.addEventListener('visibilitychange', checkForUpdate);
    const timer = window.setInterval(checkForUpdate, 60 * 60 * 1000);
    return () => {
      clearInterval(timer);
      registration.removeEventListener('updatefound', watchInstalling);
      for (const worker of workers) worker.removeEventListener('statechange', reportWaiting);
      window.removeEventListener('online', checkForUpdate);
      window.removeEventListener('focus', checkForUpdate);
      document.removeEventListener('visibilitychange', checkForUpdate);
    };
  }, [registration, setNeedRefresh]);

  async function update() {
    setUpdating(true);
    setError('');
    try {
      const waiting = registration?.waiting;
      if (waiting) {
        // El usuario autoriza la activación; no dependemos de la heurística temporal de Workbox.
        await new Promise<void>((resolve, reject) => {
          const onControllerChange = () => {
            clearTimeout(timer);
            resolve();
          };
          const timer = window.setTimeout(() => {
            navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
            reject(new Error('La actualización no tomó el control a tiempo.'));
          }, 15000);
          navigator.serviceWorker.addEventListener('controllerchange', onControllerChange, {
            once: true,
          });
          waiting.postMessage({ type: 'SKIP_WAITING' });
        });
      }
      window.location.reload();
    } catch {
      setError('No se pudo aplicar la actualización. Inténtalo de nuevo cuando tengas conexión.');
    } finally {
      setUpdating(false);
    }
  }

  return (
    <PwaContext.Provider
      value={{
        offlineReady,
        needRefresh: needRefresh || reloadAvailable,
        updating,
        error,
        update,
        dismissUpdate: () => {
          setNeedRefresh(false);
          setReloadAvailable(false);
        },
      }}
    >
      {children}
    </PwaContext.Provider>
  );
}
