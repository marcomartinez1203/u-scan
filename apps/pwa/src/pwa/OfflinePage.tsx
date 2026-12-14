import { Link } from 'react-router-dom';
import { PageLayout } from '../layouts/PageLayout';
import { useOnlineStatus } from './useOnlineStatus';

export function OfflinePage() {
  const online = useOnlineStatus();
  return (
    <PageLayout title={online ? 'Contenido sin conexión' : 'Estás sin conexión'}>
      <p>
        Puedes abrir la pantalla pública de verificación que se guardó en este dispositivo. Las
        funciones que necesiten conexión no están disponibles sin internet.
      </p>
      <p>
        Al recuperar la conexión, podrás volver al inicio. No se guardan datos personales ni
        resultados en esta caché.
      </p>
      <div className="pwa-actions">
        <Link className="text-button" to="/orientacion" state={{ fromApp: true }}>
          Opciones de apoyo
        </Link>
        <Link className="action-link" to="/verification">
          Abrir pantalla disponible
        </Link>
        <Link className="action-link" to="/">
          Volver al inicio
        </Link>
      </div>
    </PageLayout>
  );
}
