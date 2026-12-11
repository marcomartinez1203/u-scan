import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env';

let client: SupabaseClient | undefined;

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
