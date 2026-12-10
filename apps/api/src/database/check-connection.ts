import postgres from 'postgres';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { readProject } from './supabase.js';

async function checkAuth() {
  const config = readProject(process.env);
  const response = await fetch(config.url + '/auth/v1/settings', {
    headers: { apikey: config.key },
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
    redirect: 'error',
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const settings = await response.json();
  if (!z.object({ disable_signup: z.boolean() }).safeParse(settings).success)
    throw new Error('Respuesta inesperada');
}

async function checkPostgres() {
  const value = process.env.DATABASE_URL;
  if (!value) throw new Error('Falta DATABASE_URL');
  const url = new URL(value);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.hostname ||
    !url.username ||
    !url.password
  ) {
    throw new Error('DATABASE_URL inválida');
  }
  const sql = postgres(value, {
    max: 1,
    connect_timeout: 8,
    prepare: false,
    ssl: {
      rejectUnauthorized: true,
      ...(process.env.DATABASE_CA_FILE && {
        ca: await readFile(process.env.DATABASE_CA_FILE, 'utf8'),
      }),
    },
    connection: { statement_timeout: 5000, default_transaction_read_only: true },
  });
  try {
    const [row] = await sql`select 1::integer as ok`;
    if (row?.ok !== 1) throw new Error('Respuesta inesperada');
  } finally {
    await sql.end({ timeout: 1 });
  }
}

for (const [label, check] of [
  ['Supabase Auth', checkAuth],
  ['PostgreSQL', checkPostgres],
] as const) {
  try {
    await check();
    console.info(label + ' OK');
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    // Solo diagnósticos conocidos. Los mensajes de red/SQL pueden contener credenciales.
    const safe =
      /^(HTTP \d{3}|Falta DATABASE_URL|DATABASE_URL inválida|Revisa SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY en el entorno del servidor\.)$/.test(
        message,
      );
    console.error(
      label +
        ' · ' +
        (safe
          ? message
          : 'Conexión no verificada. Comprueba la configuración, red, TLS y permisos.'),
    );
    process.exitCode = 1;
  }
}
