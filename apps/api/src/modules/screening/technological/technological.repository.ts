import type { JourneyClient } from '../journey.repository.js';
import { checkedPlan } from '../activity.repository.js';
import { plan, type TechnologicalCommand } from './technological.schema.js';

export async function technologicalPlan(
  client: JourneyClient,
  id: string,
  action?: TechnologicalCommand,
) {
  const response = await client.rpc('uscan_technological_v1', {
    p_session: id,
    p_command: action ?? null,
  });
  return checkedPlan(response, plan, 'TECHNOLOGICAL');
}
