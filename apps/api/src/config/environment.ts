import { z } from 'zod';

const localOrigins =
  'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:4173,http://localhost:4173';
const origin = z.string().refine((value) => {
  try {
    const url = new URL(value);
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      url.origin === value &&
      !url.hostname.includes('*')
    );
  } catch {
    return false;
  }
});

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().trim().min(1).default('127.0.0.1'),
    PORT: z
      .string()
      .regex(/^\d+$/)
      .default('3000')
      .transform(Number)
      .pipe(z.int().min(1).max(65535)),
    CORS_ORIGINS: z.string().optional(),
  })
  .transform((config) => ({
    ...config,
    CORS_ORIGINS: (config.CORS_ORIGINS ?? (config.NODE_ENV === 'production' ? '' : localOrigins))
      .split(',')
      .map((value) => value.trim().replace(/\/$/, ''))
      .filter(Boolean),
  }))
  .pipe(
    z.object({
      NODE_ENV: z.enum(['development', 'test', 'production']),
      HOST: z.string(),
      PORT: z.number(),
      CORS_ORIGINS: z.array(origin),
    }),
  );

export function readEnvironment(input: NodeJS.ProcessEnv) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const keys = new Set(result.error.issues.map((issue) => issue.path[0]));
    throw new Error('Configuración inválida en ' + [...keys].join(', '));
  }
  return result.data;
}
export type Environment = ReturnType<typeof readEnvironment>;
