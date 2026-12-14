import {
  consistentParticipation,
  type ActivityParticipation,
  type StationCode,
  type Availability,
  type Participation,
} from '@u-scan/shared';
import { currentConsent, requireConsent } from '../consents/consent.service.js';
import { definitions } from '../screening/indicators/definitions.js';
import { stationCodes } from '../screening/journey.schema.js';
import type { JourneyClient } from '../screening/journey.repository.js';
import { missing, unavailable, readReceiptSession, readActivities } from './results.repository.js';
import { ApiError } from '../../errors/api-error.js';

// Esta revisión solo publica participación. El motor y su conexión privada no se invocan.
const publication = 'not_enabled' as const;
async function recheck(client: JourneyClient, consent: string) {
  if ((await requireConsent(client, 'screening')) !== consent)
    throw new ApiError(403, 'CONSENT_CHANGED', 'Revisa tus autorizaciones.');
}
export async function availability(client: JourneyClient): Promise<Availability> {
  const { latest } = await currentConsent(client, 'screening');
  if (!latest || latest.decision !== 'accepted') return { state: 'consent_required', publication };
  if (latest.withdrawnAt !== null) return { state: 'withdrawn', publication };
  const session = await readReceiptSession(client, latest.id);
  await recheck(client, latest.id);
  return { state: session?.state ?? 'pending', publication };
}

export function projectParticipation(
  rows: Awaited<ReturnType<typeof readActivities>>,
  station?: StationCode,
) {
  return stationCodes
    .filter((code) => !station || code === station)
    .map((code) => {
      const expected = definitions.filter((d) => d.station === code);
      const entries = rows.filter((r) => r.station_code === code);
      if (
        !entries.length ||
        entries.length > expected.length ||
        new Set(entries.map((r) => r.activity_code)).size !== entries.length
      )
        throw unavailable();
      const activities: ActivityParticipation[] = [];
      for (const r of entries) {
        if (r.participation_state === 'unavailable') continue;
        if (
          !r.activity_code ||
          r.activity_version !== 1 ||
          !expected.some((d) => d.spec === code + '/v1/' + r.activity_code) ||
          r.total === null ||
          r.answered === null ||
          r.skipped_items === null ||
          r.skipped_remainder === null
        )
          throw unavailable();
        const item = {
          activity: r.activity_code,
          state: r.participation_state,
          total: r.total,
          answered: r.answered,
          skippedItems: r.skipped_items,
          skippedRemainder: r.skipped_remainder,
        };
        if (!consistentParticipation(item)) throw unavailable();
        activities.push(item);
      }
      return { station: code, completeRecord: activities.length === expected.length, activities };
    });
}
export async function participation(
  client: JourneyClient,
  id: string,
  station?: StationCode,
): Promise<Participation> {
  const receipt = await requireConsent(client, 'screening');
  const session = await readReceiptSession(client, receipt, id);
  if (session?.state !== 'completed' || !session.ended_at) throw missing();
  const rows = await readActivities(client, id);
  await recheck(client, receipt);
  if (!rows.length) throw missing();
  return { closedAt: session.ended_at, publication, stations: projectParticipation(rows, station) };
}
