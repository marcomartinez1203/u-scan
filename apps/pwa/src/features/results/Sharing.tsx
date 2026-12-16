import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { api } from '../../services/api';
import { stations, type Station } from '../screening/stations';

type Counts = Partial<Record<Station['id'], number>>;
type Option = {
  caseId: string;
  type: string;
  advisor: string;
  assignment: number;
  generation: number;
  shared: boolean;
};
type Choices = { counts: Counts | null; options: Option[] };
type Summary = { closedAt: string; counts: Counts };
function validCounts(c: unknown): c is Counts {
  return (
    !!c &&
    typeof c === 'object' &&
    !Array.isArray(c) &&
    Object.entries(c).every(
      ([key, n]) => stations.some((s) => s.id === key) && Number.isInteger(n) && n >= 0,
    )
  );
}
function validOptions(data: unknown): data is Choices {
  return (
    !!data &&
    typeof data === 'object' &&
    'counts' in data &&
    (data.counts === null || validCounts(data.counts)) &&
    'options' in data &&
    Array.isArray(data.options) &&
    data.options.every(
      (o) =>
        o &&
        typeof o.caseId === 'string' &&
        typeof o.type === 'string' &&
        typeof o.advisor === 'string' &&
        typeof o.shared === 'boolean' &&
        Number.isInteger(o.assignment) &&
        Number.isInteger(o.generation),
    )
  );
}
function validSummaries(data: unknown): data is Summary[] {
  return (
    Array.isArray(data) &&
    data.every(
      (s) =>
        s &&
        typeof s.closedAt === 'string' &&
        Number.isFinite(Date.parse(s.closedAt)) &&
        validCounts(s.counts),
    )
  );
}

function useSharing<T>(token: string, valid: (value: unknown) => value is T) {
  const [data, setData] = useState<T>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const clear = () => {
      controller.current?.abort();
      controller.current = null;
      setBusy(false);
      setData(undefined);
    };
    document.addEventListener('visibilitychange', clear);
    window.addEventListener('offline', clear);
    window.addEventListener('pagehide', clear);
    return () => {
      controller.current?.abort();
      controller.current = null;
      document.removeEventListener('visibilitychange', clear);
      window.removeEventListener('offline', clear);
      window.removeEventListener('pagehide', clear);
    };
  }, [token]);
  const load = useCallback(
    async (body: unknown) => {
      if (controller.current) return;
      const { signal } = (controller.current = new AbortController());
      setBusy(true);
      setError(false);
      try {
        const response = await api.request('v1/results/sharing', {
          method: 'POST',
          body,
          signal,
          headers: { Authorization: 'Bearer ' + token },
        });
        if (
          !response ||
          typeof response !== 'object' ||
          !('data' in response) ||
          !valid(response.data)
        )
          throw new Error();
        if (!signal.aborted) setData(response.data);
      } catch {
        if (!signal.aborted) {
          setData(undefined);
          setError(true);
        }
      } finally {
        if (!signal.aborted) {
          controller.current = null;
          setBusy(false);
        }
      }
    },
    [token, valid],
  );
  return { data, busy, error, load };
}

function CountsList({ counts }: { counts: Counts }) {
  return (
    <div>
      <p>Ejercicios con respuesta registrada por estación</p>
      <ul>
        {stations.map((s) => (
          <li key={s.id}>
            {s.name} · {counts[s.id] ?? 'Sin información'}
          </li>
        ))}
      </ul>
      <p>Estas cantidades no indican aciertos ni permiten identificar barreras.</p>
    </div>
  );
}

