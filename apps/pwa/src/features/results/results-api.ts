import {
  availabilityStates,
  consistentParticipation,
  participationStates,
  type ActivityParticipation,
  type Availability,
  type Participation,
  type StationCode,
} from '@u-scan/shared';
import { api } from '../../services/api';
import { HttpError } from '../../services/http-client';
import { stations } from '../screening/stations';
import { topics } from './catalog';

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function validItem(value: unknown, code: StationCode): value is ActivityParticipation {
  return (
    record(value) &&
    typeof value.activity === 'string' &&
    Object.hasOwn(topics[code].activities, value.activity) &&
    participationStates.some((s) => s === value.state) &&
    consistentParticipation(value as ActivityParticipation)
  );
}
export function parseResults(
  body: unknown,
  selected: boolean,
  station?: StationCode,
): Participation | Availability {
  const data = record(body) ? body.data : null;
  const invalid = () =>
    new HttpError('Información de participación incompleta.', 'invalid-response');
  if (!record(data) || data.publication !== 'not_enabled') throw invalid();
  if (!selected) {
    const state = availabilityStates.find((s) => s === data.state);
    if (!state) throw invalid();
    return { state, publication: data.publication };
  }
  const rows = data.stations,
    closedAt = data.closedAt;
  if (
    !Array.isArray(rows) ||
    typeof closedAt !== 'string' ||
    !Number.isFinite(Date.parse(closedAt)) ||
    rows.length !== (station ? 1 : stations.length)
  )
    throw invalid();
  const list = stations
    .filter((s) => !station || s.id === station)
    .map(({ id }) => {
      const entry: unknown = rows.find((r: unknown) => record(r) && r.station === id);
      if (!record(entry) || !Array.isArray(entry.activities)) throw invalid();
      const activities = entry.activities.filter((a: unknown): a is ActivityParticipation =>
        validItem(a, id),
      );
      if (
        activities.length !== entry.activities.length ||
        new Set(activities.map((a) => a.activity)).size !== activities.length ||
        entry.completeRecord !== (activities.length === 4)
      )
        throw invalid();
      return { station: id, activities, completeRecord: entry.completeRecord };
    });
  return { closedAt, publication: data.publication, stations: list };
}

export async function fetchResults(
  token: string,
  signal: AbortSignal,
  id?: string,
  station?: StationCode,
) {
  const route = id
    ? 'sessions/' + encodeURIComponent(id) + (station ? '/stations/' + station : '')
    : 'availability';
  const body = await api.request('v1/results/' + route, {
    headers: { Authorization: 'Bearer ' + token },
    signal,
  });
  return parseResults(body, !!id, station);
}
