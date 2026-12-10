import { IonApp } from '@ionic/react';
import { BrowserRouter } from 'react-router-dom';
import { RouteFocus } from './components/accessibility/RouteFocus';
import { AppRoutes } from './routes/AppRoutes';
import { PwaProvider } from './pwa/PwaProvider';

export function App() {
  return (
    <IonApp>
      <BrowserRouter>
        <PwaProvider>
          <AppRoutes />
          <RouteFocus />
        </PwaProvider>
      </BrowserRouter>
    </IonApp>
  );
}