export function ShareParticipation({
  token,
  sessionId,
  closedAt,
}: {
  token: string;
  sessionId: string;
  closedAt: string;
}) {
  const { data, busy, error, load } = useSharing(token, validOptions);
  const [choice, setChoice] = useState<Option>();
  const options = () => void load({ action: 'options', sessionId });
  const selected = data?.options.find((o) => o === choice);
  function change(o: Option) {
    setChoice(undefined);
    void load({
      action: o.shared ? 'withdraw' : 'share',
      caseId: o.caseId,
      assignment: o.assignment,
      generation: o.generation,
      sessionId,
    });
  }
  return (
    <section className="results-note">
      <div className="sharing-controls">
        <h2>Compartir con Bienestar</h2>
        <p>
          Es opcional. Puedes recibir apoyo sin compartir tu recorrido. Solo el profesional que
          elijas podrá consultar la fecha de cierre y los recuentos de este recorrido.
        </p>
        <p>Las respuestas, los indicadores y los datos académicos quedan fuera.</p>
        <div role="status">
          {busy
            ? 'Consultando permisos…'
            : error
              ? 'No pudimos confirmar el estado del permiso. Vuelve a consultar antes de intentarlo de nuevo.'
              : data && !data.options.length
                ? 'Para compartir necesitas una solicitud abierta con un profesional asignado y ambas autorizaciones vigentes.'
                : ''}
        </div>
        {data?.options.map((o) => (
          <div key={o.caseId} className="sharing-option">
            <h3>
              {o.type} · {o.advisor}
            </h3>
            <p role="status">{o.shared ? 'Resumen compartido' : 'Sin compartir'}</p>
            <Button
              aria-label={
                (o.shared ? 'Retirar acceso' : 'Revisar y compartir') +
                ' · ' +
                o.advisor +
                ' · ' +
                o.type
              }
              disabled={busy || (!o.shared && !data.counts)}
              onClick={() => (o.shared ? change(o) : setChoice(o))}
            >
              {o.shared ? 'Retirar acceso' : 'Revisar y compartir'}
            </Button>
          </div>
        ))}
        <div className="results-actions">
          <button className="text-button" disabled={busy} onClick={options}>
            {data || error ? 'Actualizar permisos' : 'Consultar profesionales y permisos'}
          </button>
          <Link to="/apoyo">Ir a Apoyo</Link>
        </div>
        {selected && data?.counts && (
          <Dialog title="Compartir este recorrido" onClose={() => setChoice(undefined)}>
            <p>
              Autorizo a <strong>{selected.advisor}</strong> a consultar este resumen para atender
              mi solicitud de {selected.type}.
            </p>
            <p>Recorrido cerrado el {new Date(closedAt).toLocaleString('es-CO')}.</p>
            <CountsList counts={data.counts} />
            <p>
              Puedes retirar el acceso aquí. También termina si se cierra o reasigna la solicitud o
              deja de estar vigente alguna autorización.
            </p>
            <div className="results-actions">
              <button className="text-button" onClick={() => setChoice(undefined)}>
                Cancelar
              </button>
              <Button onClick={() => change(selected)}>Autorizar y compartir</Button>
            </div>
          </Dialog>
        )}
      </div>
    </section>
  );
}

export function SharedParticipation({ token, caseId }: { token: string; caseId: string }) {
  const { data, busy, error, load } = useSharing(token, validSummaries);
  const read = useCallback(() => void load({ action: 'read', caseId }), [load, caseId]);
  useEffect(() => {
    if (!data?.length) return;
    const timer = window.setTimeout(read, 30000);
    return () => window.clearTimeout(timer);
  }, [data, read]);
  return (
    <section className="inst-card">
      <h2>Participación compartida</h2>
      <p>
        Solo puedes consultar los resúmenes que el estudiante autorizó para esta solicitud. Cada
        consulta queda registrada.
      </p>
      <Button disabled={busy} onClick={read}>
        {data ? 'Actualizar resúmenes' : 'Consultar resúmenes'}
      </Button>
      <div role="status">
        {error
          ? 'No se pudo verificar el permiso. Vuelve a consultar.'
          : busy
            ? 'Verificando permisos…'
            : data?.length === 0
              ? 'Sin resúmenes disponibles.'
              : ''}
      </div>
      {data?.map((summary, index) => (
        <div key={index}>
          <h3>Recorrido del {new Date(summary.closedAt).toLocaleString('es-CO')}</h3>
          <CountsList counts={summary.counts} />
        </div>
      ))}
    </section>
  );
}
