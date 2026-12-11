import { createContext, useContext } from 'react';
import type { Session } from '@supabase/supabase-js';
export interface Permissions {
  student: boolean;
  advisor: boolean;
  coordinator: boolean;
}
export type Access =
  | { status: 'ready'; permissions: Permissions }
  | { status: 'loading' | 'guest' | 'offline' | 'error' | 'expired' };
export const AuthContext = createContext<{
  session: Session | null | undefined;
  access: Access;
  retry: () => void;
} | null>(null);
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('Se requiere el contexto de sesión.');
  return value;
}
