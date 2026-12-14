import type { StationCode } from './index.js';

export const participationStates = [
  'pending',
  'active',
  'paused',
  'interrupted',
  'completed',
  'partial',
  'skipped',
] as const;
export type ActivityParticipation = {
  activity: string;
  state: (typeof participationStates)[number];
  total: number;
  answered: number;
  skippedItems: number;
  skippedRemainder: number;
};
export type StationParticipation = {
  station: StationCode;
  activities: ActivityParticipation[];
  // No se agregan los conteos de una estación con información incompleta.
  completeRecord: boolean;
};
// La aprobación de cada bloque requerirá una nueva revisión del contrato.
// Esta versión prohíbe incluirlos incluso al reutilizar un objeto de otro servicio.
export type RestrictedResults = {
  indicators?: never;
  interpretations?: never;
  barriers?: never;
  attentionLevel?: never;
  individualGuidance?: never;
  supportRecommendations?: never;
};
export interface Participation extends RestrictedResults {
  closedAt: string;
  publication: 'not_enabled';
  stations: StationParticipation[];
}
export const availabilityStates = [
  'pending',
  'open',
  'stopped',
  'completed',
  'consent_required',
  'withdrawn',
] as const;
export type Availability = {
  state: (typeof availabilityStates)[number];
  publication: Participation['publication'];
};

// El estado terminal expresa participación, nunca aciertos.
export function consistentParticipation(a: ActivityParticipation) {
  const counts = [a.total, a.answered, a.skippedItems, a.skippedRemainder];
  if (!counts.every((n) => Number.isSafeInteger(n) && n >= 0) || a.total !== 3) return false;
  const recorded = a.answered + a.skippedItems + a.skippedRemainder;
  switch (a.state) {
    case 'completed':
      return recorded === a.total && a.answered === a.total;
    case 'partial':
      return recorded === a.total && a.answered > 0 && a.answered < a.total;
    case 'skipped':
      return recorded === a.total && a.answered === 0;
    case 'pending':
      return recorded === 0;
    default:
      return recorded <= a.total && a.skippedRemainder === 0;
  }
}
