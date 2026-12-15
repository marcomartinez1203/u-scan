import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { NavigationCheckPage } from '../app/NavigationCheckPage';
import { NotFoundPage } from '../app/NotFoundPage';
import { WelcomePage } from '../features/onboarding/WelcomePage';
import { JourneyPage } from '../features/screening/JourneyPage';
import { ResultsScope } from '../features/results/ResultsScope';

import { OfflinePage } from '../pwa/OfflinePage';
import { useOnlineStatus } from '../pwa/useOnlineStatus';
import { AuthForm } from '../features/auth/AuthForm';
import { AuthCallback } from '../features/auth/AuthCallback';
import { AccountPage, RequireAccount } from '../features/auth/AccountPage';
import { StudentProfilePage } from '../features/student-profile/StudentProfilePage';
import { ConsentsPage } from '../features/consents/ConsentsPage';

const ResultsPage = lazy(() => import('../features/results/ResultsPage'));
const SupportOrientation = lazy(() => import('../features/results/SupportOrientation'));
const SupportPage = lazy(() => import('../features/support/SupportPage'));
const InstitutionalPage = lazy(() => import('../features/institutional/InstitutionalPage'));
const VisualPage = lazy(async () => {
  const { VisualPage } = await import('../features/screening/visual/VisualPage');
  return { default: VisualPage };
});

const AuditoryPage = lazy(() => import('../features/screening/auditory/AuditoryPage'));
const TechnologicalPage = lazy(
  () => import('../features/screening/technological/TechnologicalPage'),
);
const CognitivePage = lazy(() => import('../features/screening/cognitive/CognitivePage'));
export function AppRoutes() {
  const online = useOnlineStatus();
  return (
    <Routes>
      <Route path="/" element={online ? <WelcomePage /> : <OfflinePage />} />
      <Route path="/auth/ingreso" element={<AuthForm key="login" mode="login" />} />
      <Route path="/auth/registro" element={<AuthForm key="register" mode="register" />} />
      <Route path="/auth/reenviar" element={<AuthForm key="resend" mode="resend" />} />
      <Route path="/auth/recuperar" element={<AuthForm key="forgot" mode="forgot" />} />
      <Route path="/auth/confirmar" element={<AuthCallback />} />
      <Route
        path="/autorizaciones"
        element={
          <RequireAccount>
            <ConsentsPage />
          </RequireAccount>
        }
      />
      <Route
        path="/perfil"
        element={
          <RequireAccount>
            <StudentProfilePage />
          </RequireAccount>
        }
      />
      <Route
        path="/identificacion"
        element={
          <RequireAccount>
            <StudentProfilePage edit />
          </RequireAccount>
        }
      />
      <Route path="/auth/nueva-clave" element={<AuthForm key="reset" mode="reset" />} />
      <Route
        path="/cuenta"
        element={
          <RequireAccount>
            <AccountPage />
          </RequireAccount>
        }
      />
      <Route
        path="/institucional/*"
        element={
          <RequireAccount>
            <Suspense fallback={<p role="status">Verificando acceso institucional…</p>}>
              <InstitutionalPage />
            </Suspense>
          </RequireAccount>
        }
      />
      <Route
        path="/apoyo/*"
        element={
          <Suspense fallback={<p role="status">Cargando apoyo…</p>}>
            <SupportPage />
          </Suspense>
        }
      />
      <Route element={<ResultsScope />}>
        <Route
          path="/orientacion"
          element={
            <Suspense fallback={<p role="status">Cargando orientación…</p>}>
              <SupportOrientation />
            </Suspense>
          }
        />
        {(['finalizacion', 'resultados', 'resultados/:estacion'] as const).map((path) => (
          <Route
            key={path}
            path={'/recorrido/' + path}
            element={
              <RequireAccount student>
                <Suspense fallback={<p role="status">Cargando participación…</p>}>
                  <ResultsPage finish={path === 'finalizacion'} />
                </Suspense>
              </RequireAccount>
            }
          />
        ))}
        <Route
          path="/recorrido"
          element={
            <RequireAccount student>
              <JourneyPage />
            </RequireAccount>
          }
        />
      </Route>
      <Route
        path="/recorrido/visual"
        element={
          <RequireAccount student>
            <Suspense fallback={<p role="status">Cargando la estación visual…</p>}>
              <VisualPage />
            </Suspense>
          </RequireAccount>
        }
      />
      <Route
        path="/recorrido/auditiva"
        element={
          <RequireAccount student>
            <Suspense fallback={<p role="status">Cargando la estación auditiva…</p>}>
              <AuditoryPage />
            </Suspense>
          </RequireAccount>
        }
      />
      <Route
        path="/recorrido/cognitiva"
        element={
          <RequireAccount student>
            <Suspense fallback={<p role="status">Cargando la estación cognitiva…</p>}>
              <CognitivePage />
            </Suspense>
          </RequireAccount>
        }
      />
      <Route
        path="/recorrido/tecnologica"
        element={
          <RequireAccount student>
            <Suspense fallback={<p role="status">Cargando la estación tecnológica…</p>}>
              <TechnologicalPage />
            </Suspense>
          </RequireAccount>
        }
      />
      <Route path="/offline" element={<OfflinePage />} />
      <Route path="/verification" element={<NavigationCheckPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
