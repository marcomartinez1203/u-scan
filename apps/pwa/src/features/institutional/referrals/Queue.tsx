import { useState, type FormEvent } from 'react';
import { openStates, type CaseFilters, type OpenState } from '@u-scan/shared';
import { Button } from '../../../components/ui/Button';
import { date, states, responsible } from '../labels';
import { usePanel, type Scope } from '../client';
import { Loading } from '../Loading';
import { Detail } from './Detail';

type Props = { scope: Scope; section: 'solicitudes' | 'estudiantes' | 'seguimiento' };
export function Queue(props: Props) {
  const [filters, setFilters] = useState<CaseFilters>(
    props.section === 'seguimiento' ? { state: 'in_support' } : {},
  );
  const [id, setId] = useState('');
  const [notice, setNotice] = useState('');
  function close(text: string) {
    setId('');
    setNotice(text);
    document.getElementById('page-title')?.focus();
  }
  return id ? (
    <Detail scope={props.scope} student={props.section === 'estudiantes'} close={close} id={id} />
  ) : (
    <>
      {notice && (
        <p className="inst-note" role="status">
          {notice}
        </p>
      )}
      <List
        {...props}
        filters={filters}
        update={(f) => {
          setNotice('');
          setFilters(f);
        }}
        show={setId}
      />
    </>
  );
}

function List({
  scope,
  section,
  filters,
  update,
  show,
}: Props & { filters: CaseFilters; update: (f: CaseFilters) => void; show: (id: string) => void }) {
  const student = section === 'estudiantes',
    follow = section === 'seguimiento',
    coordinator = scope.role === 'coordinator';
  const q = usePanel(scope, student ? 'students' : 'queue', filters);
  const { data } = q;
  const offset = filters.offset ?? 0;
  const count = Object.keys(filters).filter(
    (key) => key !== 'offset' && !(follow && key === 'state'),
  ).length;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const get = (key: string) => String(form.get(key) ?? '').trim();
    update({
      ...(get('id') && { id: get('id').toLowerCase() }),
      ...(get('type') && { type: get('type') }),
      ...(get('state') && { state: get('state') as OpenState }),
      ...(follow && { state: 'in_support' as const }),
      ...(get('from') && { from: get('from') }),
      ...(get('until') && { until: get('until') }),
      ...(form.has('unassigned') && { unassigned: true }),
    });
  }
  return (
    <>
      <p>
        {student
          ? 'Cada referencia corresponde a una solicitud asignada. Un estudiante puede tener varias.'
          : follow
            ? 'Solicitudes a tu cargo en acompañamiento.'
            : coordinator
              ? 'Distribuye las solicitudes abiertas entre profesionales habilitados.'
              : 'Revisa las solicitudes abiertas a tu cargo.'}{' '}
        Se muestran primero las más antiguas.
      </p>
      {data ? (
        <details
          className="inst-card inst-search"
          open={window.matchMedia('(min-width: 58rem)').matches}
        >
          <summary>Filtros de búsqueda{count > 0 ? ' · ' + count + ' activos' : ''}</summary>
          <form className="inst-filters" onSubmit={submit} autoComplete="off">
            <label>
              Referencia exacta
              <input
                type="search"
                name="id"
                defaultValue={filters.id}
                placeholder="Referencia completa"
                maxLength={36}
              />
            </label>
            {!follow && (
              <label>
                Estado
                <select name="state" defaultValue={filters.state}>
                  <option value="">Todos los abiertos</option>
                  {openStates.map((s) => (
                    <option key={s} value={s}>
                      {states[s]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Tipo de apoyo
              <select name="type" defaultValue={filters.type}>
                <option value="">Todos los tipos</option>
                {filters.type && !data.types.some((t) => t.id === filters.type) && (
                  <option value={filters.type}>Tipo sin casos visibles</option>
                )}
                {data.types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Desde
              <input name="from" type="date" defaultValue={filters.from} />
            </label>
            <label>
              Hasta (sin incluir)
              <input name="until" type="date" defaultValue={filters.until} />
            </label>
            {coordinator && (
              <label className="inst-check">
                <input name="unassigned" type="checkbox" defaultChecked={filters.unassigned} /> Solo
                sin asignar
              </label>
            )}
            <div className="inst-line">
              <Button type="submit">Filtrar</Button>
              <button
                type="button"
                className="inst-secondary"
                onClick={() => update(follow ? { state: 'in_support' } : {})}
              >
                Limpiar
              </button>
            </div>
          </form>
        </details>
      ) : (
        <>
          <Loading {...q} />
          {q.error && (
            <Button onClick={() => update(follow ? { state: 'in_support' } : {})}>
              Limpiar filtros
            </Button>
          )}
        </>
      )}
      {data && (
        <section className="inst-card">
          <div className="inst-line">
            <h2>{student ? 'Casos vinculados' : 'Bandeja'}</h2>
            <button className="inst-secondary" onClick={q.reload}>
              Actualizar
            </button>
          </div>
          {data.items.length ? (
            <table className="inst-list" role="table">
              <caption>Fecha de recepción en hora de Colombia</caption>
              <thead role="rowgroup">
                <tr role="row">
                  {[
                    'Referencia',
                    'Tipo de apoyo',
                    'Recepción',
                    'Estado',
                    ...(coordinator ? ['Responsable'] : []),
                    'Acción',
                  ].map((h) => (
                    <th key={h} scope="col" role="columnheader">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {data.items.map((item) => (
                  <tr role="row" key={item.id}>
                    <th scope="row" role="rowheader">
                      <span className="inst-ref">{item.id}</span>
                    </th>
                    <td role="cell" data-label="Tipo de apoyo">
                      {item.type}
                    </td>
                    <td role="cell" data-label="Recepción">
                      {date(item.openedAt)}
                    </td>
                    <td role="cell" data-label="Estado">
                      <span className="inst-tag">{states[item.state]}</span>
                    </td>
                    {coordinator && (
                      <td role="cell" data-label="Responsable">
                        {responsible(item)}
                      </td>
                    )}
                    <td role="cell">
                      <button
                        className="inst-secondary"
                        aria-label={'Abrir solicitud ' + item.id}
                        onClick={() => show(item.id)}
                      >
                        Abrir
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p role="status">Sin solicitudes para esta consulta.</p>
          )}
          <div className="inst-line">
            <button
              className="inst-secondary"
              disabled={!offset}
              onClick={() => update({ ...filters, offset: offset - 10 })}
            >
              Anterior
            </button>
            <span role="status">Página {offset / 10 + 1}</span>
            <button
              className="inst-secondary"
              disabled={data.next === null}
              onClick={() => {
                if (data.next !== null) update({ ...filters, offset: data.next });
              }}
            >
              Siguiente
            </button>
          </div>
        </section>
      )}
    </>
  );
}
