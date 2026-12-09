import { Route, Routes } from 'react-router-dom';
import { NavigationCheckPage } from '../app/NavigationCheckPage';
import { NotFoundPage } from '../app/NotFoundPage';
import { StarterPage } from '../app/StarterPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<StarterPage />} />
      <Route path="/verification" element={<NavigationCheckPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
