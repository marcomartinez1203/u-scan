import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PageLayout } from '../../layouts/PageLayout';
import { Icon } from '../../components/ui/Icon';
import { Dialog } from '../../components/ui/Dialog';
import { GuideNote } from '../../components/common/GuideNote';
import { stations } from '../screening/stations';
import { StationMark } from '../screening/StationNode';
import { TrailLandscape } from './TrailLandscape';
export function WelcomePage() {
  const [how, setHow] = useState(false);
  return (
    <PageLayout title="Bienvenida" customHeading>
      <section className="hero" aria-labelledby="page-title">
        <div className="hero-copy">
          <p className="overline">
            <Icon name="compass" />
            Bienvenida a U-Scan
          </p>
          <h1 id="page-title" tabIndex={-1}>
            Explora a <em>tu ritmo.</em>
          </h1>
          <p className="hero-description">
            Conoce cuatro estaciones para descubrir cómo interactúas con tu entorno universitario y
            qué apoyos podrían acompañarte.
          </p>
          <div className="hero-actions">
            <Link className="button" to="/recorrido">
              Explorar mi recorrido
              <Icon name="arrow" />
            </Link>
            <button className="text-button" onClick={() => setHow(true)}>
              Cómo funciona
            </button>
            <Link className="text-button" to="/orientacion" state={{ fromApp: true }}>
              Opciones de apoyo
            </Link>
            <Link className="text-button" to="/apoyo">
              Apoyo institucional
            </Link>
          </div>
        </div>
        <TrailLandscape />
      </section>
      <section className="stations-overview" aria-labelledby="stations-title">
        <div className="section-title">
          <span className="section-symbol">
            <Icon name="route" />
          </span>
          <div>
            <h2 id="stations-title">Las cuatro estaciones</h2>
            <p>Selecciona una estación para conocerla.</p>
          </div>
        </div>
        <ul className="station-grid">
          {stations.map((s) => (
            <li key={s.id}>
              <Link to={'/recorrido?estacion=' + s.id} className={'station-card ' + s.id}>
                <StationMark station={s} />
                <span>
                  <strong>{s.name}</strong>
                  <small>{s.summary}</small>
                </span>
                <Icon name="chevron" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {how && (
        <Dialog title="Cómo funciona el recorrido" onClose={() => setHow(false)}>
          <GuideNote>Con Tuki puedes conocer las estaciones en el orden que prefieras.</GuideNote>
          <p>
            Abre el mapa y selecciona una estación para leer su descripción. También puedes cambiar
            a la vista de lista.
          </p>
          <Link className="button" to="/recorrido">
            Ver mi recorrido
            <Icon name="arrow" />
          </Link>
        </Dialog>
      )}
    </PageLayout>
  );
}
