import type { CaseRow, FollowUpCode, OpenState } from '@u-scan/shared';
export const states: Record<OpenState, string> = {
  pending: 'Pendiente',
  in_review: 'En revisión',
  in_support: 'En acompañamiento',
};
export const actions = {
  create: 'Solicitud recibida',
  assign: 'Asignación',
  release: 'Asignación retirada',
  review: 'Revisión iniciada',
  start: 'Acompañamiento iniciado',
  follow_up: 'Actuación registrada',
  finish: 'Acompañamiento finalizado',
};
export const codes: Record<FollowUpCode, string> = {
  guidance_v1: 'Orientación brindada',
  information_v1: 'Información entregada',
  follow_up_v1: 'Seguimiento realizado',
};
export const roles = {
  student: 'Estudiante',
  system: 'Sistema',
  advisor: 'Profesional',
  coordinator: 'Coordinación',
};
const formatter = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
});
export const date = (at: string) => formatter.format(new Date(at));
export const responsible = (item: CaseRow) =>
  item.assigned ? (item.label ?? 'Asignada') : 'Sin asignar';
