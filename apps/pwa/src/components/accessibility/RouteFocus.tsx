import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

export function RouteFocus() {
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      document.querySelector<HTMLElement>('main h1')?.focus();
      previousPath.current = pathname;
    }
  }, [pathname]);

  return null;
}
