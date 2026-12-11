import { NavLink } from 'react-router-dom';
import { Icon } from '../ui/Icon';
import { useAuth } from '../../features/auth/context';
export function MainNavigation() {
  const { session } = useAuth();
  return (
    <nav className="main-nav" aria-label="Navegación principal">
      <NavLink to="/" end>
        <Icon name="home" />
        Bienvenida
      </NavLink>
      <NavLink to="/recorrido">
        <Icon name="route" />
        Mi recorrido
      </NavLink>
      <NavLink to={session ? '/cuenta' : '/auth/ingreso'}>
        {session ? 'Mi cuenta' : 'Ingresar'}
      </NavLink>
    </nav>
  );
}
