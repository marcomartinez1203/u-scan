import type { CaseFilters, CommandBody, StaffAction, StaffRole, StaffView } from '@u-scan/shared';
import type { ConsentClient } from '../consents/consent.repository.js';
import { checked } from '../support/support.repository.js';

export async function readInstitutional(
  client: ConsentClient,
  view: StaffView,
  input: CaseFilters & { role: StaffRole },
) {
  return checked(
    await client.rpc('uscan_institutional_read_v1', {
      p_role: input.role,
      p_view: view,
      ...(input.id && { p_case: input.id }),
      ...(input.type && { p_type: input.type }),
      ...(input.state && { p_state: input.state }),
      p_offset: input.offset ?? 0,
      p_unassigned: input.unassigned ?? false,
      ...(input.from && { p_from: input.from }),
      ...(input.until && { p_until: input.until }),
    }),
  );
}
export async function issueCommand(
  client: ConsentClient,
  action: StaffAction,
  input: CommandBody,
  key: string,
) {
  return checked(
    await client.rpc('uscan_institutional_action_v1', {
      p_action: action,
      p_case: input.id,
      p_revision: input.revision,
      p_operation: key,
      ...(input.label && { p_label: input.label }),
      ...(input.code && { p_code: input.code }),
    }),
  );
}
