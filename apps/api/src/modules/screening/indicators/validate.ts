import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import postgres from 'postgres';
import { z } from 'zod';
import { readProject } from '../../../database/supabase.js';
import { ApiError } from '../../../errors/api-error.js';
import { engineVersion, validationRequest } from './definitions.js';
import { processStation } from './indicator.service.js';

const operation = randomUUID();
const config = z.object({
  INDICATOR_VALIDATION: z.literal('enabled'),
  INDICATOR_DATABASE_URL: z.url().refine((s) => {
    const u = new URL(s);
    return ['postgres:', 'postgresql:'].includes(u.protocol) && !u.search && !u.hash;
  }),
  DATABASE_CA_FILE: z.string().min(1),
});
async function validate() {
  const env = config.parse(process.env);
  const project = readProject(process.env);
  const catalog = JSON.parse(await readFile('.env.indicators.json', 'utf8'));
  const request = validationRequest.parse({
    sessionId: process.argv[2],
    station: process.argv[3],
    reason: process.argv[4],
    methodology: '0.1',
  });
  if (process.stdin.isTTY) throw new Error('Entrada privada requerida.');
  let input = '';
  for await (const chunk of process.stdin) {
    input += chunk;
    if (input.length > 16384) throw new Error('Entrada inválida.');
  }
  const token = z.string().regex(/^\S+$/).parse(input.trim());
  const ca = await readFile(env.DATABASE_CA_FILE, 'utf8');
  const db = postgres(env.INDICATOR_DATABASE_URL, {
    max: 1,
    prepare: false,
    connect_timeout: 10,
    ssl: { ca, rejectUnauthorized: true },
    connection: {
      application_name: 'uscan-indicator-validation',
      lock_timeout: 8000,
      statement_timeout: 30000,
    },
    onnotice: () => {},
  });
  try {
    console.info(
      JSON.stringify({ operation, engineVersion, reason: request.reason, event: 'requested' }),
    );
    const result = await processStation(db, project, catalog, token, request);
    console.info(JSON.stringify({ operation, event: 'committed', count: result.records.length }));
  } finally {
    await db.end({ timeout: 2 });
  }
}
try {
  await validate();
} catch (error) {
  const code = error instanceof ApiError ? error.code : 'INDICATOR_VALIDATION_FAILED';
  console.error(JSON.stringify({ operation, event: 'rejected', code }));
  process.exitCode = 1;
}
