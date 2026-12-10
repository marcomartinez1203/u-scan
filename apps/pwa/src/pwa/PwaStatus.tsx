import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { usePwa } from './context';
import { useOnlineStatus } from './useOnlineStatus';

export function PwaStatus() {
  const online = useOnlineStatus();
  const { offlineReady, needRefresh, updating, error, update, dismissUpdate } = usePwa();

  return (
    <aside className="pwa-status" aria-label="Estado de la aplicación">
      <div aria-live="polite" aria-atomic="true">
        {!online ? (
          <p>
            Sin conexión. Solo está disponible el contenido público guardado en este dispositivo.
          </p>
        ) : offlineReady ? (
          <p>La aplicación está lista para usarse sin conexión.</p>
        ) : null}
        {needRefresh && <p>Hay una nueva versión de U-Scan disponible.</p>}
        {error && <p>{error}</p>}
      </div>
      {needRefresh && (
        <div className="pwa-actions">
          <Button disabled={updating || !online} onClick={() => void update()}>
            {updating ? 'Actualizando…' : 'Actualizar ahora'}
          </Button>
          <Button disabled={updating} onClick={dismissUpdate}>
            Más tarde
          </Button>
        </div>
      )}
      {!online && (
        <Link className="action-link" to="/offline">
          Opciones sin conexión
        </Link>
      )}
    </aside>
  );
}
