import { requireConsent } from '../../consents/consent.service.js';
import type { JourneyClient } from '../journey.repository.js';
import type { CognitiveCommand } from './cognitive.schema.js';
import { cognitivePlan } from './cognitive.repository.js';
export async function cognitiveStation(
  client: JourneyClient,
  id: string,
  action?: CognitiveCommand,
) {
  await requireConsent(client, 'screening');
  // La RPC comprueba la propiedad y el consentimiento nuevamente dentro de la transacción.
  return cognitivePlan(client, id, action);
}
