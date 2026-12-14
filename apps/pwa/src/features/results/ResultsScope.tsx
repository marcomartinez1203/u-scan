import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '../auth/context';

function SelectedJourney() {
  // Las entradas de historial solo contienen una referencia efímera, nunca el UUID de la sesión.
  const [sessions] = useState(() => new Map<string, string>());
  return <Outlet context={sessions} />;
}
export function ResultsScope() {
  const { session } = useAuth();
  return <SelectedJourney key={session?.user.id ?? 'guest'} />;
}
