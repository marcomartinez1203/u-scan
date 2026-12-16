import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env';

let client: SupabaseClient | undefined;

// Evita solicitar un alta que genere correos si el proyecto aún exige confirmación.
export async function directSignupEnabled() {
  if (!env.supabase) return false;
  const response = await fetch(env.supabase.url + '/auth/v1/settings', {
    headers: { apikey: env.supabase.key },
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    credentials: 'omit',
    signal: AbortSignal.timeout(env.httpTimeoutMs),
  });
  if (!response.ok) return false;
  const settings = await response.json();
  return settings?.mailer_autoconfirm === true && settings.disable_signup === false;
}

export function getPublicSupabase() {
  if (!env.supabase) throw new Error('Falta la configuración pública de Supabase.');
  client ??= createClient(env.supabase.url, env.supabase.key, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      detectSessionInUrl: false,
      autoRefreshToken: true,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, cache: 'no-store', referrerPolicy: 'no-referrer' }),
    },
  });
  return client;
}
