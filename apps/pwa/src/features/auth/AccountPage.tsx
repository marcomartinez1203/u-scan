import { useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { PageLayout } from '../../layouts/PageLayout';
import { Button } from '../../components/ui/Button';
import { GuideNote } from '../../components/common/GuideNote';
import { getPublicSupabase } from '../../services/supabase';
import { useAuth } from './context';
import { clearRecovery } from './recovery';

export function RequireAccount({
  student = false,
  children,
}: {
  student?: boolean;
  children: ReactNode;
}) {
  const { access, retry } = useAuth();
  const location = useLocation();
  if (access.status === 'guest' || access.status === 'expired')
    return (
      <Navigate
        to="/auth/ingreso"
        replace
        state={{ from: location.pathname + location.search, expired: access.status === 'expired' }}
      />
    );
  if (access.status === 'ready') {
    if (student && !access.permissions.student) return <Navigate to="/cuenta" replace />;
    return children;
  }
  return (
    <PageLayout title="Acceso a U-Scan">
      <div className="auth-panel" role="status">
        {access.status === 'offline'
          ? 'Necesitas conexión para verificar tu sesión.'
          : access.status === 'error'
            ? 'No se pudieron verificar tus permisos.'
            : 'Verificando tu sesión…'}
        {(access.status === 'offline' || access.status === 'error') && (
          <Link className="text-button" to="/orientacion" state={{ fromApp: true }}>
            Opciones de apoyo
          </Link>
        )}
        {access.status === 'error' && (
          <>
            <Button onClick={retry}>Reintentar</Button>
            <SignOut />
          </>
        )}
      </div>
    </PageLayout>
  );
}

export function SignOut() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function logout() {
    setBusy(true);
    setError('');
    try {
      const result = await getPublicSupabase().auth.signOut({ scope: 'local' });
      if (result.error) throw result.error;
      clearRecovery();
    } catch {
      setError('No se pudo cerrar la sesión. Comprueba la conexión y vuelve a intentarlo.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <Button onClick={() => void logout()} disabled={busy}>
        {busy ? 'Cerrando sesión…' : 'Cerrar sesión'}
      </Button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function AccountPage() {
  const { access } = useAuth();
  const { state } = useLocation();
  if (access.status !== 'ready') return null;
  const { student, advisor, coordinator } = access.permissions;
  return (
    <PageLayout title="Mi cuenta">
      <section className="auth-panel">
        {state?.updated === true && <p role="status">Tu contraseña se actualizó.</p>}
        <GuideNote title="Acceso institucional">
          {student
            ? 'Tu perfil de estudiante está vinculado.'
            : advisor || coordinator
              ? 'Tu cuenta tiene acceso institucional de Bienestar.'
              : 'Tu cuenta está confirmada. La Universidad debe vincular tu perfil para habilitar el recorrido.'}
        </GuideNote>
        {(advisor || coordinator) && (
          <p>
            Funciones asignadas:{' '}
            {[advisor && 'Acompañamiento', coordinator && 'Coordinación']
              .filter(Boolean)
              .join(' y ')}
            .
          </p>
        )}
        {(advisor || coordinator) && (
          <Link className="action-link" to="/institucional">
            Panel de Bienestar
          </Link>
        )}
        {student && (
          <Link className="action-link" to="/recorrido">
            Ir a mi recorrido
          </Link>
        )}
        <Link className="action-link" to="/perfil">
          Mi perfil estudiantil
        </Link>
        <Link className="action-link" to="/apoyo">
          Apoyo institucional
        </Link>
        <SignOut />
      </section>
    </PageLayout>
  );
}
