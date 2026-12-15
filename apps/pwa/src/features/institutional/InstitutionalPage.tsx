import { useState } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { StaffRole } from '@u-scan/shared';
import { useAuth } from '../auth/context';
import { PageLayout } from '../../layouts/PageLayout';
import { Icon } from '../../components/ui/Icon';
import { useOnlineStatus } from '../../pwa/useOnlineStatus';
import { Dashboard } from './dashboard/Dashboard';
import { Queue } from './referrals/Queue';
import { roles } from './labels';
import './institutional.css';

const sections = {
  '': { name: 'Resumen', icon: 'home' },
  solicitudes: { name: 'Solicitudes', icon: 'list' },
  estudiantes: { name: 'Estudiantes', icon: 'school' },
  seguimiento: { name: 'Seguimiento', icon: 'route' },
  reportes: { name: 'Reportes', icon: 'technological' },
} as const;
type Section = keyof typeof sections;
const pages: Record<StaffRole, Section[]> = {
  coordinator: ['', 'solicitudes', 'reportes'],
  advisor: ['solicitudes', 'estudiantes', 'seguimiento'],
};
const base = '/institucional';
const path = (key: Section) => (key ? base + '/' + key : base);
export default function InstitutionalPage() {
  const { access, session } = useAuth();
  const online = useOnlineStatus();
  if (!online || !session || access.status !== 'ready')
    return (
      <PageLayout title="Bienestar Universitario">
        <p role="status">Necesitas conexión para verificar tus permisos.</p>
      </PageLayout>
    );
  const { advisor, coordinator } = access.permissions;
  if (!advisor && !coordinator) return <Navigate replace to="/cuenta" />;
  return (
    <Panel
      key={[session.user.id, advisor, coordinator, session.expires_at].join(':')}
      advisor={advisor}
      coordinator={coordinator}
      token={session.access_token}
    />
  );
}
function Panel({
  advisor,
  coordinator,
  token,
}: {
  advisor: boolean;
  coordinator: boolean;
  token: string;
}) {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const section = pathname.slice(base.length + 1).replace(/\/$/, '') as Section;
  const [menu, setMenu] = useState(false);
  const professionalView =
    section === 'solicitudes' ? state?.professional === true : pages.advisor.includes(section);
  const role: StaffRole = advisor && (!coordinator || professionalView) ? 'advisor' : 'coordinator';
  if (!pages[role].includes(section))
    return <Navigate replace to={path(role === 'advisor' ? 'solicitudes' : '')} />;
  const scope = { role, token };
  const title = sections[section].name;
  const navigation = (
    <aside className="inst-side">
      <div className="inst-line">
        <span className="inst-role">
          <Icon name="school" />
          {roles[role]}
        </span>
        <button
          className="inst-menu"
          aria-expanded={menu}
          aria-controls="inst-links"
          onClick={() => setMenu(!menu)}
        >
          Menú <Icon name="list" />
        </button>
      </div>
      <nav aria-label="Bienestar Universitario" id="inst-links" className={menu ? 'expanded' : ''}>
        {pages[role].map((key) => (
          <NavLink
            end
            key={key}
            to={path(key)}
            state={{ professional: role === 'advisor' }}
            onClick={() => {
              setMenu(false);
            }}
          >
            <Icon name={sections[key].icon} />
            {sections[key].name}
          </NavLink>
        ))}
        {advisor && coordinator && (
          <button
            onClick={() => {
              setMenu(false);
              navigate(path(role === 'advisor' ? '' : 'solicitudes'), {
                state: { professional: role === 'coordinator' },
              });
            }}
          >
            Cambiar a {role === 'advisor' ? 'coordinación' : 'profesional'}
          </button>
        )}
        <Link to="/cuenta">
          <Icon name="compass" /> Mi cuenta
        </Link>
      </nav>
    </aside>
  );
  return (
    <PageLayout title={title} institutionalNav={navigation} customHeading>
      <div className="inst-body" key={role + section}>
        <div>
          <p className="inst-kicker">Bienestar Universitario</p>
          <h1 tabIndex={-1} id="page-title">
            {title}
          </h1>
        </div>
        {!section || section === 'reportes' ? (
          <Dashboard scope={scope} report={section === 'reportes'} />
        ) : (
          <Queue scope={scope} section={section} />
        )}
      </div>
    </PageLayout>
  );
}
