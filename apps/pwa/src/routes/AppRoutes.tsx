import { Route, Routes } from 'react-router-dom';
import { NavigationCheckPage } from '../app/NavigationCheckPage';
import { NotFoundPage } from '../app/NotFoundPage';
import { StarterPage } from '../app/StarterPage';
import { OfflinePage } from '../pwa/OfflinePage';
import { useOnlineStatus } from '../pwa/useOnlineStatus';

export function AppRoutes() {
  const online = useOnlineStatus();
  return (
    <Routes>
      <Route path="/" element={online ? <StarterPage /> : <OfflinePage />} />
      <Route path="/offline" element={<OfflinePage />} />
      <Route path="/verification" element={<NavigationCheckPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
