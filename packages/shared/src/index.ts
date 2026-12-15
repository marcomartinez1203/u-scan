export * from './campus.js';
export * from './participation.js';
export interface AcademicSelection {
  programId: string;
  entryPeriodId: string;
}

export type StationCode = 'visual' | 'auditory' | 'cognitive' | 'technological';
export type ActivityState =
  'pending' | 'active' | 'paused' | 'interrupted' | 'completed' | 'skipped';
export interface ActivityProgress {
  code: string;
  state: ActivityState;
  done: number;
  answered: number;
  total: number;
  closed: boolean;
  attempt?: string | null;
  model?: string;
  cursor?: number;
}
export const cognitiveCodes = ['instructions', 'memory', 'target', 'steps'] as const;
export type CognitiveCode = (typeof cognitiveCodes)[number];
export type Presentation = { attempt: string | null; layout: string };
export type CognitiveAction = Presentation & { code: string; item: number } & (
    | { kind: 'present' | 'mode' | 'pause' | 'interrupt' | 'help' | 'skip' | 'skip_item' }
    | { kind: 'exposure'; ms: number }
    | { kind: 'answer'; answer: string; ms: number; edits: number; adaptations: string[] }
  );
export function cognitiveSize(code: CognitiveCode, item: number) {
  return code === 'target'
    ? 1
    : code === 'memory'
      ? item + 1
      : code === 'instructions'
        ? item
        : item === 1
          ? 3
          : 4;
}
export const auditoryCodes = ['everyday', 'pairs', 'messages', 'sequence'] as const;
export type AuditoryCode = (typeof auditoryCodes)[number];
export type ActivityAction =
  | (Presentation & {
      code: string;
      item: number;
      kind: 'step';
      cursor: number;
      move: string;
      ms: number;
    })
  | (Presentation & {
      code: string;
      item: number;
      kind: 'answer';
      cursor: number;
      answer: string;
      ms: number;
      adaptations: string[];
    })
  | CognitiveAction
  | { kind: 'listen'; code: string; item: number }
  | { kind: 'finish' }
  | { kind: 'start' | 'resume'; code: string; viewport: 'compact' | 'medium' | 'wide' }
  | { kind: 'pause' | 'interrupt' | 'help' | 'skip' | 'skip_item'; code: string; item: number }
  | {
      kind: 'answer';
      code: string;
      item: number;
      answer: string;
      ms: number;
      adaptations: string[];
    };
export interface JourneySession {
  id: string;
  state: 'open' | 'stopped' | 'completed';
  startedAt: string;
  endedAt: string | null;
}
export interface JourneyStation {
  id: string;
  code: StationCode;
  name: string;
  state: 'pending' | 'in_progress' | 'completed';
}
export interface Journey {
  authorized: boolean;
  session: JourneySession | null;
  stations: JourneyStation[];
  completed: number;
  total: number;
}

export type ConsentPurpose = 'screening' | 'support';
export type ConsentDecision = 'accepted' | 'declined';
export interface ConsentDocument {
  id: string;
  purpose: ConsentPurpose;
  version: number;
  effectiveAt: string;
  body: string;
}
export interface ConsentReceipt {
  id: string;
  decision: ConsentDecision;
  decidedAt: string;
  withdrawnAt: string | null;
  document: ConsentDocument;
}
export interface ConsentItem {
  purpose: ConsentPurpose;
  document: ConsentDocument | null;
  latest: ConsentReceipt | null;
}
export interface ConsentHistory {
  entries: ConsentReceipt[];
  next: number | null;
}
export interface StudentProfile {
  binding: 'pending' | 'linked';
  academic: (AcademicSelection & { programName: string; periodCode: string }) | null;
}
export * from './support.js';
export * from './institutional.js';
export interface AcademicCatalogs {
  programs: { id: string; name: string; code: string }[];
  periods: { id: string; code: string }[];
}
