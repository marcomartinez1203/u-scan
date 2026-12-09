import { Link } from 'react-router-dom';
import { PageLayout } from '../layouts/PageLayout';

export function NavigationCheckPage() {
  return (
    <PageLayout title="Verificación de navegación">
      <p>La segunda ruta se ha abierto correctamente.</p>
      <p>
        Puedes recargar esta página, usar el botón Atrás del navegador o volver al inicio con el
        siguiente enlace.
      </p>
      <Link className="action-link" to="/">
        Volver al inicio
      </Link>
    </PageLayout>
  );
}
