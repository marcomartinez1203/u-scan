import { createContext, useContext } from 'react';

interface PwaState {
  offlineReady: boolean;
  needRefresh: boolean;
  updating: boolean;
  error: string;
  update: () => Promise<void>;
  dismissUpdate: () => void;
}

export const PwaContext = createContext<PwaState | null>(null);

export function usePwa() {
  const context = useContext(PwaContext);
  if (!context) throw new Error('El estado PWA requiere PwaProvider.');
  return context;
}
