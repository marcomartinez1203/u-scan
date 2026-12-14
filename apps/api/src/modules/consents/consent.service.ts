import type { ConsentDecision, ConsentItem, ConsentPurpose } from '@u-scan/shared';
import { ApiError } from '../../errors/api-error.js';
import {
  currentDocument,
  latestReceipt,
  decide,
  type ConsentClient,
} from './consent.repository.js';
export { history, withdraw } from './consent.repository.js';

export async function currentConsent(
  client: ConsentClient,
  purpose: ConsentPurpose,
): Promise<ConsentItem> {
  const document = await currentDocument(client, purpose);
  const latest = document ? await latestReceipt(client, document) : null;
  return { purpose, document, latest };
}
export async function requireConsent(client: ConsentClient, purpose: ConsentPurpose) {
  const { latest } = await currentConsent(client, purpose);
  if (!latest || latest.decision !== 'accepted' || latest.withdrawnAt !== null)
    throw new ApiError(
      403,
      'CONSENT_REQUIRED',
      'Se requiere una autorización vigente para esta finalidad.',
    );
  return latest.id;
}
export async function recordDecision(
  client: ConsentClient,
  purpose: ConsentPurpose,
  versionId: string,
  decision: ConsentDecision,
) {
  const { document, latest } = await currentConsent(client, purpose);
  if (document?.id !== versionId)
    throw new ApiError(409, 'CONSENT_CHANGED', 'El documento cambió. Lee la versión vigente.');
  if (latest?.decision === decision && latest.withdrawnAt === null) return latest.id;
  return decide(client, versionId, decision);
}
