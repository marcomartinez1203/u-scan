import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '../types/database.generated.js';

const project = z.object({
  SUPABASE_URL: z
    .string()
    .trim()
    .pipe(z.url())
    .refine((value) => {
      if (!URL.canParse(value)) return false;
      const url = new URL(value);
      return url.protocol === 'https:' && value.replace(/\/$/, '') === url.origin;
    }),
  SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .trim()
    .regex(/^sb_publishable_[A-Za-z0-9_-]+$/),
});

export function readProject(input: NodeJS.ProcessEnv) {
  const result = project.safeParse(input);
  if (!result.success)
    throw new Error('Revisa SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY en el entorno del servidor.');
  return {
    url: result.data.SUPABASE_URL.replace(/\/$/, ''),
    key: result.data.SUPABASE_PUBLISHABLE_KEY,
  };
}

export function serverClient(config: ReturnType<typeof readProject>, token?: string) {
  return createClient<Database>(config.url, config.key, {
    ...(token && { accessToken: async () => token }),
    auth: { persistSession: false, detectSessionInUrl: false, autoRefreshToken: false },
  });
}
