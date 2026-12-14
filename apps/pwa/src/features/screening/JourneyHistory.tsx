import { useEffect, useState } from 'react';
import type { Journey, JourneySession } from '@u-scan/shared';
import { Button } from '../../components/ui/Button';
import { api } from '../../services/api';
import { readJourney, validSession } from './useJourney';
import { useSelection } from '../results/useSelection';

const names = { open: 'En curso', stopped: 'Cerrada sin terminar', completed: 'Finalizada' };
export function JourneyHistory({ token }: { token: string }) {
  const { openParticipation } = useSelection();
  const [rows, setRows] = useState<JourneySession[]>([]),
    [offset, setOffset] = useState(0),
    [next, setNext] = useState<number | null>(null);
  const [selected, setSelected] = useState(''),
    [detail, setDetail] = useState<Journey>(),
    [error, setError] = useState(false),
    [loading, setLoading] = useState(true),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    async function load() {
      if (selected) {
        const journey = await readJourney(token, c.signal, '/sessions/' + selected);
        if (!c.signal.aborted) setDetail(journey);
      } else {
        const response = (await api.request('v1/journey/sessions?offset=' + offset, {
          headers: { Authorization: 'Bearer ' + token },
          signal: c.signal,
        })) as { data: { sessions: JourneySession[]; next: number | null } };
        const page = response.data;
        if (
          !Array.isArray(page.sessions) ||
          !page.sessions.every(validSession) ||
          !(page.next === null || (Number.isSafeInteger(page.next) && page.next > offset))
        )
          throw new Error('Historial inválido');
        if (!c.signal.aborted) {
          setRows((old) =>
            offset === 0
              ? page.sessions
              : [...old, ...page.sessions.filter((s) => !old.some((x) => x.id === s.id))],
          );
          setNext(page.next);
        }
      }
      if (!c.signal.aborted) setLoading(false);
    }
    void load().catch(() => {
      if (!c.signal.aborted) {
        setError(true);
        setLoading(false);
      }
    });
    return () => c.abort();
  }, [token, selected, offset, retry]);
  return (
    <section aria-label="Historial de sesiones" className="journey-progress">
      <h2>Historial de sesiones</h2>
      {error ? (
        <>
          <p role="alert">No se pudo consultar esta información.</p>
          <Button
            onClick={() => {
              setError(false);
              setLoading(true);
              setRetry((n) => n + 1);
            }}
          >
            Reintentar
          </Button>
        </>
      ) : loading ? (
        <p role="status">Consultando…</p>
      ) : selected && detail ? (
        <>
          <p>
            {detail.completed} de {detail.total} estaciones completadas
          </p>
          <ul>
            {detail.stations.map((s) => (
              <li key={s.id}>
                {s.name} ·{' '}
                {s.state === 'completed'
                  ? 'Completada'
                  : s.state === 'in_progress'
                    ? 'En progreso'
                    : 'Pendiente'}
              </li>
            ))}
          </ul>
          {detail.session?.id === selected && detail.session.state === 'completed' && (
            <Button onClick={() => openParticipation(selected)}>
              Ver mi participación de esta sesión
            </Button>
          )}
          <Button
            onClick={() => {
              setSelected('');
              setLoading(true);
            }}
          >
            Volver al historial
          </Button>
        </>
      ) : (
        <>
          {rows.length ? (
            <ul>
              {rows.map((row) => (
                <li key={row.id}>
                  <button
                    className="text-button"
                    onClick={() => {
                      setLoading(true);
                      setSelected(row.id);
                    }}
                  >
                    {new Date(row.startedAt).toLocaleString('es-CO')} · {names[row.state]}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>Aún no tienes sesiones.</p>
          )}
          {next !== null && (
            <Button
              onClick={() => {
                setLoading(true);
                setOffset(next);
              }}
            >
              Ver más sesiones
            </Button>
          )}
        </>
      )}
    </section>
  );
}
