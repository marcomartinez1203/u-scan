import { IonApp } from '@ionic/react';
import { BrowserRouter } from 'react-router-dom';
import { RouteFocus } from './components/accessibility/RouteFocus';
import { AppRoutes } from './routes/AppRoutes';
import { PwaProvider } from './pwa/PwaProvider';
import { useState } from 'react';
import { Preferences } from './components/accessibility/preferences';
import { AuthProvider } from './features/auth/AuthProvider';

export function App() {
  const [linear, setLinear] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  return (
    <IonApp>
      <BrowserRouter>
        <PwaProvider>
          <Preferences.Provider value={{ linear, setLinear }}>
            <AuthProvider>
              <AppRoutes />
            </AuthProvider>
          </Preferences.Provider>
          <RouteFocus />
        </PwaProvider>
      </BrowserRouter>
    </IonApp>
  );
}
