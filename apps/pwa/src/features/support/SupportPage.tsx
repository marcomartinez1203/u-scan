import { useCallback, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { SupportType } from '@u-scan/shared';
import { GuideNote } from '../../components/common/GuideNote';
import { Icon } from '../../components/ui/Icon';
import { Button } from '../../components/ui/Button';
import { useOnlineStatus } from '../../pwa/useOnlineStatus';
import { useAuth } from '../auth/context';
import { RequireAccount } from '../auth/AccountPage';
import { SupportLayout } from './SupportLayout';
import { Apply } from './Apply';
import { Requests, RequestDetail } from './Requests';
import { catalog } from './support-api';
import { useSupport } from './useSupport';
import './support.css';

function Home() {
  const { session } = useAuth();
  return (
    <SupportLayout title="Apoyo">
      <GuideNote title="Tú decides">
        Puedes pedir apoyo aunque no hayas hecho el recorrido.
      </GuideNote>
      <Link className="support-card" to="/apoyo/opciones">
        <Icon name="compass" />
        <span>
          <strong>Explorar opciones</strong>
          {session ? 'Conoce la finalidad de cada apoyo.' : 'Ingresa para consultar el catálogo.'}
        </span>
        <Icon name="chevron" />
      </Link>
      <Link className="support-card" to="/apoyo/solicitudes">
        <Icon name="list" />
        <span>
          <strong>Mis solicitudes</strong>Consulta el estado y el historial.
        </span>
        <Icon name="chevron" />
      </Link>
      <Link className="support-card" to="/orientacion" state={{ fromApp: true }}>
        <Icon name="school" />
        <span>
          <strong>Orientación</strong>Consulta las guías sin iniciar sesión.
        </span>
        <Icon name="chevron" />
      </Link>
      <Link className="text-button" to="/">
        Volver a Bienvenida
      </Link>
    </SupportLayout>
  );
}
function Options({ token, choose }: { token: string; choose: (item: SupportType) => void }) {
  const load = useCallback((signal: AbortSignal) => catalog(token, signal), [token]);
  const { data, error, reload } = useSupport(load);
  return (
    <SupportLayout title="Opciones de apoyo" error={error} reload={reload}>
      {data && (
        <>
          {data.length ? (
            <>
              <p>Conoce la finalidad de cada opción antes de elegir.</p>
              {data.map((item) => (
                <button className="support-card" key={item.id} onClick={() => choose(item)}>
                  <Icon name="school" />
                  <span>
                    <strong>{item.name}</strong>
                    {item.purpose}
                  </span>
                  <Icon name="chevron" />
                </button>
              ))}
            </>
          ) : (
            <div className="support-box">
              <h2>Sin opciones publicadas</h2>
              <p>Por ahora no hay opciones para solicitar desde U-Scan en la sede Aguachica.</p>
            </div>
          )}
          <Link className="button" to="/orientacion" state={{ fromApp: true }}>
            Ver orientación
          </Link>
        </>
      )}
    </SupportLayout>
  );
}

function Personal({ token, student }: { token: string; student: boolean }) {
  const { pathname, key, state } = useLocation();
  const navigate = useNavigate();
  // Solo el identificador efímero viaja en el historial de navegación.
  const [choices] = useState(() => new Map<string, SupportType>());
  const [requests] = useState(() => new Map<string, string>());
  const choice = choices.get(state?.ref);
  const request = requests.get(state?.ref);
  const select = (id: string, receipt = false) => {
    const ref = crypto.randomUUID();
    requests.set(ref, id);
    if (receipt) choices.clear();
    void navigate(receipt ? '/apoyo/recepcion' : '/apoyo/solicitudes/detalle', {
      state: { ref },
      replace: receipt,
    });
  };
  if (pathname === '/apoyo/opciones')
    return (
      <Options
        token={token}
        choose={(type) => {
          const ref = crypto.randomUUID();
          choices.clear();
          choices.set(ref, type);
          void navigate('/apoyo/opciones/detalle', { state: { ref } });
        }}
      />
    );
  if (pathname === '/apoyo/opciones/detalle' || pathname === '/apoyo/solicitar') {
    if (!choice) return <Navigate replace to="/apoyo/opciones" />;
    if (pathname.endsWith('detalle'))
      return (
        <SupportLayout title="Detalle del apoyo">
          <div className="support-box">
            <h2>{choice.name}</h2>
            <p>{choice.purpose}</p>
          </div>
          <GuideNote title="¿Qué pasará si continúas?">
            La solicitud no incluye respuestas ni resultados. Una vez que te asignen un profesional,
            podrás compartir un resumen opcional desde «Mi participación».
          </GuideNote>
          {student ? (
            <Button
              onClick={() => void navigate('/apoyo/solicitar', { state: { ref: state.ref } })}
            >
              Elegir esta opción
            </Button>
          ) : (
            <Link className="button" to="/identificacion">
              Revisar mi vinculación
            </Link>
          )}
          <Link className="text-button" to="/apoyo/opciones">
            Volver a las opciones
          </Link>
        </SupportLayout>
      );
    if (student)
      return <Apply key={key} token={token} type={choice} received={(id) => select(id, true)} />;
  }
  if (!student)
    return (
      <SupportLayout title="Mis solicitudes">
        <GuideNote>
          Para enviar y consultar solicitudes necesitas un perfil estudiantil vinculado. Puedes leer
          las guías en cualquier momento.
        </GuideNote>
        <Link className="button" to="/identificacion">
          Revisar mi vinculación
        </Link>
        <Link className="text-button" to="/orientacion">
          Ver orientación
        </Link>
      </SupportLayout>
    );
  if (pathname === '/apoyo/solicitudes' || pathname === '/apoyo/historial')
    return (
      <Requests key={key} token={token} history={pathname.endsWith('historial')} select={select} />
    );
  if (pathname === '/apoyo/recepcion' || pathname === '/apoyo/solicitudes/detalle') {
    if (!request) return <Navigate replace to="/apoyo/solicitudes" />;
    return (
      <RequestDetail
        key={key}
        token={token}
        id={request}
        receipt={pathname.endsWith('recepcion')}
        select={select}
      />
    );
  }
  return <Navigate replace to="/apoyo" />;
}
export default function SupportPage() {
  const { session, access } = useAuth();
  const { pathname } = useLocation();
  const online = useOnlineStatus();
  if (pathname === '/apoyo' || pathname === '/apoyo/') return <Home />;
  if (!online)
    return (
      <SupportLayout title="Sin conexión">
        <p role="status">
          Necesitas conexión para consultar o enviar solicitudes. Al volver, revisa Mis solicitudes
          antes de repetir un envío.
        </p>
      </SupportLayout>
    );
  return (
    <RequireAccount>
      {session && access.status === 'ready' && (
        <Personal
          key={session.user.id}
          token={session.access_token}
          student={access.permissions.student}
        />
      )}
    </RequireAccount>
  );
}
