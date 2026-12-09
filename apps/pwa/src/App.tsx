import { IonApp } from '@ionic/react';
import { BrowserRouter } from 'react-router-dom';
import { RouteFocus } from './components/accessibility/RouteFocus';
import { AppRoutes } from './routes/AppRoutes';

export function App() {
  return (
    <IonApp>
      <BrowserRouter>
        <AppRoutes />
        <RouteFocus />
      </BrowserRouter>
    </IonApp>
  );
}
