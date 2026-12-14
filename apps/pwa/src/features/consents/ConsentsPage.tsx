import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { ConsentItem } from '@u-scan/shared';
import { PageLayout } from '../../layouts/PageLayout';
import { GuideNote } from '../../components/common/GuideNote';
import { Dialog } from '../../components/ui/Dialog';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../auth/context';
import { ConsentCard } from './ConsentCard';
import { ConsentHistory } from './ConsentHistory';
import { readConsents, saveChange, message, type Change } from './consent-api';
import { titles } from './consent-text';
import './consents.css';

export function ConsentsPage() {
  const { session, access } = useAuth();
  if (!session || access.status !== 'ready') return null;
  return (
    <PersonalConsents
      key={session.access_token}
      token={session.access_token}
      student={access.permissions.student}
    />
  );
}
function PersonalConsents({ token, student }: { token: string; student: boolean }) {
  const [items, setItems] = useState<ConsentItem[]>(),
    [revision, setRevision] = useState(0);
  const [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [change, setChange] = useState<Change | null>(null),
    [busy, setBusy] = useState(false),
    [showHistory, setShowHistory] = useState(false);
  const mutation = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    void readConsents(token, controller.signal)
      .then((rows) => {
        if (!controller.signal.aborted) setItems(rows);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(message(err));
      });
    return () => controller.abort();
  }, [revision, token]);
  useEffect(() => () => mutation.current?.abort(), []);
  function refresh() {
    setItems(undefined);
    setError('');
    setRevision((n) => n + 1);
  }
  async function confirm() {
    if (!change || mutation.current || !navigator.onLine) return;
    const controller = new AbortController();
    mutation.current = controller;
    setBusy(true);
    try {
      await saveChange(change, token, controller.signal);
      if (typeof BroadcastChannel === 'function') {
        const channel = new BroadcastChannel(
          change.purpose === 'screening' ? 'uscan-consent' : 'uscan-support',
        );
        channel.postMessage('refresh');
        channel.close();
      }
      if (controller.signal.aborted) return;
      setNotice(
        titles[change.purpose] +
          ' · ' +
          (change.kind === 'withdraw'
            ? 'Retirada registrada.'
            : change.kind === 'accepted'
              ? 'Aceptación registrada.'
              : 'Rechazo registrado.'),
      );
      refresh();
    } catch (err) {
      if (controller.signal.aborted) return;
      setNotice('');
      setItems(undefined);
      setError(message(err));
    } finally {
      if (!controller.signal.aborted) {
        mutation.current = null;
        setChange(null);
        setBusy(false);
        requestAnimationFrame(() => heading.current?.focus());
      }
    }
  }
  const action =
    change?.kind === 'withdraw'
      ? 'retirar la autorización'
      : change?.kind === 'accepted'
        ? 'aceptar'
        : 'rechazar';
  return (
    <PageLayout title="Mis autorizaciones" customHeading>
      <div className="consent-page">
        <h1 id="page-title" ref={heading} tabIndex={-1}>
          Mis autorizaciones
        </h1>
        <GuideNote title="Tú decides">
          Puedes decidir por separado sobre el tamizaje y el acompañamiento de Bienestar. Puedes
          pedir apoyo aunque no participes en las estaciones.
        </GuideNote>
        <p>
          Cada documento explica para qué se usarían tus datos. Retirar una autorización detiene su
          uso para esa finalidad en U-Scan. La solicitud de eliminación de datos es un trámite
          distinto.
        </p>
        {!student && (
          <p>Podrás registrar decisiones cuando la Universidad vincule tu perfil estudiantil.</p>
        )}
        {notice && <p role="status">{notice}</p>}
        {error ? (
          <>
            <p role="alert">{error}</p>
            <Button onClick={refresh}>Volver a consultar</Button>
          </>
        ) : !items ? (
          <p role="status">Consultando autorizaciones…</p>
        ) : (
          <>
            {items.map((item) => (
              <ConsentCard key={item.purpose} item={item} student={student} onChange={setChange} />
            ))}
            {student && (
              <>
                <Button aria-expanded={showHistory} onClick={() => setShowHistory((v) => !v)}>
                  {showHistory ? 'Ocultar historial' : 'Consultar historial'}
                </Button>
                {showHistory && (
                  <ConsentHistory key={revision} token={token} onChange={setChange} />
                )}
              </>
            )}
          </>
        )}
        <Link to="/perfil">Volver a mi perfil</Link>
      </div>
      {change && (
        <Dialog
          title={'Confirmar decisión de ' + titles[change.purpose].toLowerCase()}
          dismissible={!busy}
          onClose={() => setChange(null)}
        >
          <p>
            Has elegido {action} para {titles[change.purpose].toLowerCase()}, versión{' '}
            {change.version}.
          </p>
          {change.kind === 'accepted' && (
            <p>
              Al confirmar, autorizas el tratamiento de los datos descritos en esta versión para la
              finalidad elegida.
            </p>
          )}
          <p>Tu decisión sobre la otra finalidad se conserva.</p>
          <div className="consent-actions">
            <Button disabled={busy} onClick={() => setChange(null)}>
              Volver sin guardar
            </Button>
            <Button disabled={busy} onClick={() => void confirm()}>
              {busy ? 'Guardando…' : 'Confirmar decisión'}
            </Button>
          </div>
        </Dialog>
      )}
    </PageLayout>
  );
}
