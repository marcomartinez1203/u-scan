import { requireConsent } from '../../consents/consent.service.js';
import type { JourneyClient } from '../journey.repository.js';
import type { TechnologicalCommand } from './technological.schema.js';
import { technologicalPlan } from './technological.repository.js';
export async function technologicalStation(
  client: JourneyClient,
  id: string,
  action?: TechnologicalCommand,
) {
  await requireConsent(client, 'screening');
  // La RPC comprueba la propiedad y el consentimiento nuevamente dentro de la transacción.
  return technologicalPlan(client, id, action);
}
