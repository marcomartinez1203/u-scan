import {
  validCases,
  validDetail,
  validAdvisors,
  validSummary,
  validAck,
  type StaffRole,
  type StaffAction,
  type StaffView,
  type CaseFilters,
  type CommandBody,
} from '@u-scan/shared';
import { ApiError } from '../../errors/api-error.js';
import type { accountAccess } from '../auth/account-access.js';
import { issueCommand, readInstitutional } from './institutional.repository.js';
type Account = Awaited<ReturnType<typeof accountAccess>>;
export const denied = () =>
  new ApiError(403, 'INSTITUTIONAL_DENIED', 'No tienes permiso para realizar esta operación.');
const unavailable = () =>
  new ApiError(
    503,
    'INSTITUTIONAL_UNAVAILABLE',
    'No se pudo verificar la información institucional.',
  );

export async function query(
  account: Account,
  view: StaffView,
  input: CaseFilters & { role: StaffRole },
) {
  const { role } = input;
  if (
    !account.access[role] ||
    ((view === 'summary' || view === 'advisors') && role !== 'coordinator') ||
    ((view === 'student' || view === 'students') && role !== 'advisor')
  )
    throw denied();
  const data = await readInstitutional(account.client, view, input);
  switch (view) {
    case 'summary':
      if (validSummary(data)) return data;
      break;
    case 'advisors':
      if (validAdvisors(data)) return data;
      break;
    case 'students':
    case 'queue':
      if (validCases(data, role)) return data;
      break;
    case 'detail':
    case 'student':
      if (validDetail(data, role) && input.id === data.id) return data;
      break;
  }
  throw unavailable();
}
export async function command(
  account: Account,
  action: StaffAction,
  input: CommandBody & { role: StaffRole },
  key: string,
) {
  const required = action === 'assign' ? 'coordinator' : 'advisor';
  if (input.role !== required || !account.access[required]) throw denied();
  const data = await issueCommand(account.client, action, input, key);
  if (!validAck(data) || data.id !== input.id) throw unavailable();
  return data;
}
