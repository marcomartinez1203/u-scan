import type { SupportCreate } from '@u-scan/shared';
import type { ConsentClient } from '../consents/consent.repository.js';
import { requireConsent } from '../consents/consent.service.js';
import { ApiError } from '../../errors/api-error.js';
import { mutate, detail } from './support.repository.js';
export { catalog, list, detail } from './support.repository.js';

export async function send(client: ConsentClient, body: SupportCreate, key: string) {
  const consent = await requireConsent(client, 'support');
  if (consent !== body.consentId)
    throw new ApiError(409, 'CONSENT_CHANGED', 'Revisa tu autorización de acompañamiento.');
  const { id, replayed } = await mutate(client, {
    p_action: 'create',
    p_support: body.supportTypeId,
    p_consent: consent,
    p_operation: key,
  });
  return { replayed, item: await detail(client, id) };
}
export async function cancel(client: ConsentClient, id: string, revision: number, key: string) {
  await requireConsent(client, 'support');
  await mutate(client, { p_case: id, p_revision: revision, p_action: 'cancel', p_operation: key });
  return detail(client, id);
}
