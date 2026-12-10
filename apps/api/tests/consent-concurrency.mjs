import { execFile, spawn } from 'node:child_process';
import console from 'node:console';
import { URL } from 'node:url';
import { promisify } from 'node:util';
import { mkdtemp, readFile, writeFile, unlink, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import { argv } from 'node:process';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import postgres from 'postgres';

// Instancia nueva, privada y local. Nunca recibe una URI de base de datos.
const bin = argv[2];
const dir = await mkdtemp(join(tmpdir(), 'uscan-phase7-'));
const data = join(dir, 'data'),
  pw = join(dir, 'pw'),
  secret = randomUUID();
const run = promisify(execFile);
await writeFile(pw, secret, { mode: 0o600 });
try {
  await run(
    join(bin, 'initdb'),
    [
      '-D',
      data,
      '-U',
      'postgres',
      '--pwfile',
      pw,
      '-A',
      'scram-sha-256',
      '--no-locale',
      '-E',
      'UTF8',
    ],
    { windowsHide: true },
  );
} finally {
  await unlink(pw);
}
const probe = createServer();
await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
const port = probe.address().port;
await new Promise((resolve) => probe.close(resolve));
const server = spawn(join(bin, 'postgres'), ['-D', data, '-h', '127.0.0.1', '-p', String(port)], {
  windowsHide: true,
  stdio: 'ignore',
});
const sql = postgres({
  host: '127.0.0.1',
  port,
  user: 'postgres',
  password: secret,
  database: 'postgres',
  max: 4,
  connect_timeout: 1,
  onnotice: () => {},
});
const exit = new Promise((resolve) => server.once('exit', resolve));
try {
  let ready = false;
  for (let n = 0; n < 60; n++) {
    try {
      await sql`SELECT 1`;
      ready = true;
      break;
    } catch {
      await delay(200);
    }
  }
  assert.ok(ready, 'El servidor local debe arrancar');
  await sql
    .unsafe(
      `CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated`,
    )
    .simple();
  const migration = await readFile(
    new URL('../../../supabase/migrations/20261209000000_relational_model.sql', import.meta.url),
    'utf8',
  );
  await sql.begin((tx) => tx.unsafe(migration).simple());
  const subject = randomUUID();
  const [program] = await sql`INSERT INTO uscan.programs(code,name) VALUES('P','P') RETURNING id`;
  const [period] =
    await sql`INSERT INTO uscan.academic_periods(code,starts_on,ends_on) VALUES('P',current_date,current_date) RETURNING id`;
  // Una clave de sujeto sin cuenta Auth únicamente en el clúster efímero.
  await sql.begin(async (tx) => {
    await tx`SET LOCAL session_replication_role=replica`;
    await tx`INSERT INTO uscan.students(user_id,program_id,entry_period_id) VALUES(${subject},${program.id},${period.id})`;
  });
  const [v] =
    await sql`INSERT INTO uscan.consent_versions(purpose,version,body,effective_at) VALUES('screening',1,'Prueba local',now()) RETURNING id`;
  const identify = async (tx) => {
    await tx`SELECT set_config('request.jwt.claim.sub',${subject},true)`;
    await tx`SET LOCAL ROLE authenticated`;
  };
  const [c] = await sql.begin(async (tx) => {
    await identify(tx);
    return tx`SELECT public.uscan_decide(${v.id},'accepted') AS id`;
  });
  let waiting;
  await sql.begin(async (tx) => {
    await identify(tx);
    await tx`SELECT public.uscan_withdraw(${c.id})`;
    waiting = assert.rejects(
      sql.begin(async (other) => {
        await other`SET LOCAL application_name='uscan-concurrency-check'`;
        await identify(other);
        await other`SELECT public.uscan_start(${c.id})`;
      }),
      { code: '23514' },
    );
    let blocked = false;
    for (let n = 0; n < 50; n++) {
      const [row] =
        await sql`SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='uscan-concurrency-check' AND wait_event_type='Lock') AS blocked`;
      if (row.blocked) {
        blocked = true;
        break;
      }
      await delay(40);
    }
    assert.ok(blocked, 'La segunda conexión debe esperar la revocación');
  });
  await waiting;
  const [counts] =
    await sql`SELECT (SELECT count(*)::int FROM auth.users) AS users,(SELECT count(*)::int FROM uscan.screenings) AS sessions`;
  assert.deepEqual({ ...counts }, { users: 0, sessions: 0 });
  console.info(
    'PostgreSQL 17: revocación concurrente verificada; 0 sesiones abiertas y 0 cuentas Auth.',
  );
} finally {
  await sql.end({ timeout: 2 });
  if (server.exitCode === null)
    await run(join(bin, 'pg_ctl'), ['stop', '-D', data, '-m', 'fast', '-w'], { windowsHide: true });
  await exit;
  const target = await realpath(dir);
  assert.match(relative(await realpath(tmpdir()), target), /^uscan-phase7-[a-zA-Z0-9]{6}$/);
  await rm(target, { recursive: true });
}
