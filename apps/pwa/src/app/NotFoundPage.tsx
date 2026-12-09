import { Link } from 'react-router-dom';
import { PageLayout } from '../layouts/PageLayout';

export function NotFoundPage() {
  return (
    <PageLayout title="Página no encontrada">
      <p>La dirección que abriste no corresponde a una página disponible.</p>
      <Link className="action-link" to="/">
        Volver al inicio
      </Link>
    </PageLayout>
  );
}
