import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env';

let client: SupabaseClient | undefined;

export function getPublicSupabase() {
  if (!env.supabase) throw new Error('Falta la configuración pública de Supabase.');
  client ??= createClient(env.supabase.url, env.supabase.key, {
    auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false },
  });
  return client;
}
