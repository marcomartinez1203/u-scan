import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ActivityAction, ActivityProgress } from '@u-scan/shared';
import { PageLayout } from '../../../layouts/PageLayout';
import { Button } from '../../../components/ui/Button';
import { GuideNote } from '../../../components/common/GuideNote';
import { useAuth } from '../../auth/context';
import { useJourney } from '../useJourney';
import { ActivityMeter } from '../shared/ActivityControls';
import { useActivitySession, viewport } from '../shared/useActivitySession';
import './station.css';
type Tile = { code: string; name: string };
export type ExerciseProps<T> = {
  activity: T;
  item: number;
  busy: boolean;
  attempt: string | null;
  act: (action: ActivityAction, received?: (row: ActivityProgress) => void) => Promise<boolean>;
};
type Config<T extends Tile> = {
  station: 'visual' | 'auditory' | 'cognitive' | 'technological';
  title: string;
  activities: readonly T[];
  guide: string;
  icon: (a: T) => ReactNode;
  practice: (exit: () => void) => ReactNode;
  exercise: (props: ExerciseProps<T>) => ReactNode;
  intro?: ReactNode;
};
export function StationPage<T extends Tile>(config: Config<T>) {
  const { session } = useAuth();
  return (
    session && (
      <VerifiedStation config={config} key={session.user.id} token={session.access_token} />
    )
  );
}
function VerifiedStation<T extends Tile>({ config, token }: { config: Config<T>; token: string }) {
  const { data, error, refresh } = useJourney(token);
  const session = data?.session;
  const station = data?.stations.find((s) => s.code === config.station);
  return (
    <PageLayout title={config.title} customHeading>
      <div className="visual-shell">
        <Link to="/recorrido">← Mi recorrido</Link>
        <h1 id="page-title" tabIndex={-1}>
          {config.title}
        </h1>
        {error ? (
          <div role="alert">
            {error}
            <Button onClick={() => void refresh()}>Volver a consultar</Button>
          </div>
        ) : !data ? (
          <p role="status">Verificando el recorrido…</p>
        ) : !data.authorized ? (
          <Link to="/autorizaciones">Revisar consentimiento de tamizaje</Link>
        ) : !session || session.state !== 'open' || !station || station.state === 'pending' ? (
          <p>Entra en la estación desde Mi recorrido para comenzar.</p>
        ) : (
          <StationPlan config={config} key={session.id} token={token} session={session.id} />
        )}
      </div>
    </PageLayout>
  );
}
const labels = {
  pending: 'Comenzar',
  paused: 'Reanudar',
  active: 'Continuar',
  interrupted: 'Retomar',
  completed: 'Finalizada',
  skipped: 'Omitida',
};
const terminal = (r: ActivityProgress) => r.state === 'completed' || r.state === 'skipped';

