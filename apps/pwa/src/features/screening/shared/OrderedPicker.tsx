import { useRef } from 'react';

type Props = {
  items: readonly string[];
  limit: number;
  order: readonly number[];
  change: (next: number[]) => void;
  disabled?: boolean;
  linear?: boolean;
  directory?: boolean;
};
// Los identificadores empiezan en 1 y siempre corresponden al banco de la revisión.
export function OrderedPicker({
  items,
  limit,
  order,
  change,
  disabled = false,
  linear = false,
  directory = false,
}: Props) {
  const bank = useRef<HTMLDivElement>(null);
  function move(index: number, delta: number) {
    const next = [...order];
    const to = index + delta;
    if (to < 0 || to >= next.length) return;
    next[index] = order[to]!;
    next[to] = order[index]!;
    change(next);
  }
  function remove(id: number) {
    change(order.filter((n) => n !== id));
    bank.current?.querySelectorAll('button')[id - 1]?.focus();
  }
  return (
    <div className="ordered-picker">
      <div
        className={'picker-bank' + (directory ? ' directory' : '') + (linear ? ' linear' : '')}
        role="group"
        aria-label={directory ? 'Directorio de aulas' : 'Fichas disponibles'}
        ref={bank}
      >
        {items.map((label, i) => {
          const id = i + 1,
            rank = order.indexOf(id),
            selected = rank >= 0;
          const full = limit !== 1 && order.length >= limit && !selected;
          return (
            <button
              type="button"
              key={label}
              aria-pressed={selected}
              disabled={disabled}
              aria-disabled={full}
              onClick={() => {
                if (full) return;
                if (selected) remove(id);
                else change(limit === 1 ? [id] : [...order, id]);
              }}
            >
              {!directory && (
                <span aria-hidden="true" className="picker-number">
                  {selected ? rank + 1 : '+'}
                </span>
              )}
              <span>{label}</span>
              {selected && <span aria-hidden="true">✓</span>}
            </button>
          );
        })}
      </div>
      <p role="status" aria-atomic="true">
        {order.length} de {limit} {limit === 1 ? 'selección' : 'selecciones'}
        {order.length ? ' · ' + order.map((id) => items[id - 1]).join(' → ') : ''}
      </p>
      {limit > 1 && order.length > 0 && (
        <ol className="picker-order" aria-label="Tu orden">
          {order.map((id, i) => {
            const name = items[id - 1];
            return (
              <li key={id}>
                <strong>
                  {i + 1}. {name}
                </strong>
                <div className="picker-actions">
                  {([-1, 1] as const).map((delta) => {
                    const label = delta === 1 ? 'Bajar' : 'Subir';
                    return (
                      <button
                        type="button"
                        key={delta}
                        aria-label={label + ' ' + name}
                        disabled={disabled}
                        aria-disabled={i + delta < 0 || i + delta >= order.length}
                        onClick={() => move(i, delta)}
                      >
                        {label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={'Quitar ' + name}
                    onClick={() => remove(id)}
                  >
                    Quitar
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
