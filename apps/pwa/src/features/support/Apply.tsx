import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { SupportType } from '@u-scan/shared';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { GuideNote } from '../../components/common/GuideNote';
import { ConsentCard } from '../consents/ConsentCard';
import { saveChange, type Change } from '../consents/consent-api';
import { authorization, send } from './support-api';
import { useSupport, refreshSupport } from './useSupport';
import { SupportLayout } from './SupportLayout';

export function Apply({
  token,
  type,
  received,
}: {
  token: string;
  type: SupportType;
  received: (id: string) => void;
}) {
  const load = useCallback((signal: AbortSignal) => authorization(token, signal), [token]);
  const { data, error, busy, write, reload } = useSupport(load);
  const [choice, setChoice] = useState<Change | null>(null);
  const [notice, setNotice] = useState('');
  const key = useRef<{ consent: string; key: string } | null>(null);
  const accepted =
    data?.latest?.decision === 'accepted' && !data.latest.withdrawnAt ? data.latest : null;
  function decide(change: Change) {
    setChoice(null);
    void write(
      (signal) => saveChange(change, token, signal),
      () => {
        setNotice(
          change.kind === 'accepted'
            ? 'Autorización registrada. Aún no se ha enviado tu solicitud.'
            : 'Decisión registrada. No se envió ninguna solicitud.',
        );
        refreshSupport();
        reload();
      },
    );
  }
  function submit(consentId: string) {
    if (key.current?.consent !== consentId)
      key.current = { consent: consentId, key: crypto.randomUUID() };
    const operation = key.current.key;
    void write(
      (signal) => send(token, signal, { supportTypeId: type.id, consentId }, operation),
      (item) => received(item.id),
    );
  }
  return (
    <SupportLayout
      title={accepted ? 'Revisa tu solicitud' : 'Autorización de apoyo'}
      error={error}
      reload={reload}
    >
      {data && (
        <>
          {notice && <p role="status">{notice}</p>}
          {accepted ? (
            <>
              <div className="support-box">
                <h2>{type.name}</h2>
                <p>{type.purpose}</p>
                <details>
                  <summary>Autorización vigente · Versión {accepted.document.version}</summary>
                  <p className="consent-document">{accepted.document.body}</p>
                </details>
              </div>
              <GuideNote title="¿Qué se compartirá?">
                El tipo de apoyo y los datos que autorices para atender tu solicitud. Salir ahora
                conserva tu autorización.
              </GuideNote>
              <Button disabled={busy} onClick={() => submit(accepted.id)}>
                {busy ? 'Enviando…' : 'Confirmar y enviar'}
              </Button>
              <Link className="text-button" to="/apoyo/opciones">
                Cambiar opción
              </Link>
            </>
          ) : (
            <>
              <GuideNote title="Tú decides">
                Autorizar y enviar son decisiones distintas. Puedes retirar tu autorización desde Mi
                cuenta.
              </GuideNote>
              <fieldset disabled={busy} className="support-consent">
                <ConsentCard item={data} student onChange={setChoice} />
              </fieldset>
            </>
          )}
          <Link className="text-button" to="/apoyo/solicitudes">
            Mis solicitudes
          </Link>
          <Link className="text-button" to="/apoyo">
            Salir sin enviar
          </Link>
          {choice && (
            <Dialog title="Confirmar decisión" onClose={() => setChoice(null)}>
              <p>
                Vas a {choice.kind === 'accepted' ? 'aceptar' : 'rechazar'} la autorización de
                acompañamiento, versión {choice.version}. Esta decisión no cambia la de tamizaje ni
                envía una solicitud.
              </p>
              <div className="consent-actions">
                <Button onClick={() => setChoice(null)}>Volver sin guardar</Button>
                <Button onClick={() => decide(choice)}>Confirmar decisión</Button>
              </div>
            </Dialog>
          )}
        </>
      )}
    </SupportLayout>
  );
}
