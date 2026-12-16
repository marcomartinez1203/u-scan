import { useEffect, useRef } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import type { Participation, StationCode } from '@u-scan/shared';
import { PageLayout } from '../../layouts/PageLayout';
import { GuideNote } from '../../components/common/GuideNote';
import { StatusMessage } from '../../components/common/StatusMessage';
import { Icon } from '../../components/ui/Icon';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../auth/context';
import { usePreferences } from '../../components/accessibility/preferences';
import { stations } from '../screening/stations';
import { StationDetail, StationResultsCard } from './ParticipationCards';
import { useParticipation } from './useParticipation';
import { useSelection } from './useSelection';
import { topics } from './catalog';
import { ShareParticipation } from './Sharing';
import './results.css';

const messages = {
  pending: 'Aún no has iniciado un recorrido.',
  open: 'Tu recorrido sigue abierto. Puedes continuar a tu ritmo.',
  stopped: 'Cerraste este recorrido antes de terminar.',
  completed: 'Elige el recorrido que quieres consultar en tu historial.',
  withdrawn:
    'Retiraste tu autorización de tamizaje. Dejamos de mostrar la información de ese recorrido.',
  consent_required: 'No hay una autorización vigente que permita consultar este recorrido.',
  error: 'No pudimos comprobar tu información. Vuelve a intentarlo cuando tengas conexión.',
  expired: 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
  unavailable: 'Este recorrido no está disponible para consulta.',
};

function ResultsAvailability({
  state,
  retry,
}: {
  state: keyof typeof messages;
  retry: () => void;
}) {
  const consent = state === 'withdrawn' || state === 'consent_required';
  return (
    <>
      <p className="results-note" role={state === 'error' ? 'alert' : 'status'}>
        {messages[state]}
      </p>
      <div className="results-actions">
        {state === 'error' ? (
          <Button onClick={retry}>Reintentar</Button>
        ) : state === 'expired' ? (
          <Link to="/auth/ingreso">Iniciar sesión</Link>
        ) : consent ? (
          <Link to="/autorizaciones">Mis autorizaciones</Link>
        ) : state === 'completed' || state === 'unavailable' ? (
          <Link to="/recorrido?historial">Elegir un recorrido</Link>
        ) : (
          <Link to="/recorrido">Ir a Mi recorrido</Link>
        )}
      </div>
    </>
  );
}

function MethodologicalNotice() {
  return (
    <aside className="results-note">
      <Icon name="info" />
      <div>
        <h2>Sobre estas observaciones</h2>
        <p>
          Las observaciones aún no están habilitadas. Esto no permite concluir si existen barreras
          de accesibilidad.
        </p>
        <p>
          U-Scan ofrece orientación educativa inicial y no realiza diagnósticos médicos ni
          psicológicos.
        </p>
      </div>
    </aside>
  );
}

function ResultsOverview({ data, finish }: { data: Participation; finish: boolean }) {
  const { selection } = useSelection();
  return (
    <>
      {finish ? (
        <>
          <GuideNote title="¡Gracias por participar!">
            Puedes revisar tu recorrido y explorar formas de apoyo cuando quieras.
          </GuideNote>
          <h2>Tus estaciones</h2>
        </>
      ) : (
        <p className="results-lead">
          Abre una estación para consultar tus actividades. Las cantidades indican participación,
          sin calificar tus respuestas.
        </p>
      )}
      <ul aria-label="Participación por estación" className="results-grid">
        {data.stations.map((row) => (
          <StationResultsCard key={row.station} row={row} finish={finish} />
        ))}
      </ul>
      {finish && (
        <Link className="button" to="/recorrido/resultados" state={{ selection }}>
          Ver mi participación <Icon name="arrow" />
        </Link>
      )}
    </>
  );
}

function SelectedResults({
  token,
  station,
  finish,
}: {
  token: string;
  station: StationCode | undefined;
  finish: boolean;
}) {
  const { selection, sessionId } = useSelection();
  const { linear } = usePreferences();
  const { result, retry } = useParticipation(token, sessionId, station);
  const heading = useRef<HTMLHeadingElement>(null);
  const { state } = useLocation();
  const restore = useRef(stations.find((s) => s.id === state?.returnTo)?.id);
  const data = result && 'stations' in result ? result : undefined;
  useEffect(() => {
    heading.current?.focus();
  }, []);
  useEffect(() => {
    if (data && restore.current) {
      document.getElementById('result-' + restore.current)?.focus();
      restore.current = undefined;
    }
  }, [data]);
  const title = !data
    ? 'Mi participación'
    : finish
      ? 'Recorrido finalizado'
      : station
        ? 'Estación ' + stations.find((s) => s.id === station)!.name.toLowerCase()
        : 'Mi participación';
  return (
    <PageLayout title={title} customHeading>
      <div className={'results-shell' + (linear ? ' results-linear' : '')}>
        <p className="overline">
          <Icon name="route" />
          {station
            ? 'Mi participación · Detalle'
            : finish
              ? 'Mi recorrido'
              : 'Mi recorrido · Resumen'}
        </p>
        <h1 id="page-title" ref={heading} tabIndex={-1}>
          {title}
        </h1>
        {!result ? (
          <StatusMessage>Consultando tu participación…</StatusMessage>
        ) : 'state' in result ? (
          <ResultsAvailability state={result.state} retry={retry} />
        ) : (
          <>
            <time dateTime={result.closedAt}>
              Cierre ·{' '}
              {new Date(result.closedAt).toLocaleString('es-CO', {
                dateStyle: 'medium',
                hour12: false,
                timeStyle: 'short',
              })}
            </time>
            {station ? (
              <StationDetail row={result.stations[0]!} />
            ) : (
              <ResultsOverview data={result} finish={finish} />
            )}
            {!finish && !station && sessionId && (
              <ShareParticipation
                key={sessionId}
                sessionId={sessionId}
                token={token}
                closedAt={result.closedAt}
              />
            )}
            {!finish && <MethodologicalNotice />}
          </>
        )}
        <div className="results-actions">
          <Link to="/orientacion" state={{ fromApp: true }}>
            Conocer opciones de apoyo
          </Link>
          {data &&
            (station ? (
              <Link to="/recorrido/resultados" state={{ selection, returnTo: station }} replace>
                Volver a mi participación
              </Link>
            ) : (
              <Link to="/recorrido">Volver a Mi recorrido</Link>
            ))}
        </div>
      </div>
    </PageLayout>
  );
}
export default function ResultsPage({ finish }: { finish: boolean }) {
  const { session } = useAuth();
  const { estacion } = useParams();
  const { key } = useLocation();
  const station = stations.find((s) => topics[s.id].slug === estacion)?.id;
  if (estacion && !station) return <Navigate replace to="/recorrido" />;
  return (
    session && (
      <SelectedResults key={key} station={station} token={session.access_token} finish={finish} />
    )
  );
}
