import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { PageLayout } from '../../layouts/PageLayout';
import { TukiMascot } from '../../components/common/TukiMascot';
import { Button } from '../../components/ui/Button';
import { useOnlineStatus } from '../../pwa/useOnlineStatus';
import { env } from '../../config/env';
import { getPublicSupabase } from '../../services/supabase';
import { useAuth } from './context';
import { recoveryUser, clearRecovery } from './recovery';
import { SignOut } from './AccountPage';
import './auth.css';

type Mode = 'login' | 'register' | 'resend' | 'forgot' | 'reset';
const copy = {
  login: ['Iniciar sesión', 'Entra con el correo de tu cuenta de U-Scan.', 'Iniciar sesión'],
  register: [
    'Crear cuenta',
    'La Universidad vincula tu perfil de estudiante por separado.',
    'Crear cuenta',
  ],
  resend: [
    'Reenviar confirmación',
    'Escribe el correo con el que te registraste. Si ya lo confirmaste, puedes iniciar sesión.',
    'Enviar nuevo enlace',
  ],
  forgot: [
    'Recuperar contraseña',
    'Te enviaremos las instrucciones al correo de tu cuenta.',
    'Enviar instrucciones',
  ],
  reset: [
    'Nueva contraseña',
    'Elige una contraseña para tus próximos ingresos.',
    'Guardar contraseña',
  ],
} as const;
function authError(code?: string) {
  switch (code) {
    case 'invalid_credentials':
      return 'El correo o la contraseña son incorrectos.';
    case 'email_not_confirmed':
      return 'Confirma tu correo antes de iniciar sesión.';
    case 'weak_password':
      return 'Elige una contraseña más segura y vuelve a intentarlo.';
    case 'same_password':
      return 'Elige una contraseña diferente de la anterior.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Has hecho varios intentos. Espera un momento antes de repetir.';
    case 'signup_disabled':
      return 'El registro está deshabilitado en este momento.';
    default:
      return 'No se pudo completar la solicitud. Comprueba la conexión y vuelve a intentarlo.';
  }
}
export function AuthForm({ mode }: { mode: Mode }) {
  const { session, access, retry } = useAuth();
  const online = useOnlineStatus();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const location = useLocation();
  const [updated, setUpdated] = useState(false);
  const state = location.state as { from?: unknown; expired?: boolean; updated?: boolean } | null;
  const [title, intro, action] = copy[mode];
  const needsEmail = mode !== 'reset',
    needsPassword = mode !== 'forgot' && mode !== 'resend',
    newPassword = mode === 'register' || mode === 'reset';
  if (updated) return <Navigate to="/cuenta" replace state={{ updated: true }} />;
  if (mode === 'reset' && session !== undefined && (!session || recoveryUser() !== session.user.id))
    return <Navigate to="/auth/recuperar" replace />;
  if ((mode === 'login' || mode === 'register') && access.status === 'ready') {
    const target =
      typeof state?.from === 'string' &&
      /^(?:\/institucional(?:\/(?:solicitudes|estudiantes|seguimiento|reportes))?|\/cuenta|\/perfil|\/identificacion|\/autorizaciones|\/apoyo\/(?:opciones|solicitudes|historial)|\/recorrido(?:\?estacion=(?:visual|auditory|cognitive|technological))?)$/.test(
        state.from,
      )
        ? state.from
        : '/recorrido';
    return (
      <Navigate
        to={!access.permissions.student && target.startsWith('/recorrido') ? '/cuenta' : target}
        replace
      />
    );
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !online) return;
    const form = e.currentTarget;
    const fields = new FormData(form);
    const email = String(fields.get('email') ?? '').trim(),
      password = String(fields.get('password') ?? '');
    if (newPassword && password !== fields.get('repeat')) {
      const repeat = form.elements.namedItem('repeat') as HTMLInputElement;
      repeat.setCustomValidity('Las contraseñas deben coincidir.');
      repeat.reportValidity();
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const auth = getPublicSupabase().auth;
      const callback = window.location.origin + '/auth/confirmar';
      if (mode === 'login') {
        const result = await auth.signInWithPassword({ email, password });
        if (result.error) throw result.error;
        form.reset();
      } else if (mode === 'register') {
        const result = await auth.signUp({
          email,
          password,
          options: { emailRedirectTo: callback },
        });
        if (result.error) throw result.error;
        form.reset();
        if (!result.data.session)
          setNotice('Revisa tu correo para confirmar la cuenta. Abre el enlace en este navegador.');
      } else if (mode === 'resend') {
        const { error } = await auth.resend({
          type: 'signup',
          email,
          options: { emailRedirectTo: callback },
        });
        if (error && error.code !== 'user_not_found' && error.code !== 'email_exists') throw error;
        form.reset();
        setNotice(
          'Si tu cuenta está pendiente de confirmación, recibirás un correo. Abre solo el enlace más reciente en este mismo navegador y dispositivo.',
        );
      } else if (mode === 'forgot') {
        const result = await auth.resetPasswordForEmail(email, { redirectTo: callback });
        if (result.error) throw result.error;
        form.reset();
        setNotice(
          'Si hay una cuenta para ese correo, recibirás un enlace. Ábrelo en este navegador.',
        );
      } else {
        const result = await auth.updateUser({ password });
        if (result.error) throw result.error;
        clearRecovery();
        form.reset();
        setUpdated(true);
      }
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : undefined;
      // Mantener la misma respuesta pública al registrar una dirección conocida.
      if (mode === 'register' && code === 'user_already_exists') {
        form.reset();
        setNotice('Revisa tu correo para confirmar la cuenta. Abre el enlace en este navegador.');
      } else setError(authError(code));
    } finally {
      setBusy(false);
    }
  }
  return (
    <PageLayout title={title} customHeading>
      <section className="auth-panel auth-form">
        <div className="auth-heading">
          <div>
            <h1 id="page-title" tabIndex={-1}>
              {title}
            </h1>
            <p>{intro}</p>
          </div>
          <TukiMascot decorative />
        </div>
        {state?.expired && mode === 'login' && (
          <p role="status">Tu sesión ha caducado. Vuelve a identificarte.</p>
        )}
        {!online && <p role="status">Necesitas conexión para continuar.</p>}
        {!env.supabase && <p role="alert">El servicio de cuentas aún no está configurado.</p>}
        {notice ? (
          <p role="status" className="auth-notice">
            {notice}
          </p>
        ) : session &&
          mode !== 'reset' &&
          mode !== 'forgot' &&
          (access.status === 'loading' || access.status === 'error') ? (
          <div role="status">
            {access.status === 'loading'
              ? 'Verificando tus permisos…'
              : 'No se pudieron verificar tus permisos.'}
            {access.status === 'error' && (
              <>
                <Button onClick={retry}>Reintentar</Button>
                <SignOut />
              </>
            )}
          </div>
        ) : (
          <form
            onSubmit={submit}
            aria-busy={busy}
            onInput={(event) => {
              const repeat = event.currentTarget.elements.namedItem('repeat');
              if (repeat instanceof HTMLInputElement) repeat.setCustomValidity('');
            }}
          >
            {needsEmail && (
              <label>
                Correo electrónico
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={254}
                />
              </label>
            )}
            {needsPassword && (
              <label>
                {newPassword ? 'Nueva contraseña' : 'Contraseña'}
                <input
                  name="password"
                  type="password"
                  required
                  minLength={newPassword ? 8 : 1}
                  autoComplete={newPassword ? 'new-password' : 'current-password'}
                  aria-describedby={newPassword ? 'password-help' : undefined}
                />
              </label>
            )}
            {newPassword && (
              <>
                <small id="password-help">Usa al menos 8 caracteres.</small>
                <label>
                  Repetir contraseña
                  <input name="repeat" type="password" required autoComplete="new-password" />
                </label>
              </>
            )}
            {error && (
              <p role="alert" className="auth-error">
                {error}
              </p>
            )}
            <Button
              type="submit"
              disabled={busy || !online || !env.supabase || (mode === 'reset' && !session)}
            >
              {busy ? 'Un momento…' : action}
            </Button>
          </form>
        )}
        <div className="auth-links">
          {(mode === 'login' || (mode === 'register' && notice)) && (
            <Link to="/auth/reenviar">Reenviar confirmación</Link>
          )}
          {mode === 'login' ? (
            <>
              <Link to="/auth/registro">Crear cuenta</Link>
              <Link to="/auth/recuperar">Olvidé mi contraseña</Link>
            </>
          ) : (
            <Link to="/auth/ingreso">Volver al ingreso</Link>
          )}
        </div>
      </section>
    </PageLayout>
  );
}
