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
  viewed,
  onSelect,
}: {
  station: Station;
  viewed: boolean;
  onSelect: () => void;
}) {
  return (
    <button className="station-node" onClick={onSelect}>
      <StationMark station={station} />
      <span className="node-label">
        <strong>{station.name}</strong>
        <span className="node-state">
          {viewed && <Icon name="check" />}
          {viewed ? 'Descripción vista' : 'Por explorar'}
        </span>
      </span>
    </button>
  );
}
