import { checkedPlan } from '../activity.repository.js';
import type { JourneyClient } from '../journey.repository.js';
import { plan, type VisualCommand } from './visual.schema.js';

export async function visualPlan(client: JourneyClient, id: string, action?: VisualCommand) {
  const response = await client.rpc('uscan_visual_v1', {
    p_session: id,
    p_command: action ?? null,
  });
  return checkedPlan(response, plan, 'VISUAL');
}
