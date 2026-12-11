import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageLayout } from '../../layouts/PageLayout';
import { getPublicSupabase } from '../../services/supabase';
import { useOnlineStatus } from '../../pwa/useOnlineStatus';
import { beginRecovery } from './recovery';

async function exchange() {
  const url = new URL(window.location.href);
  const code = url.searchParams.get('code'),
    flowId = url.searchParams.get('sb_flow_id');
  window.history.replaceState(window.history.state, '', url.pathname);
  if (!code || url.searchParams.has('error')) throw new Error('invalid_link');
  const auth = getPublicSupabase().auth;
  let recoveryId: string | undefined;
  const {
    data: { subscription },
  } = auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') recoveryId = session?.user.id;
  });
  try {
    const { data, error } = await auth.exchangeCodeForSession(
      code,
      flowId ? { flowId } : undefined,
    );
    if (error || !data.session) throw new Error('invalid_link');
    if (recoveryId === data.session.user.id) {
      beginRecovery(recoveryId);
      return '/auth/nueva-clave';
    }
    return '/auth/ingreso';
  } finally {
    subscription.unsubscribe();
  }
}
export function AuthCallback() {
  const online = useOnlineStatus(),
    nav = useNavigate();
  const pending = useRef<Promise<string> | null>(null),
    [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!online) return;
    let active = true;
    pending.current ??= exchange();
    void pending.current.then(
      (path) => {
        if (active) nav(path, { replace: true });
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [nav, online]);
  return (
    <PageLayout title="Verificar correo">
      <div className="auth-panel">
        <p role={failed ? 'alert' : 'status'}>
          {failed
            ? 'El enlace ha caducado, ya se usó o pertenece a otro navegador.'
            : online
              ? 'Verificando el enlace…'
              : 'Recupera la conexión para verificar este enlace.'}
        </p>
        {failed && (
          <>
            <Link to="/auth/ingreso">Ir al ingreso</Link>
            <Link to="/auth/recuperar">Solicitar recuperación</Link>
          </>
        )}
      </div>
    </PageLayout>
  );
}
