// Ejecutar solo desde el entorno de administración. No se importa desde Express.
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { withDatabase } from './schema-db.mjs';

const text = z.string().trim().min(1);
const document = text.refine((s) => !s.includes('[PENDIENTE]'));
const id = z.uuid().toLowerCase();
const setup = z.strictObject({
  approvalReference: text,
  student: z.strictObject({ userId: id, programCode: text, periodCode: text }),
  coordinatorId: id,
  advisor: z.strictObject({ userId: id, workLabel: text.max(80) }),
  documents: z.strictObject({ screening: document, support: document }),
  services: z.array(z.strictObject({ code: text, name: text, purpose: text })).nonempty(),
});
function invalid(code) {
  throw Object.assign(new Error(code), { code });
}
export async function status(tx) {
  const [row] = await tx`select
    (select count(*)::int from uscan.student_declarations d where not exists(select from uscan.students s where s.user_id=d.user_id)) pending,
    (select count(*)::int from uscan.students) linked,
    (select count(*)::int from uscan.staff_roles where role='coordinator') coordinators,
    (select count(*)::int from uscan.staff_roles where role='advisor' and work_label is not null) advisors,
    (select count(distinct purpose)::int from uscan.consent_versions where effective_at<=statement_timestamp()) documents,
    (select count(*)::int from uscan.support_types where enabled) services`;
  return { ...row };
}

// Alta inicial, sin actualizar registros existentes ni aceptar consentimientos.
export async function provision(tx, input) {
  const parsed = setup.safeParse(input);
  if (!parsed.success) invalid('INCOMPLETE_CONFIGURATION');
  const { student, coordinatorId, advisor, documents, services } = parsed.data;
  const users = [student.userId, coordinatorId, advisor.userId];
  if (new Set(users).size !== 3) invalid('DISTINCT_PEOPLE_REQUIRED');
  if (new Set(services.map((s) => s.code)).size !== services.length) invalid('DUPLICATE_SERVICE');
  await tx`select pg_advisory_xact_lock(hashtext('uscan-institutional-setup'))`;
  const accounts = await tx`select id from auth.users where id in ${tx(users)}
    and deleted_at is null and not is_anonymous and (banned_until is null or banned_until<=now())
    order by id for share`;
  if (accounts.length !== 3) invalid('ACCOUNT_UNAVAILABLE');
  const [profile] = await tx`select d.program_id,d.entry_period_id from uscan.student_declarations d
    join uscan.programs p on p.id=d.program_id join uscan.academic_periods e on e.id=d.entry_period_id
    where d.user_id=${student.userId} and p.code=${student.programCode} and e.code=${student.periodCode}
    for update of d`;
  if (!profile) invalid('DECLARATION_MISMATCH');
  await tx`insert into uscan.students(user_id,program_id,entry_period_id)
    values(${student.userId},${profile.program_id},${profile.entry_period_id})
    on conflict(user_id) do nothing`;
  const [linked] = await tx`select id from uscan.students where user_id=${student.userId}
     and program_id=${profile.program_id} and entry_period_id=${profile.entry_period_id}`;
  if (!linked) invalid('LINK_CONFLICT');
  await tx`insert into uscan.staff_roles(user_id,role,work_label)
    values(${coordinatorId},'coordinator',null),(${advisor.userId},'advisor',${advisor.workLabel})
    on conflict(user_id,role) do nothing`;
  const [designated] = await tx`select 1 from uscan.staff_roles where user_id=${advisor.userId}
    and role='advisor' and work_label=${advisor.workLabel}`;
  if (!designated) invalid('LABEL_CONFLICT');
  for (const s of services) {
    await tx`insert into uscan.support_types(code,name,purpose,enabled)
      values(${s.code},${s.name},${s.purpose},true) on conflict(code) do nothing`;
    const [match] =
      await tx`select 1 from uscan.support_types where code=${s.code} and name=${s.name} and purpose=${s.purpose} and enabled`;
    if (!match) invalid('SERVICE_CONFLICT');
  }
  for (const [purpose, body] of Object.entries(documents)) {
    await tx`insert into uscan.consent_versions(purpose,version,body,effective_at)
      values(${purpose},1,${body},statement_timestamp()) on conflict(purpose,version) do nothing`;
    const [match] = await tx`select 1 from uscan.consent_versions where purpose=${purpose}
      and version=1 and body=${body} and effective_at<=statement_timestamp()
      and not exists(select from uscan.consent_versions where purpose=${purpose} and version>1)`;
    if (!match) invalid('DOCUMENT_CONFLICT');
  }
  return status(tx);
}
export async function runSetup(db, config, apply = false) {
  const rollback = new Error('simulation');
  let result;
  try {
    await db.begin('isolation level serializable', async (tx) => {
      result = await provision(tx, config);
      if (!apply) throw rollback;
    });
  } catch (e) {
    if (e !== rollback) throw e;
  }
  return result;
}

if (import.meta.main) {
  const mode = process.argv[2] ?? 'status';
  if (!['status', 'dry-run', 'apply'].includes(mode)) invalid('UNKNOWN_MODE');
  if (mode === 'status') {
    await withDatabase(async (db) => console.info(await db.begin('read only', status)));
  } else {
    const raw = await readFile('.env.institutional.json', 'utf8');
    let config;
    try {
      config = JSON.parse(raw.replace(/^\uFEFF/, ''));
    } catch {
      invalid('INVALID_JSON');
    }
    await withDatabase(async (db) => {
      const result = await runSetup(db, config, mode === 'apply');
      console.info(mode === 'apply' ? 'Alta confirmada' : 'Simulación revertida', result);
    });
  }
}
