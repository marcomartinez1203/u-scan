import { useCallback, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { GuideNote } from '../../components/common/GuideNote';
import { Icon } from '../../components/ui/Icon';
import { cancel, detail, list } from './support-api';
import { useSupport } from './useSupport';
import { Timeline, Status, SupportLayout } from './SupportLayout';

interface Props {
  token: string;
  select: (id: string) => void;
}
export function Requests({ token, history, select }: Props & { history: boolean }) {
  const [offset, setOffset] = useState(0);
  const load = useCallback(
    (signal: AbortSignal) => list(token, signal, history, offset),
    [token, history, offset],
  );
  const { data, error, reload } = useSupport(load);
  function page(next: number) {
    setOffset(next);
    reload();
    document.getElementById('page-title')?.focus();
  }
  return (
    <SupportLayout title={history ? 'Historial' : 'Mis solicitudes'} error={error} reload={reload}>
      {data && (
        <>
          {data.limited && (
            <p role="status">
              Acceso limitado. Hay solicitudes cuya autorización original ya no está vigente.
            </p>
          )}
          {!data.items.length && !data.limited && (
            <GuideNote title={history ? 'Sin solicitudes cerradas' : 'Sin solicitudes abiertas'}>
              {history
                ? 'Aquí verás las solicitudes finalizadas o canceladas.'
                : 'Puedes explorar las opciones cuando quieras.'}
            </GuideNote>
          )}
          {data.items.map((item) => (
            <button key={item.id} className="support-card" onClick={() => select(item.id)}>
              <span>
                <Status item={item} />
                <span>Consultar detalle</span>
              </span>
              <Icon name="chevron" />
            </button>
          ))}
          {offset > 0 && <Button onClick={() => page(Math.max(0, offset - 10))}>Anteriores</Button>}
          {data.next !== null && <Button onClick={() => page(data.next ?? 0)}>Siguientes</Button>}
          <Link className="button" to={history ? '/apoyo/solicitudes' : '/apoyo/historial'}>
            {history ? 'Ver mis solicitudes' : 'Ver historial'}
          </Link>
          <Link className="text-button" to="/apoyo/opciones">
            Ver opciones de apoyo
          </Link>
          <Link className="text-button" to="/autorizaciones">
            Mis autorizaciones
          </Link>
        </>
      )}
    </SupportLayout>
  );
}
export function RequestDetail({
  token,
  id,
  receipt,
  select,
}: Props & { id: string; receipt: boolean }) {
  const load = useCallback((signal: AbortSignal) => detail(token, signal, id), [token, id]);
  const { data, error, busy, reload, write } = useSupport(load);
  const [confirm, setConfirm] = useState<number | null>(null),
    [notice, setNotice] = useState('');
  const key = useRef<{ revision: number; operation: string } | null>(null);
  function confirmCancel(revision: number) {
    if (key.current?.revision !== revision)
      key.current = { revision, operation: crypto.randomUUID() };
    const operation = key.current.operation;
    setConfirm(null);
    void write(
      (signal) => cancel(token, signal, id, revision, operation),
      () => {
        setNotice('Cancelación registrada. Tu autorización de acompañamiento se conserva.');
        reload();
        document.getElementById('page-title')?.focus();
      },
    );
  }
  return (
    <SupportLayout
      title={receipt ? 'Solicitud recibida' : 'Estado de la solicitud'}
      error={error}
      reload={reload}
    >
      {data && (
        <>
          {notice && <p role="status">{notice}</p>}
          {receipt && (
            <GuideNote title="Ya quedó registrada">
              Puedes consultar su estado en Mis solicitudes.
            </GuideNote>
          )}
          <div className="support-box">
            <Status item={data} />
          </div>
          {receipt ? (
            <Button onClick={() => select(id)}>Ver mi solicitud</Button>
          ) : (
            <>
              <h2>Seguimiento</h2>
              <Timeline item={data} />
              {!data.closedAt && (
                <>
                  <p>
                    Cancelar cierra solo esta solicitud. Tu autorización se gestiona por separado.
                  </p>
                  <button
                    className="text-button"
                    disabled={busy}
                    onClick={() => setConfirm(data.revision)}
                  >
                    {busy ? 'Cancelando…' : 'Cancelar esta solicitud'}
                  </button>
                </>
              )}
              <Link className="text-button" to="/autorizaciones">
                Gestionar autorización
              </Link>
            </>
          )}
          <Link
            className="text-button"
            to={data.closedAt ? '/apoyo/historial' : '/apoyo/solicitudes'}
          >
            {data.closedAt ? 'Ver historial' : 'Mis solicitudes'}
          </Link>
          {confirm === data.revision && !data.closedAt && (
            <Dialog title="¿Cancelar esta solicitud?" onClose={() => setConfirm(null)}>
              <p>Se cerrará tu solicitud de {data.name}. No podrás volver a abrirla.</p>
              <div className="consent-actions">
                <Button onClick={() => setConfirm(null)}>Mantener solicitud</Button>
                <Button onClick={() => confirmCancel(confirm)}>Confirmar cancelación</Button>
              </div>
            </Dialog>
          )}
        </>
      )}
    </SupportLayout>
  );
}
