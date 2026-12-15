export type StaffRole = 'advisor' | 'coordinator';
export const openStates = ['pending', 'in_review', 'in_support'] as const;
export type OpenState = (typeof openStates)[number];
export const staffActions = ['assign', 'review', 'start', 'finish', 'follow_up'] as const;
export type StaffAction = (typeof staffActions)[number];
export const followUpCodes = ['guidance_v1', 'information_v1', 'follow_up_v1'] as const;
export type FollowUpCode = (typeof followUpCodes)[number];
export interface CaseRow {
  id: string;
  type: string;
  state: OpenState;
  revision: number;
  openedAt: string;
  assigned: boolean;
  label: string | null;
}
export interface CaseDetail extends CaseRow {
  codes: FollowUpCode[];
  events: {
    action: StaffAction | 'create' | 'release';
    role: StaffRole | 'system' | 'student';
    at: string;
    code: FollowUpCode | null;
  }[];
}
export interface CaseList {
  items: CaseRow[];
  next: number | null;
  types: { id: string; name: string }[];
}
export type OperationalSummary = Record<OpenState | 'unassigned', number>;
export type CaseFilters = {
  id?: string;
  state?: OpenState;
  type?: string;
  unassigned?: boolean;
  offset?: number;
  from?: string;
  until?: string;
};
export type CommandBody = { id: string; revision: number; label?: string; code?: FollowUpCode };
export type StaffView = 'summary' | 'queue' | 'students' | 'detail' | 'student' | 'advisors';
export const staffPaths: Record<StaffView | StaffAction, string> = {
  summary: 'summary',
  queue: 'referrals/search',
  students: 'students/search',
  detail: 'referrals/detail',
  student: 'students/context',
  advisors: 'referrals/advisors',
  assign: 'referrals/assign',
  review: 'referrals/review',
  start: 'referrals/start',
  finish: 'referrals/finish',
  follow_up: 'referrals/follow-up',
};
const obj = (x: unknown): x is Record<string, unknown> =>
  !!x && typeof x === 'object' && !Array.isArray(x);
const id = (x: unknown) =>
  typeof x === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(x);
const date = (x: unknown) => typeof x === 'string' && Number.isFinite(Date.parse(x));
const integer = (x: unknown) => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0;
const label = (x: unknown) => typeof x === 'string' && !!x.trim() && x.length <= 80;
const code = (x: unknown) => followUpCodes.some((k) => k === x);
export function validSummary(x: unknown): x is OperationalSummary {
  return (
    obj(x) &&
    Object.keys(x).length === 4 &&
    [...openStates, 'unassigned'].every((k) => integer(x[k]))
  );
}
function validRow(x: unknown, role: StaffRole, size: number) {
  return (
    obj(x) &&
    Object.keys(x).length === size &&
    id(x.id) &&
    typeof x.type === 'string' &&
    !!x.type.trim() &&
    date(x.openedAt) &&
    openStates.some((s) => s === x.state) &&
    integer(x.revision) &&
    x.revision !== 0 &&
    typeof x.assigned === 'boolean' &&
    (role === 'advisor' ? x.label === null && x.assigned : x.label === null || label(x.label))
  );
}
export function validCases(x: unknown, role: StaffRole): x is CaseList {
  return (
    obj(x) &&
    Object.keys(x).length === 3 &&
    Array.isArray(x.items) &&
    x.items.length <= 10 &&
    x.items.every((i) => validRow(i, role, 7)) &&
    (x.next === null || integer(x.next)) &&
    Array.isArray(x.types) &&
    x.types.every(
      (t) => obj(t) && Object.keys(t).length === 2 && id(t.id) && typeof t.name === 'string',
    )
  );
}
export function validDetail(x: unknown, role: StaffRole): x is CaseDetail {
  return (
    obj(x) &&
    validRow(x, role, 9) &&
    Array.isArray(x.codes) &&
    x.codes.every(code) &&
    (x.codes.length === 0 || (role === 'advisor' && x.state === 'in_support')) &&
    Array.isArray(x.events) &&
    x.events.length > 0 &&
    x.events.every(
      (e) =>
        obj(e) &&
        Object.keys(e).length === 4 &&
        date(e.at) &&
        ['advisor', 'student', 'coordinator', 'system'].some((r) => r === e.role) &&
        (e.action === 'follow_up'
          ? role === 'advisor' && code(e.code)
          : e.code === null &&
            ['create', 'assign', 'release', 'review', 'start'].some((a) => a === e.action)),
    )
  );
}
export function validAdvisors(x: unknown): x is string[] {
  return Array.isArray(x) && x.every(label);
}
export function validAck(x: unknown): x is { id: string; replayed: boolean } {
  return obj(x) && Object.keys(x).length === 2 && id(x.id) && typeof x.replayed === 'boolean';
}
