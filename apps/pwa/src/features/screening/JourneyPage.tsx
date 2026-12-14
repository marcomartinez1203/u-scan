import { Link, useSearchParams } from 'react-router-dom';
import { useRef, useState } from 'react';
import type { Journey } from '@u-scan/shared';
import { PageLayout } from '../../layouts/PageLayout';
import { Icon } from '../../components/ui/Icon';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { GuideNote } from '../../components/common/GuideNote';
import { usePreferences } from '../../components/accessibility/preferences';
import { useAuth } from '../auth/context';
import { stations } from './stations';
import { StationNode } from './StationNode';
import { useJourney } from './useJourney';
import { JourneyHistory } from './JourneyHistory';
import { useSelection } from '../results/useSelection';
import './journey.css';

function guidance({ authorized, session, completed, total }: Journey) {
  if (!authorized)
    return 'Puedes explorar el mapa. Para iniciar el recorrido, revisa el consentimiento de tamizaje.';
  if (!session)
    return 'Te doy la bienvenida. Cuando quieras empezar, elige la estación que prefieras.';
  if (session.state === 'completed') return 'Has finalizado el recorrido. Gracias por participar.';
  if (session.state === 'stopped')
    return 'La sesión anterior está cerrada. Puedes iniciar otra cuando quieras.';
  if (completed === total)
    return 'Has completado las cuatro estaciones. Puedes finalizar el recorrido.';
  if (completed)
    return 'Ya has completado parte del recorrido. Elige la siguiente estación a tu ritmo.';
  return 'Tu sesión está abierta. Puedes continuar desde cualquier estación.';
}

