import type { JourneyClient } from '../journey.repository.js';
import { checkedPlan } from '../activity.repository.js';
import { plan, type AuditoryCommand } from './auditory.schema.js';

export async function auditoryPlan(client: JourneyClient, id: string, action?: AuditoryCommand) {
  const response = await client.rpc('uscan_auditory_v1', {
    p_session: id,
    p_command: action ?? null,
  });
  return checkedPlan(response, plan, 'AUDITORY');
}
