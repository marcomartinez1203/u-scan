import type { Journey, JourneyStation } from '@u-scan/shared';
import { ApiError } from '../../errors/api-error.js';
import { currentConsent, requireConsent } from '../consents/consent.service.js';
import { readStationCatalog } from './stations.repository.js';
import {
  readSession,
  stationRuns,
  startSession,
  endSession,
  enterStation,
  sessionHistory,
  type JourneyClient,
} from './journey.repository.js';
import { stationCodes } from './journey.schema.js';

export async function journey(client: JourneyClient, id?: string): Promise<Journey> {
  const [catalog, consent] = await Promise.all([
    readStationCatalog(client),
    currentConsent(client, 'screening'),
  ]);
  const authorized = consent.latest?.decision === 'accepted' && consent.latest.withdrawnAt === null;
  if (id && !authorized)
    throw new ApiError(403, 'CONSENT_REQUIRED', 'Necesitas una autorización de tamizaje vigente.');
  const session = authorized ? await readSession(client, id) : null;
  const runs = session ? await stationRuns(client, session.id) : [];
  const stations = stationCodes.map((code): JourneyStation => {
    const station = catalog.find((row) => row.code === code);
    if (!station)
      throw new ApiError(503, 'CATALOG_UNAVAILABLE', 'El catálogo del recorrido está incompleto.');
    const run = runs.find((row) => row.station_id === station.id);
    return {
      id: station.id,
      code,
      name: station.name,
      state: run?.completed_at ? 'completed' : run ? 'in_progress' : 'pending',
    };
  });
  return {
    authorized,
    session,
    stations,
    completed: stations.filter((s) => s.state === 'completed').length,
    total: stations.length,
  };
}
export async function beginJourney(client: JourneyClient) {
  return startSession(client, await requireConsent(client, 'screening'));
}

export async function journeyHistory(client: JourneyClient, offset: number) {
  await requireConsent(client, 'screening');
  return sessionHistory(client, offset);
}
export async function visitStation(client: JourneyClient, sessionId: string, stationId: string) {
  await requireConsent(client, 'screening');
  return enterStation(client, sessionId, stationId);
}
export async function closeJourney(
  client: JourneyClient,
  sessionId: string,
  state: 'stopped' | 'completed',
) {
  await requireConsent(client, 'screening');
  return endSession(client, sessionId, state);
}