export function JourneyPage() {
  const { session } = useAuth();
  return session && <JourneyView key={session.user.id} token={session.access_token} />;
}
function JourneyView({ token }: { token: string }) {
  const { openParticipation } = useSelection();
  const { data, error, busy, refresh, mutate } = useJourney(token);
  const [params, setParams] = useSearchParams(),
    [stopId, setStopId] = useState<string | null>(null);
  const board = useRef<HTMLUListElement>(null);
  const [history, setHistory] = useState(params.has('historial'));
  const { linear, setLinear } = usePreferences();
  const station = data?.stations.find((s) => s.code === params.get('estacion'));
  const description = stations.find((s) => s.id === station?.code)?.description;
  const current = data?.session,
    open = current?.state === 'open';
  const resume = async () => {
    const result = open ? await refresh() : await mutate('', 'POST');
    if (result?.session?.state === 'open') {
      const target =
        board.current?.querySelector<HTMLButtonElement>('button[data-state="in_progress"]') ??
        board.current?.querySelector<HTMLButtonElement>('button[data-state="pending"]') ??
        board.current?.querySelector('button');
      target?.focus();
    }
  };
  return (
    <PageLayout title="Mi recorrido" customHeading>
      <div className="journey-intro">
        <div>
          <p className="overline">
            <Icon name="route" />
            Mapa de estaciones
          </p>
          <h1 id="page-title" tabIndex={-1}>
            Mi recorrido
          </h1>
          <p>Elige cualquier estación para conocerla. Tú decides el orden.</p>
        </div>
        {data && (
          <div className="view-toggle" role="group" aria-label="Presentación del recorrido">
            <button aria-pressed={!linear} onClick={() => setLinear(false)}>
              <Icon name="route" />
              Mapa
            </button>
            <button aria-pressed={linear} onClick={() => setLinear(true)}>
              <Icon name="list" />
              Lista
            </button>
          </div>
        )}
      </div>
      {error ? (
        <div role="alert">
          <p>{error}</p>
          <Button onClick={() => void refresh()}>Volver a consultar</Button>
        </div>
      ) : !data ? (
        <p role="status">Consultando tu recorrido…</p>
      ) : (
        <>
          <GuideNote title="Tuki te acompaña">{guidance(data)}</GuideNote>
          <section className="journey-progress" aria-label="Avance del recorrido">
            <label aria-live="polite" htmlFor="journey-progress">
              {data.completed} de {data.total} estaciones completadas
            </label>
            <progress id="journey-progress" value={data.completed} max={data.total} />
            <p>
              {!current
                ? 'Sin sesión activa.'
                : current.state === 'open'
                  ? 'Sesión en curso.'
                  : current.state === 'completed'
                    ? 'Sesión finalizada.'
                    : 'Sesión interrumpida.'}
            </p>
            {current && (
              <p>
                Inicio:{' '}
                <time dateTime={current.startedAt}>
                  {new Date(current.startedAt).toLocaleString('es-CO')}
                </time>
              </p>
            )}
            <div className="journey-actions">
              {current?.state === 'completed' && data.authorized && (
                <Button onClick={() => openParticipation(current.id)}>Ver mi participación</Button>
              )}
              {data.authorized ? (
                <Button disabled={busy} onClick={() => void resume()}>
                  {open
                    ? 'Continuar recorrido'
                    : current
                      ? 'Iniciar otra sesión'
                      : 'Iniciar recorrido'}
                </Button>
              ) : (
                <Link to="/autorizaciones">Revisar consentimiento de tamizaje</Link>
              )}
              {open && data.authorized && (
                <>
                  <Link to="/cuenta">Pausar y salir</Link>
                  <Button
                    className="journey-secondary"
                    disabled={busy}
                    onClick={() => setStopId(current.id)}
                  >
                    Cerrar sin terminar
                  </Button>
                  {data.completed === data.total && (
                    <Button
                      disabled={busy}
                      onClick={async () => {
                        const updated = await mutate('/' + current.id + '/finish', 'POST');
                        if (
                          updated?.session?.id === current.id &&
                          updated.session.state === 'completed'
                        )
                          openParticipation(current.id, true);
                      }}
                    >
                      Finalizar recorrido
                    </Button>
                  )}
                </>
              )}
            </div>
          </section>
          <div className={'journey-board ' + (linear ? 'linear' : 'mapped')}>
            <ul ref={board} className="station-trail" aria-label="Estaciones disponibles">
              {data.stations.map((s) => (
                <li key={s.id}>
                  <StationNode
                    station={stations.find((meta) => meta.id === s.code)!}
                    state={s.state}
                    name={s.name}
                    onSelect={() => setParams({ estacion: s.code }, { replace: true })}
                  />
                </li>
              ))}
            </ul>
          </div>
          {data.authorized && (
            <>
              <Button aria-expanded={history} onClick={() => setHistory((v) => !v)}>
                {history ? 'Ocultar historial' : 'Consultar sesiones anteriores'}
              </Button>
              {history && (
                <JourneyHistory key={(current?.id ?? '') + current?.state} token={token} />
              )}
            </>
          )}
          {station && (
            <Dialog
              title={'Estación ' + station.name.toLowerCase()}
              onClose={() => setParams({}, { replace: true })}
            >
              <GuideNote>{description}</GuideNote>
              {!data.authorized ? (
                <>
                  <p>Para participar necesitas una autorización de tamizaje vigente.</p>
                  <Link to="/autorizaciones">Consultar mis autorizaciones</Link>
                </>
              ) : !open ? (
                <p>Inicia una sesión desde el recorrido para entrar en esta estación.</p>
              ) : station.state === 'pending' ? (
                <Button
                  disabled={busy}
                  onClick={() => void mutate('/' + current.id + '/stations/' + station.id, 'PUT')}
                >
                  Entrar en la estación
                </Button>
              ) : station.code === 'visual' ||
                station.code === 'auditory' ||
                station.code === 'cognitive' ||
                station.code === 'technological' ? (
                <Link
                  className="action-link"
                  to={
                    '/recorrido/' +
                    {
                      visual: 'visual',
                      auditory: 'auditiva',
                      cognitive: 'cognitiva',
                      technological: 'tecnologica',
                    }[station.code]
                  }
                >
                  {station.state === 'completed'
                    ? 'Consultar participación'
                    : 'Continuar en la estación ' + station.name.toLowerCase()}
                </Link>
              ) : station.state === 'in_progress' ? (
                <p role="status">
                  Estación en progreso. Tu entrada está guardada. Las actividades aún no están
                  habilitadas.
                </p>
              ) : (
                <p>Estación completada. Puedes continuar con otra estación.</p>
              )}
            </Dialog>
          )}
          {open && stopId === current.id && (
            <Dialog title="Cerrar la sesión de tamizaje" onClose={() => setStopId(null)}>
              <p>
                El avance quedará en el historial. Para continuar esta misma sesión en otro momento,
                elige «Pausar y salir».
              </p>
              <div className="journey-actions">
                <Button onClick={() => setStopId(null)}>Volver al recorrido</Button>
                <Button
                  disabled={busy}
                  onClick={() => {
                    setStopId(null);
                    void mutate('/' + current.id + '/stop', 'POST');
                  }}
                >
                  Confirmar cierre
                </Button>
              </div>
            </Dialog>
          )}
        </>
      )}
      <Link className="text-button" to="/orientacion" state={{ fromApp: true }}>
        Conocer opciones de apoyo
      </Link>
    </PageLayout>
  );
}
