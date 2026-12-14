import { useEffect, useState } from 'react';
import type { ConsentReceipt } from '@u-scan/shared';
import { Button } from '../../components/ui/Button';
import { readHistory, message, type Change } from './consent-api';
import { displayTime, titles } from './consent-text';

export function ConsentHistory({
  token,
  onChange,
}: {
  token: string;
  onChange: (c: Change) => void;
}) {
  const [entries, setEntries] = useState<ConsentReceipt[]>([]),
    [offset, setOffset] = useState(0),
    [next, setNext] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void readHistory(offset, token, controller.signal)
      .then((page) => {
        if (controller.signal.aborted) return;
        setEntries((previous) => [
          ...previous,
          ...page.entries.filter((row) => !previous.some((p) => p.id === row.id)),
        ]);
        setNext(page.next);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(message(err));
      });
    return () => controller.abort();
  }, [token, offset, attempt]);
  return (
    <section className="consent-card" aria-label="Historial de decisiones">
      <h2>Historial de decisiones</h2>
      {entries.length > 0 && (
        <ol>
          {entries.map((row) => (
            <li key={row.id}>
              <strong>
                {titles[row.document.purpose]} · Versión {row.document.version}
              </strong>
              <p>
                {row.decision === 'accepted' ? 'Aceptada' : 'Rechazada'} el{' '}
                <time dateTime={row.decidedAt}>{displayTime(row.decidedAt)}</time>.
              </p>
              {row.withdrawnAt && (
                <p>
                  Retirada el <time dateTime={row.withdrawnAt}>{displayTime(row.withdrawnAt)}</time>
                  .
                </p>
              )}
              <details>
                <summary>Leer el texto de esta decisión</summary>
                <p className="consent-document">{row.document.body}</p>
              </details>
              {row.decision === 'accepted' && !row.withdrawnAt && (
                <Button
                  onClick={() =>
                    onChange({
                      kind: 'withdraw',
                      id: row.id,
                      purpose: row.document.purpose,
                      version: row.document.version,
                    })
                  }
                >
                  Retirar esta autorización
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
      {error ? (
        <>
          <p role="alert">{error}</p>
          <Button
            onClick={() => {
              setError('');
              setAttempt((n) => n + 1);
            }}
          >
            Reintentar
          </Button>
        </>
      ) : !loaded ? (
        <p role="status">Consultando el historial…</p>
      ) : !entries.length ? (
        <p>Aún no hay decisiones registradas.</p>
      ) : (
        next !== null && (
          <Button
            onClick={() => {
              setLoaded(false);
              setOffset(next);
            }}
          >
            Ver más decisiones
          </Button>
        )
      )}
    </section>
  );
}
