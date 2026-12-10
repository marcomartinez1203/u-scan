import postgres from 'postgres';
import { readFile } from 'node:fs/promises';

export async function withDatabase(action) {
  if (!process.env.DATABASE_URL) throw new Error('Falta DATABASE_URL');
  const ca = await readFile(process.env.DATABASE_CA_FILE, 'utf8');
  const db = postgres(process.env.DATABASE_URL, {
    max: 1,
    prepare: false,
    connect_timeout: 10,
    ssl: { rejectUnauthorized: true, ca },
    onnotice: () => {},
    connection: { application_name: 'uscan-schema', statement_timeout: 60000, lock_timeout: 8000 },
  });
  try {
    await action(db);
  } catch (error) {
    // Los errores del servidor pueden contener parámetros o datos de filas.
    console.error('Operación PostgreSQL fallida', {
      code: error.code ?? 'connection',
      position: error.position,
      routine: error.routine,
    });
    process.exitCode = 1;
  } finally {
    await db.end({ timeout: 2 });
  }
}
