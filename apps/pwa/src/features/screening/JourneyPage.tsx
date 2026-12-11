import { useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { PageLayout } from '../../layouts/PageLayout';
import { Icon } from '../../components/ui/Icon';
import { Dialog } from '../../components/ui/Dialog';
import { GuideNote } from '../../components/common/GuideNote';
import { usePreferences } from '../../components/accessibility/preferences';
import { stations } from './stations';
import { StationNode } from './StationNode';

export function JourneyPage() {
  const [params, setParams] = useSearchParams();
  const station = stations.find((s) => s.id === params.get('estacion'));
  const [viewed, setViewed] = useState<ReadonlySet<string>>(() => new Set());
  const { linear, setLinear } = usePreferences();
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
      </div>
      <div className={'journey-board ' + (linear ? 'linear' : 'mapped')}>
        <ul className="station-trail" aria-label="Estaciones disponibles">
          {stations.map((s) => (
            <li key={s.id}>
              <StationNode
                station={s}
                viewed={viewed.has(s.id)}
                onSelect={() => setParams({ estacion: s.id }, { replace: true })}
              />
            </li>
          ))}
        </ul>
      </div>
      <GuideNote title="Tuki te acompaña">
        El mapa marca las descripciones que abras durante esta visita. Puedes volver a leerlas
        cuando quieras.
      </GuideNote>
      {station && (
        <Dialog
          title={'Estación ' + station.name.toLowerCase()}
          onClose={() => {
            setViewed((previous) => new Set(previous).add(station.id));
            setParams({}, { replace: true });
          }}
        >
          <GuideNote>{station.description}</GuideNote>
          <div className="hint">
            <Icon name="info" />
            La actividad de esta estación aún no está habilitada.
          </div>
        </Dialog>
      )}
    </PageLayout>
  );
}
