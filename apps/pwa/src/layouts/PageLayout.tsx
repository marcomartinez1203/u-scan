import { IonContent, IonPage } from '@ionic/react';
import { useEffect, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { SkipLink } from '../components/accessibility/SkipLink';
import { PwaStatus } from '../pwa/PwaStatus';

interface PageLayoutProps {
  title: string;
  children: ReactNode;
}

export function PageLayout({ title, children }: PageLayoutProps) {
  useEffect(() => {
    document.title = `${title} | U-Scan`;
  }, [title]);

  return (
    <IonPage>
      <IonContent role="presentation">
        <div className="app-shell">
          <SkipLink targetId="main-content" />
          <header className="app-header">
            <p className="app-name">U-Scan</p>
            <nav aria-label="Navegación principal">
              <NavLink to="/" end>
                Inicio
              </NavLink>
              <NavLink to="/verification">Verificación</NavLink>
            </nav>
          </header>
          <PwaStatus />
          <main id="main-content" tabIndex={-1} aria-labelledby="page-title">
            <h1 id="page-title" tabIndex={-1}>
              {title}
            </h1>
            {children}
          </main>
          <footer className="app-footer">Versión provisional de desarrollo.</footer>
        </div>
      </IonContent>
    </IonPage>
  );
}
