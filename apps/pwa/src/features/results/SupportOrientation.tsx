import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PageLayout } from '../../layouts/PageLayout';
import { GuideNote } from '../../components/common/GuideNote';
import { Icon } from '../../components/ui/Icon';
import { stations } from '../screening/stations';
import { StationMark } from '../screening/StationNode';
import { topics } from './catalog';
import './results.css';

export default function SupportOrientation() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  return (
    <PageLayout title="Opciones de apoyo" customHeading>
      <div className="results-shell">
        <p className="overline">
          <Icon name="compass" /> Orientación
        </p>
        <h1 ref={title} id="page-title" tabIndex={-1}>
          Opciones de apoyo
        </h1>
        <GuideNote title="Tú decides">
          Puedes conocer estas opciones aunque no hayas hecho el recorrido.
        </GuideNote>
        <ul className="results-grid" aria-label="Formatos y recursos accesibles">
          {stations.map((station) => (
            <li key={station.id} className="results-card">
              <StationMark station={station} />
              <div>
                <h2>{topics[station.id].title}</h2>
                <p>{topics[station.id].tip}</p>
              </div>
            </li>
          ))}
        </ul>
        <section id="bienestar" className="results-note">
          <Icon name="school" />
          <div>
            <h2>Bienestar Universitario</h2>
            <p>
              Consulta las opciones de tu sede sin compartir tu recorrido. Puedes pedir apoyo aunque
              no hayas empezado las estaciones.
            </p>
            <Link className="text-button" to="/apoyo">
              Ir a Apoyo institucional
            </Link>
          </div>
        </section>
        <div className="results-actions">
          {state?.fromApp ? (
            <button className="text-button" onClick={() => void navigate(-1)}>
              Volver
            </button>
          ) : (
            <Link className="text-button" to="/">
              Volver a Bienvenida
            </Link>
          )}
        </div>
      </div>
    </PageLayout>
  );
}
