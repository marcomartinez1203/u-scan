import { useLocation, useNavigate, useOutletContext } from 'react-router-dom';
export function useSelection() {
  const sessions = useOutletContext<Map<string, string>>();
  const navigate = useNavigate();
  const { state } = useLocation();
  const selection = state?.selection;
  return {
    sessionId: sessions.get(selection),
    selection,
    openParticipation(id: string, finish = false) {
      const key = crypto.randomUUID();
      sessions.set(key, id);
      void navigate(finish ? '/recorrido/finalizacion' : '/recorrido/resultados', {
        state: { selection: key },
      });
    },
  };
}
