import { Button } from '../../../components/ui/Button';
export function ActivityControls({
  disabled,
  help,
  pause,
  skip,
  omit,
}: {
  disabled: boolean;
  help: () => void;
  pause: () => void;
  skip: () => void;
  omit: () => void;
}) {
  return (
    <div className="exercise-controls" role="group" aria-label="Controles de actividad">
      <Button disabled={disabled} onClick={help}>
        Necesito ayuda
      </Button>
      <button disabled={disabled} className="text-button" onClick={pause}>
        Pausar
      </button>
      <button disabled={disabled} className="text-button" onClick={skip}>
        Omitir ejercicio
      </button>
      <button disabled={disabled} className="text-button" onClick={omit}>
        Omitir actividad
      </button>
    </div>
  );
}
export function ActivityMeter({
  label,
  value,
  total,
}: {
  label: string;
  value: number;
  total: number;
}) {
  return (
    <div className="exercise-meter">
      <span aria-live="polite">
        {label} · {value} de {total}
      </span>
      <progress aria-label={label} value={value} max={total} />
    </div>
  );
}
