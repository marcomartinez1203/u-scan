import type { JourneyClient } from '../journey.repository.js';
import { checkedPlan } from '../activity.repository.js';
import { plan, type CognitiveCommand } from './cognitive.schema.js';

export async function cognitivePlan(client: JourneyClient, id: string, action?: CognitiveCommand) {
  const response = await client.rpc('uscan_cognitive_v1', {
    p_session: id,
    p_command: action ?? null,
  });
  return checkedPlan(response, plan, 'COGNITIVE').map(({ model, ...row }) =>
    model && action?.kind === 'present' && action.key === row.attempt && row.code === 'memory'
      ? { ...row, model }
      : row,
  );
}
