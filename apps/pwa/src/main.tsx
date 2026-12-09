import { setupIonicReact } from '@ionic/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './config/env';

import '@ionic/react/css/core.css';
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';
import './theme/variables.css';
import './theme/global.css';

// La base web no necesita transiciones de página ni gestos nativos.
setupIonicReact({ animated: false });

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('No se encontró el contenedor principal de U-Scan.');

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
