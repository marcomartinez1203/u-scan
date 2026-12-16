import { installCognitive, testCognitive } from './cognitive-integration.mjs';
import { installAuditory, testAuditory } from './auditory-integration.mjs';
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
import { testActivityConcurrency, restoreSnapshot } from './activity-concurrency.mjs';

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
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT '{}'::jsonb $$;
    GRANT USAGE ON SCHEMA auth TO authenticated`,
    )
    .simple();
  if (argv.includes('--institutional')) {
    const { testSetup } = await import('./institutional-setup.mjs');
    await testSetup(sql);
  }
  const cognitiveSnapshot = argv[3] === '--activity-runs' && argv.includes('--cognitive-snapshot');
  const techSnapshot = argv[3] === '--activity-runs' && argv.includes('--technological-snapshot');
  const indicatorSnapshot = argv.includes('--indicator-snapshot');
  if (indicatorSnapshot) {
    assert.ok(argv.includes('--indicator-proposal') && argv.includes('--technological'));
    const { restoreIndicatorSnapshot } = await import('./indicator-proposal.mjs');
    await restoreIndicatorSnapshot(sql);
  } else if (techSnapshot) {
    assert.ok(
      ['--auditory', '--cognitive', '--technological'].every((flag) => argv.includes(flag)),
    );
    const { restoreTechnologySnapshot } = await import('./technological-integration.mjs');
    await restoreTechnologySnapshot(sql);
  } else if (cognitiveSnapshot) {
    assert.ok(argv.includes('--auditory') && argv.includes('--cognitive'));
    const { restoreCognitiveSnapshot } = await import('./cognitive-integration.mjs');
    await restoreCognitiveSnapshot(sql);
  } else if (argv[3] === '--activity-runs' && argv.includes('--auditory-snapshot')) {
    assert.ok(argv.includes('--auditory'));
    const { restoreAuditorySnapshot } = await import('./auditory-integration.mjs');
    await restoreAuditorySnapshot(sql);
  } else if (argv[3] === '--activity-runs') {
    const { installVisual } = await import('./visual-integration.mjs');
    const { restoreIdentitySnapshot, testWorkflowPermissions } =
      await import('./activity-concurrency.mjs');
    if (argv.includes('--workflow-snapshot')) {
      await restoreIdentitySnapshot(sql);
    } else if (argv.includes('--visual-snapshot')) {
      const { restoreVisualSnapshot } = await import('./activity-concurrency.mjs');
      await restoreVisualSnapshot(sql, installVisual);
    } else {
      await restoreSnapshot(sql, argv.includes('--snapshot'));
      await installVisual(sql);
    }
    await testWorkflowPermissions(sql, argv.includes('--workflow-snapshot'));
    if (argv.includes('--auditory')) await installAuditory(sql);
  } else {
    const migration = await readFile(
      new URL('../../../supabase/migrations/20261209000000_relational_model.sql', import.meta.url),
      'utf8',
    );
    await sql.begin((tx) => tx.unsafe(migration).simple());
    const journey = await readFile(
      new URL('../../../supabase/migrations/20261212000100_journey.sql', import.meta.url),
      'utf8',
    );
    await sql.begin((tx) => tx.unsafe(journey).simple());
  }
  const cognitive = argv.includes('--cognitive');
  if (cognitive && !cognitiveSnapshot && !techSnapshot && !indicatorSnapshot) {
    assert.ok(argv.includes('--auditory'));
    await installCognitive(sql);
  }
  const tech = argv.includes('--technological');
  const { installTechnology, testTechnology } = await import('./technological-integration.mjs');
  if (tech && !techSnapshot && !indicatorSnapshot) {
    assert.ok(cognitive);
    await installTechnology(sql);
  }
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
  await sql.begin(async (tx) => {
    await identify(tx);
    const [receipt] =
      await tx`SELECT version_id,decision,withdrawn_at>=decided_at AS withdrawn FROM public.uscan_consents() WHERE id=${c.id}`;
    assert.deepEqual({ ...receipt }, { version_id: v.id, decision: 'accepted', withdrawn: true });
  });
  const [counts] =
    await sql`SELECT (SELECT count(*)::int FROM auth.users) AS users,(SELECT count(*)::int FROM uscan.screenings) AS sessions`;
  assert.deepEqual({ ...counts }, { users: 0, sessions: 0 });
  const asStudent = (action) =>
    sql.begin(async (tx) => {
      await identify(tx);
      return action(tx);
    });
  const [accepted] = await asStudent(
    (tx) => tx`SELECT public.uscan_decide(${v.id},'accepted') AS id`,
  );
  const start = () => asStudent((tx) => tx`SELECT public.uscan_start(${accepted.id}) AS id`);
  const ids = await Promise.all(Array.from({ length: 8 }, async () => (await start())[0].id));
  assert.equal(new Set(ids).size, 1);
  const id = ids[0];
  const stations = await asStudent(
    (tx) => tx`SELECT id FROM public.uscan_station_catalog() ORDER BY code DESC`,
  );
  assert.equal(stations.length, 4);
  await assert.rejects(
    asStudent((tx) => tx`SELECT public.uscan_end(${id},'completed')`),
    { code: '23514' },
  );
  const enter = (station) =>
    asStudent((tx) => tx`SELECT public.uscan_station(${id},${station},false) AS id`);
  const entries = await Promise.all([enter(stations[0].id), enter(stations[0].id)]);
  assert.equal(entries[0][0].id, entries[1][0].id);
  const [saved] = await asStudent(
    (tx) => tx`SELECT * FROM public.uscan_runs() WHERE screening_id=${id}`,
  );
  assert.equal(saved.station_id, stations[0].id);
  assert.equal(saved.completed_at, null);
  await assert.rejects(
    asStudent((tx) => tx`SELECT public.uscan_station(${id},${stations[0].id},true)`),
    { code: '23514' },
  );
  const stranger = randomUUID();
  await sql.begin(async (tx) => {
    await tx`SET LOCAL session_replication_role=replica`;
    await tx`INSERT INTO uscan.students(user_id,program_id,entry_period_id) VALUES(${stranger},${program.id},${period.id})`;
  });
  await assert.rejects(
    sql.begin(async (tx) => {
      await tx`SELECT set_config('request.jwt.claim.sub',${stranger},true)`;
      await tx`SET LOCAL ROLE authenticated`;
      assert.equal((await tx`SELECT * FROM public.uscan_sessions()`).length, 0);
      await tx`SELECT public.uscan_station(${id},${stations[1].id},false)`;
    }),
    { code: '42501' },
  );
  if (argv[3] === '--activity-runs') {
    await testActivityConcurrency(sql, subject, stranger, saved.id, stations[0].id);
  }
  if (argv.includes('--auditory')) await testAuditory(sql, asStudent, id, 'partial');
  if (cognitive) await testCognitive(sql, asStudent, id, 'partial', stranger);
  if (tech) await testTechnology(sql, asStudent, id, 'partial', stranger);
  for (const station of stations.slice(1)) await enter(station.id);
  await assert.rejects(
    asStudent((tx) => tx`SELECT public.uscan_end(${id},'completed')`),
    { code: '23514' },
  );
  // Solo en este clúster desechable: completar únicamente las estaciones pendientes del escenario.
  await sql`UPDATE uscan.station_runs SET completed_at=clock_timestamp() WHERE screening_id=${id} AND completed_at IS NULL`;
  await asStudent((tx) => tx`SELECT public.uscan_end(${id},'completed')`);
  await assert.rejects(enter(stations[0].id), { code: '23514' });
  const [second] = await start();
  if (tech) await testTechnology(sql, asStudent, second.id, 'skip', stranger);
  if (cognitive) await testCognitive(sql, asStudent, second.id, 'skip', stranger);
  if (argv.includes('--auditory')) await testAuditory(sql, asStudent, second.id, 'skip');
  await asStudent((tx) => tx`SELECT public.uscan_end(${second.id},'stopped')`);
  const [third] = await start();
  if (argv[3] === '--activity-runs') {
    const { testVisual } = await import('./visual-integration.mjs');
    await testVisual(sql, subject, stranger, third.id);
  }
  const recheckCognitive = cognitive
    ? await testCognitive(sql, asStudent, third.id, 'complete', stranger)
    : null;
  const recheck = argv.includes('--auditory')
    ? await testAuditory(sql, asStudent, third.id, 'complete')
    : null;
  const recheckTech = tech
    ? await testTechnology(sql, asStudent, third.id, 'complete', stranger)
    : null;
  if (recheck)
    await assert.rejects(
      sql.begin(async (tx) => {
        await tx`SELECT set_config('request.jwt.claim.sub',${stranger},true)`;
        await tx`SET LOCAL ROLE authenticated`;
        await tx`SELECT public.uscan_auditory_v1(${third.id},null)`;
      }),
      { code: '42501' },
    );
  if (argv.includes('--indicator-proposal')) {
    assert.ok(tech && argv[3] === '--activity-runs');
    const { testIndicatorProposal } = await import('./indicator-proposal.mjs');
    await testIndicatorProposal(sql, subject, stranger, third.id, accepted.id, asStudent, port);
  } else {
    await asStudent((tx) => tx`SELECT public.uscan_withdraw(${accepted.id})`);
  }
  if (recheckTech) await assert.rejects(recheckTech(), { code: '23514' });
  if (recheckCognitive) await assert.rejects(recheckCognitive(), { code: '23514' });
  if (recheck) await assert.rejects(recheck(), { code: '23514' });
  await assert.rejects(
    asStudent((tx) => tx`SELECT public.uscan_station(${third.id},${stations[0].id},false)`),
    { code: '23514' },
  );
  const history = await asStudent(
    (tx) => tx`SELECT state,ended_at FROM public.uscan_sessions() ORDER BY started_at`,
  );
  assert.deepEqual(
    history.map((s) => s.state),
    ['completed', 'stopped', 'stopped'],
  );
  assert.ok(history.every((s) => s.ended_at));
  if (argv.includes('--mobile') && argv[3] === '--activity-runs') {
    const { mobileFlow } = await import('./visual-mobile.mjs');
    await mobileFlow(
      sql,
      stranger,
      argv.includes('--auditory'),
      argv.includes('--cognitive'),
      tech,
      argv.includes('--indicator-proposal') ? port : undefined,
    );
  }
  console.info(
    'Recorrido: ocho inicios concurrentes, progreso persistido, aislamiento, cierre y retirada verificados en PostgreSQL local.',
  );
  console.info(
    'PostgreSQL 17: revocación concurrente verificada; 0 sesiones abiertas y 0 cuentas Auth.',
  );
  if (argv.includes('--support')) {
    if (argv.includes('--sharing')) {
      // El resumen no depende del motor experimental ni de la aprobación de sus claves.
      assert.ok(tech && argv.includes('--institutional') && !argv.includes('--indicator-proposal'));
      for (const file of [
        '20261212000800_indicator_calculations.sql',
        '20261213000100_participation_v1.sql',
      ]) {
        const ddl = await readFile(
          new URL('../../../supabase/migrations/' + file, import.meta.url),
          'utf8',
        );
        await sql.begin((tx) => tx.unsafe(ddl).simple());
      }
    } else assert.ok(argv.includes('--indicator-proposal'));
    const { testSupport } = await import('./support-integration.mjs');
    await testSupport(
      sql,
      subject,
      stranger,
      argv.includes('--generate-types') && !argv.includes('--institutional'),
    );
    if (argv.includes('--institutional')) {
      const { testInstitutional } = await import('./institutional-integration.mjs');
      await testInstitutional(sql, subject, stranger, argv.includes('--generate-types'));
    }
  }
} finally {
  await sql.end({ timeout: 2 });
  if (server.exitCode === null)
    await run(join(bin, 'pg_ctl'), ['stop', '-D', data, '-m', 'fast', '-w'], { windowsHide: true });
  await exit;
  const target = await realpath(dir);
  assert.match(relative(await realpath(tmpdir()), target), /^uscan-phase7-[a-zA-Z0-9]{6}$/);
  await rm(target, { recursive: true });
}