function StationPlan<T extends Tile>({
  config,
  token,
  session,
}: {
  config: Config<T>;
  token: string;
  session: string;
}) {
  const { activities } = config;
  const { rows, send, error, busy } = useActivitySession(
    'v1/journey/sessions/' + session + '/' + config.station,
    token,
  );
  const [notice, announce] = useState('');
  const [view, setView] = useState('');
  const region = useRef<HTMLDivElement>(null);
  const active = rows?.find((r) => r.code === view && r.state === 'active');
  const activity = activities.find((a) => a.code === active?.code);
  const plan = activities.map((a) => rows?.find((r) => r.code === a.code));
  const valid = rows?.length === activities.length && plan.every((r) => r && r.total === 3);
  const finished = rows?.filter(terminal).length ?? 0;
  const closed = rows?.[0]?.closed;
  const answered = rows?.reduce((n, r) => n + r.answered, 0) ?? 0;
  const total = rows?.reduce((n, r) => n + r.total, 0) ?? 0;
  const focusKey = String(closed) + view + active?.done + error;
  useEffect(() => {
    region.current?.querySelector('h2')?.focus();
  }, [focusKey]);
  const act = useCallback(
    async (a: ActivityAction, received?: (row: ActivityProgress) => void) => {
      announce('');
      const result = await send(a);
      if (!result) return false;
      if (a.kind !== 'finish') {
        const row = result.find((r) => r.code === a.code);
        if (row) received?.(row);
        if (
          (config.station === 'cognitive' || config.station === 'technological') &&
          a.kind === 'answer'
        )
          announce('Respuesta guardada.');
      }
      if (a.kind !== 'help' && a.kind !== 'listen')
        setView(
          a.kind !== 'finish' && result.some((r) => r.code === a.code && r.state === 'active')
            ? a.code
            : '',
        );
      return true;
    },
    [send, config.station],
  );
  const launch = (r: ActivityProgress) => {
    if (r.state === 'active') {
      announce(
        r.attempt ? 'Se recuperó un intento abierto. Reinicia el ejercicio para continuar.' : '',
      );
      setView(r.code);
    } else
      void act({
        kind: r.state === 'pending' ? 'start' : 'resume',
        code: r.code,
        viewport: viewport(),
      });
  };
  return (
    <div ref={region}>
      {notice && !error && (
        <p className="saved-feedback" role="status">
          {notice}
        </p>
      )}
      {view === 'practice' ? (
        config.practice(() => setView(''))
      ) : closed && valid ? (
        <section className="visual-card">
          <h2 tabIndex={-1}>Estación finalizada</h2>
          <GuideNote>Gracias por participar. Ya puedes volver al recorrido.</GuideNote>
          <p>
            {answered === total
              ? 'Participación completa'
              : answered
                ? 'Participación parcial'
                : 'Omisión íntegra'}{' '}
            · {answered} de {total} ejercicios respondidos.
          </p>
          <Link className="action-link" to="/recorrido">
            Volver a Mi recorrido
          </Link>
        </section>
      ) : active && activity && valid && active.done < active.total ? (
        <div key={view + active.done}>
          {config.exercise({
            activity,
            item: active.done + 1,
            attempt: active.attempt ?? null,
            act,
            busy,
          })}
        </div>
      ) : (
        <section className="visual-card">
          <h2 tabIndex={-1}>Explora a tu ritmo</h2>
          <GuideNote>{config.guide}</GuideNote>
          {config.intro}
          <button className="practice-link" onClick={() => setView('practice')} disabled={busy}>
            Conoce la dinámica · Práctica opcional →
          </button>
          {error || (rows && !valid) ? (
            <div role="alert">
              <p>{error || 'El plan de actividades está incompleto.'}</p>
              <Button disabled={busy} onClick={() => void send()}>
                Volver a consultar
              </Button>
            </div>
          ) : !rows ? (
            <p role="status">Cargando actividades…</p>
          ) : (
            <>
              <ActivityMeter
                label="Actividades cerradas"
                value={finished}
                total={activities.length}
              />
              <div className="visual-menu">
                {activities.map((a, i) => {
                  const row = plan[i]!;
                  return (
                    <button
                      className="visual-tile"
                      key={a.code}
                      onClick={() => launch(row)}
                      disabled={busy || terminal(row)}
                    >
                      {config.icon(a)}
                      <strong>{a.name}</strong>
                      <span>
                        {labels[row.state]} · {row.done}/{row.total}
                      </span>
                    </button>
                  );
                })}
              </div>
              {finished === activities.length && (
                <>
                  <p>
                    {answered} de {total} ejercicios respondidos. El resto se registró como omitido.
                  </p>
                  <Button disabled={busy} onClick={() => void act({ kind: 'finish' })}>
                    Confirmar finalización
                  </Button>
                </>
              )}
            </>
          )}
        </section>
      )}
      {busy && rows && <p role="status">Confirmando con el servidor…</p>}
    </div>
  );
}
