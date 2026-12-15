import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { env } from '../../config/env';
import { api } from '../../services/api';
import { HttpError } from '../../services/http-client';
import { getPublicSupabase } from '../../services/supabase';
import { useOnlineStatus } from '../../pwa/useOnlineStatus';
import { AuthContext, type Access, type Permissions } from './context';
import { clearRecovery } from './recovery';
import { clearInterruption } from '../../services/pending-interruption';

function readPermissions(body: unknown): Permissions {
  if (!body || typeof body !== 'object' || !('data' in body)) throw new Error('Respuesta inválida');
  const data = body.data;
  if (
    !data ||
    typeof data !== 'object' ||
    !('student' in data) ||
    typeof data.student !== 'boolean' ||
    !('advisor' in data) ||
    typeof data.advisor !== 'boolean' ||
    !('coordinator' in data) ||
    typeof data.coordinator !== 'boolean'
  )
    throw new Error('Permisos inválidos');
  return { student: data.student, advisor: data.advisor, coordinator: data.coordinator };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(
    env.supabase ? undefined : null,
  );
  const [attempt, setAttempt] = useState(0);
  const [expiredToken, setExpiredToken] = useState<string>();
  const [checked, setChecked] = useState<{ token: string; attempt: number; access: Access } | null>(
    null,
  );
  const online = useOnlineStatus();
  useEffect(() => {
    if (!env.supabase) return;
    const { data } = getPublicSupabase().auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') clearRecovery();
      if (!next) clearInterruption();
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session?.expires_at) return;
    const timer = window.setTimeout(
      () => setExpiredToken(session.access_token),
      Math.max(0, session.expires_at * 1000 - Date.now()) + 20,
    );
    return () => clearTimeout(timer);
  }, [session]);
  useEffect(() => {
    const refresh = () => setAttempt((n) => n + 1);
    window.addEventListener('online', refresh);
    return () => {
      window.removeEventListener('online', refresh);
    };
  }, []);
  const token = session?.access_token;
  useEffect(() => {
    if (!token || !online) return;
    const controller = new AbortController();
    void api
      .request('v1/auth/access', {
        headers: { Authorization: 'Bearer ' + token },
        signal: controller.signal,
      })
      .then((body) => ({ status: 'ready', permissions: readPermissions(body) }) as Access)
      .catch((err: unknown): Access => ({
        status: err instanceof HttpError && err.status === 401 ? 'expired' : 'error',
      }))
      .then((access) => {
        if (!controller.signal.aborted) setChecked({ token, attempt, access });
      });
    return () => controller.abort();
  }, [token, online, attempt]);
  let access: Access = { status: 'loading' };
  if (!online) access = { status: 'offline' };
  else if (session === null) access = { status: 'guest' };
  else if (token && token === expiredToken) access = { status: 'expired' };
  else if (checked && checked.token === token && checked.attempt === attempt)
    access = checked.access;
  return (
    <AuthContext.Provider value={{ session, access, retry: () => setAttempt((n) => n + 1) }}>
      {children}
    </AuthContext.Provider>
  );
}
