import { Route, Routes } from 'react-router-dom';
import { NavigationCheckPage } from '../app/NavigationCheckPage';
import { NotFoundPage } from '../app/NotFoundPage';
import { WelcomePage } from '../features/onboarding/WelcomePage';
import { JourneyPage } from '../features/screening/JourneyPage';
import { OfflinePage } from '../pwa/OfflinePage';
import { useOnlineStatus } from '../pwa/useOnlineStatus';
import { AuthForm } from '../features/auth/AuthForm';
import { AuthCallback } from '../features/auth/AuthCallback';
import { AccountPage, RequireAccount } from '../features/auth/AccountPage';
import { StudentProfilePage } from '../features/student-profile/StudentProfilePage';

export function AppRoutes() {
  const online = useOnlineStatus();
  return (
    <Routes>
      <Route path="/" element={online ? <WelcomePage /> : <OfflinePage />} />
      <Route path="/auth/ingreso" element={<AuthForm key="login" mode="login" />} />
      <Route path="/auth/registro" element={<AuthForm key="register" mode="register" />} />
      <Route path="/auth/recuperar" element={<AuthForm key="forgot" mode="forgot" />} />
      <Route path="/auth/confirmar" element={<AuthCallback />} />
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
        path="/recorrido"
        element={
          <RequireAccount student>
            <JourneyPage />
          </RequireAccount>
        }
      />
      <Route path="/offline" element={<OfflinePage />} />
      <Route path="/verification" element={<NavigationCheckPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
