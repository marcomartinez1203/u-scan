import type { ActivityParticipation, StationParticipation } from '@u-scan/shared';
import { Link } from 'react-router-dom';
import { Icon } from '../../components/ui/Icon';
import { StationMark } from '../screening/StationNode';
import { stations } from '../screening/stations';
import { topics } from './catalog';
import { useSelection } from './useSelection';

const labels = {
  pending: 'Pendiente',
  active: 'En curso',
  paused: 'En pausa',
  interrupted: 'Interrumpida',
  completed: 'Realizada',
  partial: 'Participación parcial',
  skipped: 'Omitida',
};
const quantity = (n: number) => (n === 1 ? '1 ejercicio' : n + ' ejercicios');

function coverage(row: StationParticipation) {
  if (!row.completeRecord) return 'Detalle incompleto';
  const sum = row.activities.reduce(
    (v, a) => ({ total: v.total + a.total, answered: v.answered + a.answered }),
    { total: 0, answered: 0 },
  );
  if (row.activities.every((a) => a.state === 'skipped')) return 'Participación omitida';
  return sum.answered + ' de ' + sum.total + ' ejercicios respondidos';
}
export function StationResultsCard({
  row,
  finish,
}: {
  row: StationParticipation;
  finish: boolean;
}) {
  const { selection } = useSelection();
  const station = stations.find((s) => s.id === row.station)!;
  const content = (
    <>
      <StationMark station={station} />
      <div>
        <strong>{station.name}</strong>
        <p>{finish ? 'Cerrada' : coverage(row)}</p>
      </div>
    </>
  );
  if (finish)
    return (
      <li className="results-card">
        {content}
        <Icon name="check" />
      </li>
    );
  return (
    <li>
      <Link
        className="results-card"
        id={'result-' + station.id}
        to={'/recorrido/resultados/' + topics[station.id].slug}
        state={{ selection }}
      >
        {content}
        <Icon name="chevron" />
      </Link>
    </li>
  );
}

function ActivityObservation({
  item,
  name,
  order,
}: {
  item: ActivityParticipation;
  name: string;
  order: number;
}) {
  return (
    <li className="results-card">
      <span className="activity-number" aria-hidden="true">
        {String(order).padStart(2, '0')}
      </span>
      <div>
        <h3>{name}</h3>
        <strong className="participation-tag">{labels[item.state]}</strong>
        <p>
          Respondiste {item.answered} de {item.total} ejercicios.
        </p>
        {item.skippedItems > 0 && (
          <p>Omitiste {quantity(item.skippedItems)} de forma individual.</p>
        )}
        {item.skippedRemainder > 0 && (
          <p>Al cerrar la actividad, elegiste omitir {quantity(item.skippedRemainder)}.</p>
        )}
      </div>
    </li>
  );
}

export function StationDetail({ row }: { row: StationParticipation }) {
  const topic = topics[row.station];
  return (
    <>
      <p className="results-lead">Estación cerrada · {coverage(row)}</p>
      {!row.completeRecord && (
        <p className="results-note">
          Falta información para describir{' '}
          {row.activities.length ? 'todas las actividades' : 'tu participación en esta estación'}.
          Una actividad sin información no cuenta como omitida.
        </p>
      )}
      {row.activities.length > 0 && (
        <section>
          <h2>Tu participación por actividad</h2>
          <ol className="results-grid">
            {Object.entries(topic.activities).map(([key, name], idx) => {
              const item = row.activities.find((a) => a.activity === key);
              return item ? (
                <ActivityObservation key={key} item={item} name={name} order={idx + 1} />
              ) : null;
            })}
          </ol>
        </section>
      )}
      <section className="results-note">
        <Icon name="compass" />
        <div>
          <h2>Formatos para explorar</h2>
          <p>{topic.tip}</p>
        </div>
      </section>
    </>
  );
}
