import { Link } from 'react-router-dom';
import { openStates } from '@u-scan/shared';
import { usePanel, type Scope } from '../client';
import { Loading } from '../Loading';
import { states } from '../labels';
import { Icon } from '../../../components/ui/Icon';
export function Dashboard({ scope, report }: { scope: Scope; report: boolean }) {
  const query = usePanel(scope, 'summary');
  const { data } = query;
  if (!data) return <Loading {...query} />;
  const total = openStates.reduce((sum, s) => sum + data[s], 0);
  return (
    <>
      <div className="inst-line">
        <p>Solicitudes abiertas con autorización vigente.</p>
        <button className="inst-secondary" onClick={query.reload}>
          Actualizar
        </button>
      </div>
      <dl className="inst-stats">
        {(
          [
            ['Abiertas', total],
            ['Sin asignar', data.unassigned],
            ['En revisión', data.in_review],
            ['En acompañamiento', data.in_support],
          ] as const
        ).map(([label, n]) => (
          <div className="inst-card" key={label}>
            <dt>{label}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <div className="inst-pair">
        <section className="inst-card">
          <h2>Distribución por estado</h2>
          <div aria-hidden="true" className="inst-bars">
            {openStates.map((s) => (
              <div key={s}>
                <div className="inst-line">
                  <span>{states[s]}</span>
                  <b>{data[s]}</b>
                </div>
                <div className="inst-track">
                  <span style={{ width: (100 * data[s]) / (total || 1) + '%' }} />
                </div>
              </div>
            ))}
          </div>
          <details open={report}>
            <summary>Ver tabla de datos</summary>
            <table>
              <caption>Solicitudes abiertas</caption>
              <thead>
                <tr>
                  <th scope="col">Estado</th>
                  <th scope="col">Cantidad</th>
                </tr>
              </thead>
              <tbody>
                {openStates.map((s) => (
                  <tr key={s}>
                    <th scope="row">{states[s]}</th>
                    <td>{data[s]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
        <section className="inst-card">
          <h2>Gestión de solicitudes</h2>
          <p>
            {total === 0
              ? 'Sin solicitudes abiertas en tu ámbito.'
              : 'Las solicitudes sin asignar ya están incluidas en el total de abiertas.'}
          </p>
          <Link className="action-link" to="/institucional/solicitudes">
            Abrir bandeja <Icon name="arrow" />
          </Link>
          <h3>Datos no disponibles</h3>
          <p>
            La participación, los recorridos y el histórico de solicitudes requieren autorización
            institucional para reportes.
          </p>
          {report && (
            <p>Los desgloses por programa, periodo y tipo de apoyo permanecen restringidos.</p>
          )}
        </section>
      </div>
    </>
  );
}
