import { z } from 'zod';
import type postgres from 'postgres';
import type { readProject } from '../../../database/supabase.js';
import { ApiError } from '../../../errors/api-error.js';
import { verifiedAccount } from '../../auth/account-access.js';
import { requireConsent } from '../../consents/consent.service.js';
import { stationRuns } from '../journey.repository.js';
import { readStationCatalog } from '../stations.repository.js';
import { definitions, indicatorIds, validationRequest } from './definitions.js';
import { calculateActivity, consolidate } from './engine.js';
import { indicatorRepository } from './indicator.repository.js';

export async function processStation(
  db: postgres.Sql,
  project: ReturnType<typeof readProject>,
  catalog: unknown,
  token: string,
  input: unknown,
) {
  const request = validationRequest.parse(input);
  const ids = indicatorIds.parse(catalog);
  const { userId, access, client } = await verifiedAccount(token, project);
  if (!access.student)
    throw new ApiError(403, 'STUDENT_REQUIRED', 'Se requiere una cuenta vinculada.');
  await requireConsent(client, 'screening');
  const stations = await readStationCatalog(client);
  const station = stations.find((s) => s.code === request.station);
  const runs = await stationRuns(client, request.sessionId);
  const run = runs.find(
    (r) => r.screening_id === request.sessionId && r.station_id === station?.id,
  );
  if (!run?.completed_at)
    throw new ApiError(409, 'STATION_UNAVAILABLE', 'Se requiere una estación propia y cerrada.');
  const transaction = indicatorRepository(db);
  return transaction(z.uuid().parse(userId), async (store) => {
    const results = [];
    for (const def of definitions.filter((d) => d.station === request.station)) {
      const result = calculateActivity(await store.read(run.id, ids[def.code]!));
      if (result.code !== def.code) throw new Error('El catálogo de la instalación ha cambiado.');
      results.push(result);
    }
    const stationResult = consolidate(request.station, results);
    const records = [];
    for (const calculation of stationResult.activities) {
      records.push(await store.save(calculation, request.reason));
    }
    return { stationResult, records };
  });
}
