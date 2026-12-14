export const supportStates = [
  'pending',
  'in_review',
  'in_support',
  'completed',
  'cancelled',
] as const;
export type SupportState = (typeof supportStates)[number];
export type SupportType = { id: string; name: string; purpose: string };
export type SupportRequest = {
  id: string;
  name: string;
  state: SupportState;
  revision: number;
  openedAt: string;
  closedAt: string | null;
  updatedAt: string;
  needsAssignment: boolean;
  events: { state: SupportState; at: string }[];
};
export type SupportList = { items: SupportRequest[]; limited: boolean; next: number | null };
export type SupportCreate = { supportTypeId: string; consentId: string };
export type SupportCommand = { operation: string; revision: number; caseId: string } & (
  { action: 'assign'; advisorId: string } | { action: 'review' | 'start' | 'finish' }
);
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const validDate = (v: unknown) => typeof v === 'string' && Number.isFinite(Date.parse(v));
const state = (v: unknown) => supportStates.some((s) => s === v);
const uuid = (v: unknown) =>
  typeof v === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(v);
export function isCatalog(v: unknown): v is SupportType[] {
  return (
    Array.isArray(v) &&
    v.every(
      (t) =>
        record(t) &&
        Object.keys(t).length === 3 &&
        uuid(t.id) &&
        typeof t.name === 'string' &&
        !!t.name.trim() &&
        typeof t.purpose === 'string' &&
        !!t.purpose.trim(),
    )
  );
}
export function isSupportRequest(v: unknown): v is SupportRequest {
  return (
    record(v) &&
    Object.keys(v).length === 9 &&
    uuid(v.id) &&
    typeof v.name === 'string' &&
    !!v.name.trim() &&
    state(v.state) &&
    typeof v.revision === 'number' &&
    Number.isSafeInteger(v.revision) &&
    v.revision > 0 &&
    validDate(v.openedAt) &&
    validDate(v.updatedAt) &&
    (v.state === 'completed' || v.state === 'cancelled'
      ? validDate(v.closedAt)
      : v.closedAt === null) &&
    typeof v.needsAssignment === 'boolean' &&
    Array.isArray(v.events) &&
    v.events.every(
      (e) => record(e) && Object.keys(e).length === 2 && state(e.state) && validDate(e.at),
    )
  );
}
export function isSupportList(v: unknown): v is SupportList {
  return (
    record(v) &&
    Object.keys(v).length === 3 &&
    typeof v.limited === 'boolean' &&
    Array.isArray(v.items) &&
    v.items.every(isSupportRequest) &&
    (v.next === null || (typeof v.next === 'number' && Number.isSafeInteger(v.next) && v.next > 0))
  );
}
