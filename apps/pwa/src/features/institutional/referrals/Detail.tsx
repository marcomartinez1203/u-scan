import { useEffect, useMemo, useRef, useState } from 'react';
import type { CaseDetail, CommandBody, StaffAction, FollowUpCode } from '@u-scan/shared';
import { Button } from '../../../components/ui/Button';
import { Dialog } from '../../../components/ui/Dialog';
import { actions, codes, date, responsible, roles, states } from '../labels';
import { Loading } from '../Loading';
import { message, submit, usePanel, type Scope } from '../client';

type Props = { scope: Scope; id: string; student: boolean; close: (text: string) => void };
type Change = {
  action: StaffAction;
  title: string;
  info: string;
  label?: string;
  code?: FollowUpCode;
};
type Prepare = (change: Change) => void;
export function Detail({ scope, id, student, close }: Props) {
  const input = useMemo(() => ({ id }), [id]);
  const q = usePanel(scope, student ? 'student' : 'detail', input);
  const item = q.data;
  useEffect(() => {
    document.getElementById('page-title')?.focus();
  }, []);
  return (
    <>
      <div>
        <button className="inst-secondary" onClick={() => close('')}>
          Volver a la bandeja
        </button>
      </div>
      {item ? (
        <CaseView key={item.revision} item={item} scope={scope} student={student} close={close} />
      ) : (
        <Loading {...q} />
      )}
    </>
  );
}
function CaseView({ scope, student, item, close }: Omit<Props, 'id'> & { item: CaseDetail }) {
  const [change, setChange] = useState<Change & { key: string }>();
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const prepare: Prepare = (intent) => setChange({ ...intent, key: crypto.randomUUID() });
  async function confirm() {
    if (!change || controller.current) return;
    const { signal } = (controller.current = new AbortController());
    setBusy(true);
    const body: CommandBody = {
      id: item.id,
      revision: item.revision,
      ...(change.label && { label: change.label }),
      ...(change.code && { code: change.code }),
    };
    try {
      await submit(scope, change.action, body, signal, change.key);
      if (!signal.aborted) close(actions[change.action] + '.');
    } catch (e) {
      if (!signal.aborted) close('No se pudo confirmar el cambio. ' + message(e));
    }
  }
  return (
    <>
      <div className="inst-pair">
        <section className="inst-card">
          <span className="inst-tag">{states[item.state]}</span>
          <h2>{item.type}</h2>
          <p className="inst-ref">{item.id}</p>
          <p>Recibida el {date(item.openedAt)} (Colombia).</p>
          {student && (
            <>
              <h3>Perfil vinculado</h3>
              <p>
                Esta solicitud está asociada a un perfil estudiantil. La matrícula vigente no se
                verifica desde este panel.
              </p>
            </>
          )}
          {scope.role === 'coordinator' ? (
            <Assignment item={item} scope={scope} prepare={prepare} />
          ) : (
            <NextStep item={item} prepare={prepare} />
          )}
        </section>
        <section className="inst-card">
          <h2>Historial de la solicitud</h2>
          <ol className="inst-history">
            {item.events.map((e, i) => (
              <li key={i}>
                <strong>{e.code ? codes[e.code] : actions[e.action]}</strong>
                <p>
                  {roles[e.role]} · <time dateTime={e.at}>{date(e.at)}</time>
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>
      {student && (
        <section className="inst-card">
          <h2>Resultados restringidos</h2>
          <p>
            El acompañamiento es independiente del tamizaje. El acceso a este caso no permite
            consultar datos académicos, participación ni resultados.
          </p>
        </section>
      )}
      {change && (
        <Dialog title={change.title} dismissible={!busy} onClose={() => setChange(undefined)}>
          <p>
            {item.type} · {item.id}
          </p>
          <p>{change.info}</p>
          <div className="inst-line">
            <button className="inst-secondary" disabled={busy} onClick={() => setChange(undefined)}>
              Cancelar
            </button>
            <Button disabled={busy} onClick={() => void confirm()}>
              {busy ? 'Guardando…' : 'Confirmar'}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function Assignment({
  scope,
  item,
  prepare,
}: {
  scope: Scope;
  item: CaseDetail;
  prepare: Prepare;
}) {
  const input = useMemo(() => ({ id: item.id }), [item.id]);
  const q = usePanel(scope, 'advisors', input);
  const [label, setLabel] = useState('');
  const title = item.assigned ? 'Reasignar solicitud' : 'Asignar solicitud';
  return (
    <>
      <p>Responsable actual · {responsible(item)}</p>
      {!q.data ? (
        <Loading {...q} />
      ) : q.data.length ? (
        <>
          <label>
            Profesional responsable
            <select value={label} onChange={(e) => setLabel(e.target.value)}>
              <option value="">Selecciona un profesional</option>
              {q.data.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <Button
            disabled={!q.data.includes(label)}
            onClick={() =>
              prepare({
                action: 'assign',
                title,
                label,
                info: 'El caso quedará a cargo de ' + label + '. Se conservará el estado actual.',
              })
            }
          >
            {title}
          </Button>
        </>
      ) : (
        <p role="status">Sin profesionales habilitados para asignar.</p>
      )}
    </>
  );
}
function NextStep({ item, prepare }: { item: CaseDetail; prepare: Prepare }) {
  const [code, setCode] = useState<FollowUpCode | ''>('');
  const action =
    item.state === 'pending' ? 'review' : item.state === 'in_review' ? 'start' : 'finish';
  const title = {
    review: 'Iniciar revisión',
    start: 'Iniciar acompañamiento',
    finish: 'Finalizar acompañamiento',
  }[action];
  return (
    <>
      {action === 'finish' && (
        <>
          <h3>Registrar una actuación</h3>
          {item.codes.length ? (
            <>
              <label>
                Actuación realizada
                <select value={code} onChange={(e) => setCode(e.target.value as FollowUpCode | '')}>
                  <option value="">Selecciona una actuación</option>
                  {item.codes.map((k) => (
                    <option key={k} value={k}>
                      {codes[k]}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                disabled={!code || !item.codes.includes(code)}
                onClick={() => {
                  if (code)
                    prepare({
                      action: 'follow_up',
                      title: 'Registrar actuación',
                      info: codes[code] + '. Se conservará el estado de acompañamiento.',
                      code,
                    });
                }}
              >
                Registrar actuación
              </Button>
            </>
          ) : (
            <p>El catálogo de actuaciones está pendiente de aprobación.</p>
          )}
        </>
      )}
      <Button
        onClick={() =>
          prepare({
            action,
            title,
            info:
              action === 'finish'
                ? 'La solicitud se cerrará y dejará de estar disponible en tu bandeja.'
                : 'Se actualizará el estado y se registrará la fecha del cambio.',
          })
        }
      >
        {title}
      </Button>
    </>
  );
}
