// Solo identifica el flujo de interfaz en esta pestaña. Supabase valida la sesión en updateUser.
const key = 'uscan-recovery-user';
export function recoveryUser() {
  return sessionStorage.getItem(key);
}
export function beginRecovery(id: string) {
  sessionStorage.setItem(key, id);
}
export function clearRecovery() {
  sessionStorage.removeItem(key);
}
