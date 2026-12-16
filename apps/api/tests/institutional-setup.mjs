import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { URL } from 'node:url';
import console from 'node:console';
import { runSetup, status } from '../scripts/institutional-setup.mjs';

export async function testSetup(sql) {
  const [local] = await sql`select inet_server_addr()=inet '127.0.0.1' as ok`;
  assert.ok(local.ok);
  const dir = new URL('../../../supabase/migrations/', import.meta.url);
  const scripts = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const draft = JSON.parse(
    await readFile(new URL('../scripts/institutional-setup.example.json', import.meta.url), 'utf8'),
  );
  const rollback = Error('fixture');
  await assert.rejects(
    sql.begin(async (tx) => {
      await tx`alter table auth.users add column deleted_at timestamptz,add column is_anonymous boolean default false,add column banned_until timestamptz`;
      for (const script of scripts) {
        await tx`set local search_path=public,pg_catalog`;
        await tx.unsafe(await readFile(new URL(script, dir), 'utf8')).simple();
      }
      const student = randomUUID(),
        advisor = randomUUID(),
        coordinator = randomUUID();
      await tx`insert into auth.users(id) values(${student}),(${advisor}),(${coordinator})`;
      const [p] =
        await tx`insert into uscan.programs(code,name) values('TEST','Ensayo') returning id`;
      const [e] =
        await tx`insert into uscan.academic_periods(code,starts_on,ends_on) values('TEST',current_date,current_date) returning id`;
      await tx`insert into uscan.student_declarations(user_id,program_id,entry_period_id) values(${student},${p.id},${e.id})`;
      const config = {
        ...draft,
        approvalReference: 'Ensayo local',
        student: { userId: student, programCode: 'TEST', periodCode: 'TEST' },
        coordinatorId: coordinator,
        advisor: { userId: advisor, workLabel: 'Profesional de prueba' },
        documents: { screening: 'Ensayo de tamizaje', support: 'Ensayo de apoyo' },
      };
      const db = { begin: (_, fn) => tx.savepoint(fn) };
      const empty = await status(tx);
      const ready = {
        pending: 0,
        linked: 1,
        coordinators: 1,
        advisors: 1,
        documents: 2,
        services: config.services.length,
      };
      await assert.rejects(runSetup(db, { ...config, documents: draft.documents }, true), {
        code: 'INCOMPLETE_CONFIGURATION',
      });
      await assert.rejects(runSetup(db, { ...config, coordinatorId: advisor }, true), {
        code: 'DISTINCT_PEOPLE_REQUIRED',
      });
      await assert.rejects(runSetup(db, { ...config, coordinatorId: randomUUID() }, true), {
        code: 'ACCOUNT_UNAVAILABLE',
      });
      await assert.rejects(
        runSetup(db, { ...config, student: { ...config.student, periodCode: 'otro' } }, true),
        { code: 'DECLARATION_MISMATCH' },
      );
      assert.deepEqual(await runSetup(db, config), ready);
      assert.deepEqual(await status(tx), empty);
      await tx`insert into uscan.support_types(code,name) values ('CONFLICT','Reservado')`;
      const conflict = {
        ...config,
        services: [
          ...config.services,
          { code: 'CONFLICT', name: config.services[0].name, purpose: 'Ensayo' },
        ],
      };
      await assert.rejects(runSetup(db, conflict, true), { code: 'SERVICE_CONFLICT' });
      assert.deepEqual(await status(tx), empty);
      assert.deepEqual(await runSetup(db, config, true), ready);
      assert.deepEqual(await runSetup(db, config, true), ready);
      assert.deepEqual(await status(tx), ready);
      await assert.rejects(
        runSetup(
          db,
          { ...config, documents: { ...config.documents, support: 'Otra versión' } },
          true,
        ),
        { code: 'DOCUMENT_CONFLICT' },
      );
      assert.equal((await tx`select count(*)::int n from uscan.consents`)[0].n, 0);
      await tx`set local role authenticated`;
      for (const [uid, role] of [
        [student, 'student'],
        [advisor, 'advisor'],
        [coordinator, 'coordinator'],
      ]) {
        await tx`select set_config('request.jwt.claim.sub',${uid},true)`;
        const [access] = await tx`select * from public.uscan_my_access()`;
        assert.deepEqual(
          Object.keys(access).filter((k) => access[k]),
          [role],
        );
      }
      throw rollback;
    }),
    (err) => err === rollback,
  );
  console.info(
    'Alta institucional verificada en PostgreSQL temporal. Roles, vínculo, simulación, conflictos y reintentos correctos.',
  );
}
