import type { ConsentItem } from '@u-scan/shared';
import { Button } from '../../components/ui/Button';
import type { Change } from './consent-api';
import { titles, proposals, statusText, displayTime } from './consent-text';

export function ConsentCard({
  item,
  student,
  onChange,
}: {
  item: ConsentItem;
  student: boolean;
  onChange: (c: Change) => void;
}) {
  const { purpose, document: doc, latest } = item;
  const active = latest?.decision === 'accepted' && !latest.withdrawnAt;
  return (
    <section className="consent-card" aria-labelledby={'title-' + purpose}>
      <h2 id={'title-' + purpose}>{titles[purpose]}</h2>
      {doc ? (
        <>
          <p>
            Versión {doc.version} · Vigente desde{' '}
            <time dateTime={doc.effectiveAt}>{displayTime(doc.effectiveAt)}</time>
          </p>
          <div className="consent-document">{doc.body}</div>
          <p>
            <strong>{statusText(latest)}</strong>
            {latest && (
              <>
                {' '}
                ·{' '}
                <time dateTime={latest.withdrawnAt ?? latest.decidedAt}>
                  {displayTime(latest.withdrawnAt ?? latest.decidedAt)}
                </time>
              </>
            )}
          </p>
          {student && (
            <div className="consent-actions">
              {active ? (
                <Button
                  onClick={() =>
                    onChange({ kind: 'withdraw', id: latest.id, purpose, version: doc.version })
                  }
                >
                  Retirar autorización
                </Button>
              ) : (
                <>
                  <Button
                    onClick={() =>
                      onChange({ kind: 'accepted', id: doc.id, purpose, version: doc.version })
                    }
                  >
                    Aceptar
                  </Button>
                  {latest?.decision !== 'declined' && (
                    <Button
                      onClick={() =>
                        onChange({ kind: 'declined', id: doc.id, purpose, version: doc.version })
                      }
                    >
                      Rechazar
                    </Button>
                  )}
                </>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <p>
            <strong>Propuesta pendiente de revisión institucional</strong>
          </p>
          <p>{proposals[purpose]}</p>
          <p>Podrás decidir cuando la Universidad publique el documento vigente.</p>
        </>
      )}
    </section>
  );
}
