import { IonContent, IonPage } from '@ionic/react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { MainNavigation } from '../components/common/MainNavigation';
import { SkipLink } from '../components/accessibility/SkipLink';
import { usePreferences } from '../components/accessibility/preferences';
import { Dialog } from '../components/ui/Dialog';
import { Icon } from '../components/ui/Icon';
import { useAuth } from '../features/auth/context';
import { PwaStatus } from '../pwa/PwaStatus';

export function PageLayout({
  title,
  children,
  customHeading = false,
  institutionalNav,
}: {
  title: string;
  children: ReactNode;
  customHeading?: boolean;
  institutionalNav?: ReactNode;
}) {
  const [settings, setSettings] = useState(false);
  const { linear, setLinear } = usePreferences();
  const { session, access } = useAuth();
  useEffect(() => {
    document.title = title + ' | U-Scan';
  }, [title]);
  return (
    <IonPage>
      <IonContent role="presentation">
        <div className={institutionalNav ? 'app-shell inst-shell' : 'app-shell'}>
          <SkipLink targetId="main-content" />
          <header className="app-header">
            <div className="header-inner">
              <Link className="brand" to="/" aria-label="U-Scan, bienvenida">
                <span className="brand-mark">
                  <Icon name="compass" />
                </span>
                U-Scan
              </Link>
              {institutionalNav ? <strong>Bienestar Universitario</strong> : <MainNavigation />}
              {session && access.status === 'ready' && (
                <span className="session-badge">
                  <Icon name="check" />
                  Sesión activa
                </span>
              )}
              <button
                className="access-button"
                aria-label="Accesibilidad"
                onClick={() => setSettings(true)}
              >
                <Icon name="access" />
                <span>Accesibilidad</span>
              </button>
            </div>
          </header>
          {institutionalNav}
          <main
            id="main-content"
            className={customHeading ? '' : 'auxiliary'}
            tabIndex={-1}
            aria-labelledby="page-title"
          >
            <PwaStatus />
            {!customHeading && (
              <h1 id="page-title" tabIndex={-1}>
                {title}
              </h1>
            )}
            {children}
          </main>
          <footer className="app-footer">
            <Icon name="school" />
            <span>
              Universidad Popular del Cesar <span className="footer-dot">·</span> Seccional
              Aguachica
            </span>
          </footer>
          {settings && (
            <Dialog title="Accesibilidad" onClose={() => setSettings(false)}>
              <label className="preference">
                <input
                  type="checkbox"
                  checked={linear}
                  onChange={(e) => setLinear(e.target.checked)}
                />
                Mostrar el recorrido en lista
              </label>
              <p>La lista conserva las cuatro estaciones y todas las opciones del mapa.</p>
            </Dialog>
          )}
        </div>
      </IonContent>
    </IonPage>
  );
}
