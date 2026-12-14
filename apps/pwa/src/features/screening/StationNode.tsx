import { Icon } from '../../components/ui/Icon';
import type { Station } from './stations';
export function StationMark({ station }: { station: Station }) {
  return (
    <span className={'station-mark ' + station.id}>
      <Icon name={station.id} />
    </span>
  );
}
export function StationNode({
  station,
  state,
  name,
  onSelect,
}: {
  station: Station;
  state: 'pending' | 'in_progress' | 'completed';
  name: string;
  onSelect: () => void;
}) {
  return (
    <button className="station-node" data-state={state} onClick={onSelect}>
      <StationMark station={station} />
      <span className="node-label">
        <strong>{name}</strong>
        <span className="node-state">
          {state === 'completed' && <Icon name="check" />}
          {state === 'completed'
            ? 'Completada'
            : state === 'in_progress'
              ? 'En progreso'
              : 'Pendiente'}
        </span>
      </span>
    </button>
  );
}
