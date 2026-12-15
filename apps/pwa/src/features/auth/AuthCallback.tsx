import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageLayout } from '../../layouts/PageLayout';
import { getPublicSupabase } from '../../services/supabase';
import { useOnlineStatus } from '../../pwa/useOnlineStatus';
import { beginRecovery } from './recovery';

function linkError(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
  switch (code) {
    case 'otp_expired':
    case 'flow_state_expired':
      return 'El enlace venció o ya se usó. Si confirmabas tu correo, prueba iniciar sesión antes de pedir otro enlace.';
    case 'pkce_code_verifier_not_found':
    case 'bad_code_verifier':
      return 'Este navegador no pudo vincular el enlace con tu solicitud. Abre el correo más reciente en el mismo navegador y dispositivo donde lo pediste.';
    case 'missing_code':
      return 'Falta el código de verificación. Abre el enlace completo del correo más reciente.';
    default:
      return 'No pudimos verificar el enlace. Comprueba tu conexión y solicita otro si lo necesitas.';
  }
}

async function exchange() {
  const url = new URL(window.location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const code = url.searchParams.get('code'),
    flowId = url.searchParams.get('sb_flow_id');
  window.history.replaceState(window.history.state, '', url.pathname);
  const errorCode = url.searchParams.get('error_code') ?? fragment.get('error_code');
  if (errorCode || url.searchParams.has('error') || fragment.has('error')) {
    throw Object.assign(new Error('invalid_link'), { code: errorCode });
  }
  if (!code) throw Object.assign(new Error('invalid_link'), { code: 'missing_code' });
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
    if (error) throw error;
    if (!data.session) throw new Error('invalid_link');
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
    [failure, setFailure] = useState('');
  useEffect(() => {
    if (!online) return;
    let active = true;
    pending.current ??= exchange();
    void pending.current.then(
      (path) => {
        if (active) nav(path, { replace: true });
      },
      (error: unknown) => {
        if (active) setFailure(linkError(error));
      },
    );
    return () => {
      active = false;
    };
  }, [nav, online]);
  return (
    <PageLayout title="Verificar correo">
      <div className="auth-panel">
        <p role={failure ? 'alert' : 'status'}>
          {failure ||
            (online
              ? 'Verificando el enlace…'
              : 'Recupera la conexión para verificar este enlace.')}
        </p>
        {failure && (
          <div className="auth-links">
            <Link to="/auth/ingreso">Iniciar sesión</Link>
            <Link to="/auth/reenviar">Reenviar confirmación</Link>
            <Link to="/auth/recuperar">Recuperar contraseña</Link>
          </div>
        )}
      </div>
    </PageLayout>
  );
}
