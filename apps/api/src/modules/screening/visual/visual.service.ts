import { requireConsent } from '../../consents/consent.service.js';
import type { JourneyClient } from '../journey.repository.js';
import type { VisualCommand } from './visual.schema.js';
import { visualPlan } from './visual.repository.js';
export async function visualStation(client: JourneyClient, id: string, action?: VisualCommand) {
  await requireConsent(client, 'screening');
  // La RPC comprueba la propiedad y el consentimiento nuevamente dentro de la transacción.
  return visualPlan(client, id, action);
}
