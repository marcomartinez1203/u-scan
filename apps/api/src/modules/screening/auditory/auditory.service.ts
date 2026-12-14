import { requireConsent } from '../../consents/consent.service.js';
import type { JourneyClient } from '../journey.repository.js';
import type { AuditoryCommand } from './auditory.schema.js';
import { auditoryPlan } from './auditory.repository.js';
export async function auditoryStation(client: JourneyClient, id: string, action?: AuditoryCommand) {
  await requireConsent(client, 'screening');
  // La RPC comprueba la propiedad y el consentimiento nuevamente dentro de la transacción.
  return auditoryPlan(client, id, action);
}
