import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PageLayout } from '../../layouts/PageLayout';
import { Icon } from '../../components/ui/Icon';
import { Button } from '../../components/ui/Button';
import type { SupportRequest, SupportState } from '@u-scan/shared';
import { displayTime } from '../consents/consent-text';

const labels: Record<SupportState, string> = {
  pending: 'Pendiente',
  in_review: 'En revisión',
  in_support: 'En acompañamiento',
  completed: 'Finalizada',
  cancelled: 'Cancelada',
};
export function Timeline({ item }: { item: SupportRequest }) {
  return (
    <ol className="support-timeline">
      {item.events.map((event) => (
        <li key={event.state}>
          <strong>{labels[event.state]}</strong>
          <time dateTime={event.at}>{displayTime(event.at)}</time>
        </li>
      ))}
    </ol>
  );
}
export function Status({ item }: { item: SupportRequest }) {
  return (
    <>
      <span className="support-badge">
        <Icon name={item.state === 'cancelled' ? 'close' : item.closedAt ? 'check' : 'info'} />
        {labels[item.state]}
      </span>
      {item.needsAssignment && <span>Pendiente de reasignación</span>}
      <strong>{item.name}</strong>
      <time dateTime={item.updatedAt}>Último cambio · {displayTime(item.updatedAt)}</time>
    </>
  );
}
export function SupportLayout({
  title,
  children,
  error,
  reload,
}: {
  title: string;
  children?: ReactNode;
  error?: string;
  reload?: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [title]);
  return (
    <PageLayout title={title} customHeading>
      <div className="support-shell">
        <p className="overline">
          <Icon name="school" />
          Bienestar Universitario
        </p>
        <h1 id="page-title" ref={heading} tabIndex={-1}>
          {title}
        </h1>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <Button onClick={reload}>Volver a consultar</Button>
            <Link className="text-button" to="/apoyo/solicitudes">
              Mis solicitudes
            </Link>
            <Link className="text-button" to="/autorizaciones">
              Mis autorizaciones
            </Link>
          </>
        ) : (
          children || <p role="status">Consultando…</p>
        )}
        {title !== 'Apoyo' && (
          <Link className="text-button" to="/apoyo">
            Volver a Apoyo
          </Link>
        )}
      </div>
    </PageLayout>
  );
}
