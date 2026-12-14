import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { campusMap, names, type TechnologyCode } from '@u-scan/shared';
import { GuideNote } from '../../../components/common/GuideNote';
import { Dialog } from '../../../components/ui/Dialog';
import { usePreferences } from '../../../components/accessibility/preferences';
import { ActivityControls, ActivityMeter } from '../shared/ActivityControls';
import { useInterruption, viewport } from '../shared/useActivitySession';
import { useResponseTimer } from '../shared/useResponseTimer';
import type { ExerciseProps } from '../shared/StationPage';

const campusPages: Record<string, string> = {
  schedule: 'Lunes · 8:00 a. m. · Taller de cartografía · Aula 204.',
  calendar: 'Viernes · Jornada de proyectos en la plaza del campus.',
  resources: 'Guía de estudio · Cómo preparar una exposición de clase.',
  catalog: 'Colección de consulta · Mapas y atlas del campus.',
  welfare: 'Información de práctica · Orientación y acompañamiento a estudiantes.',
  clubs: 'Club de lectura · Encuentros de cuentos y poesía.',
  agenda: 'Preferencias de la agenda · Vista de la semana y del día.',
  notices: 'Preferencias de avisos · Resumen semanal.',
};

type Activity = { code: TechnologyCode; name: string; prompts: string[] };
const readable = (id: string) =>
  id
    .split('_')
    .map((part) => names[part] ?? part)
    .join(' · ');
export function CampusExercise({ activity, item, attempt, busy, act }: ExerciseProps<Activity>) {
  const { code } = activity;
  const map = useMemo(() => campusMap(code, item), [code, item]);
  const [screen, setScreen] = useState('home'),
    [live, setLive] = useState<string | null>(null),
    [cursor, setCursor] = useState(0);
  const [raw, setRaw] = useState(code === 'request' && item === 3 ? '2O4' : '');
  const [issue, setIssue] = useState(''),
    [dialog, setDialog] = useState<'help' | 'skip' | null>(null);
  const [interrupted, interrupt] = useState(false),
    [large, setLarge] = useState(false),
    [contrast, setContrast] = useState(false);
  const { linear } = usePreferences();
  const active = !!attempt && live === attempt;
  const layout = [
    viewport(),
    linear ? 'linear' : 'grid',
    large ? 'large' : 'base',
    contrast ? 'contrast' : 'standard',
  ].join('.');
  const fields = { code, item, attempt, layout };
  const lastLayout = useRef(layout);
  const timer = useResponseTimer(code + item + attempt, busy || !active || !!dialog || interrupted);
  const previous = useRef(0),
    heading = useRef<HTMLHeadingElement>(null),
    field = useRef<HTMLInputElement>(null);
  const returning = useRef<string | null>(null),
    origin = useRef<string[]>([]);
  const hide = useCallback(() => {
    interrupt(true);
    setRaw('');
    setDialog(null);
  }, []);
  useInterruption(code, item, hide);
  useEffect(() => {
    window.addEventListener('pagehide', hide);
    return () => window.removeEventListener('pagehide', hide);
  }, [hide]);
  useEffect(() => {
    if (interrupted && !busy) void act({ kind: 'interrupt', code, item, attempt, layout });
  }, [act, interrupted, busy, attempt, code, item, layout]);
  useEffect(() => {
    if (active && !interrupted && !busy && lastLayout.current !== layout) {
      lastLayout.current = layout;
      void act({ kind: 'mode', code, item, attempt, layout });
    }
  }, [act, active, interrupted, busy, attempt, code, item, layout]);
  useEffect(() => {
    if (!active) return;
    const key = returning.current;
    returning.current = null;
    const originButton =
      key &&
      heading.current?.parentElement?.querySelector<HTMLButtonElement>(
        '[data-action="' + key + '"]',
      );
    if (screen === 'invalid') field.current?.focus();
    else if (originButton) originButton.focus();
    else heading.current?.focus();
  }, [active, screen]);
  const node = map[screen]!,
    actions = node.actions;
  const [controlPreview, previewControl] = useState<string | null>(null);
  const controlState = controlPreview ?? screen;
  const [first, second] =
    controlState === 'home'
      ? code === 'request'
        ? ['none', 'none']
        : ['all', 'all']
      : controlState.split('_');
  const isText = code === 'request' && item !== 2;
  function move(action: string) {
    const next = actions[action];
    if (!next || busy) return;
    if (action.startsWith('first_') || action.startsWith('second_')) previewControl(next);
    const elapsed = timer();
    void act(
      {
        ...fields,
        kind: 'step',
        cursor,
        move: action,
        ms: Math.max(0, elapsed - previous.current),
      },
      (row) => {
        previewControl(null);
        previous.current = elapsed;
        setCursor(row.cursor!);
        if (action === 'back' || action === 'edit')
          returning.current = origin.current.pop() ?? null;
        else if (next !== screen) origin.current.push(action);
        setScreen(next);
        if (action === 'invalid') {
          setIssue(
            isText
              ? item === 1
                ? 'Usa cuatro letras.'
                : 'Usa tres dígitos.'
              : 'Elige el taller y la jornada.',
          );
          field.current?.focus();
        } else setIssue('');
      },
    );
  }
  function reviewText() {
    const value = raw.trim().toUpperCase(),
      valid = (item === 1 ? /^[A-Z]{4}$/ : /^\d{3}$/).test(value);
    move(valid ? (value === (item === 1 ? 'LUNA' : '204') ? 'match' : 'other') : 'invalid');
  }
  const choices = (prefix: string) => Object.keys(actions).filter((k) => k.startsWith(prefix));
  const fileState =
    screen === 'home' ? (item === 1 ? 'classroom_empty_empty' : 'root_empty_empty') : screen;
  return (
    <section
      className={
        'visual-card campus' + (large ? ' campus-large' : '') + (contrast ? ' campus-contrast' : '')
      }
    >
      <h2 tabIndex={-1}>{activity.name}</h2>
      <ActivityMeter label="Ejercicios resueltos u omitidos" value={item - 1} total={3} />
      <GuideNote>{activity.prompts[item - 1]}</GuideNote>
      <div className="exercise-tools">
        <button disabled={busy} aria-pressed={large} onClick={() => setLarge(!large)}>
          Ampliar
        </button>
        <button disabled={busy} aria-pressed={contrast} onClick={() => setContrast(!contrast)}>
          Reforzar contraste
        </button>
      </div>
      {interrupted ? (
        <p role="status">Recuperando el avance confirmado…</p>
      ) : !active ? (
        <button
          disabled={busy}
          onClick={() => {
            lastLayout.current = layout;
            void act({ ...fields, kind: 'present' }, (row) => {
              setLive(row.attempt!);
              setCursor(row.cursor!);
              setScreen('home');
              previous.current = 0;
              origin.current = [];
            });
          }}
        >
          {attempt ? 'Reiniciar ejercicio' : 'Iniciar ejercicio'}
        </button>
      ) : (
        <div className="campus-board">
          <small>Campus de práctica</small>
          <h3 tabIndex={-1} ref={heading}>
            {node.title}
          </h3>
          {actions.choose && <p>{campusPages[screen.replace(/^directory_/, '')]}</p>}
          {node.result ? (
            <p>{isText ? 'Valor revisado · ' + raw : 'Selección · ' + readable(node.result)}</p>
          ) : null}
          {isText && !node.result && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                reviewText();
              }}
            >
              <label>
                {item === 1 ? 'Código del taller' : 'Número de sala'}
                <input
                  disabled={busy}
                  ref={field}
                  value={raw}
                  autoComplete="off"
                  maxLength={16}
                  aria-invalid={!!issue}
                  aria-describedby="campus-message"
                  onChange={(e) => {
                    setRaw(e.target.value);
                    setIssue('');
                  }}
                />
              </label>
              <button disabled={busy}>Revisar solicitud</button>
            </form>
          )}
          {choices('first_').length > 0 && (
            <fieldset disabled={busy}>
              <legend>{code === 'request' ? 'Solicitud de taller' : 'Filtros del tablón'}</legend>
              <label>
                {code === 'request' ? 'Taller' : 'Tipo de anuncio'}
                <select value={first} onChange={(e) => move('first_' + e.target.value)}>
                  {choices('first_').map((k) => (
                    <option key={k} value={k.slice(6)}>
                      {names[k.slice(6)]}
                    </option>
                  ))}
                </select>
              </label>
              <fieldset>
                <legend>Jornada</legend>
                {choices('second_')
                  .filter((k) => k !== 'second_none')
                  .map((k) => (
                    <label key={k}>
                      <input
                        type="radio"
                        name="jornada"
                        checked={second === k.slice(7)}
                        onChange={() => move(k)}
                      />
                      {names[k.slice(7)]}
                    </label>
                  ))}
              </fieldset>
              {code === 'settings' && (
                <ul aria-label="Anuncios visibles">
                  {['workshop_am', 'workshop_pm', 'talk_am', 'talk_pm']
                    .filter(
                      (k) =>
                        (first === 'all' || k.startsWith(first + '_')) &&
                        (second === 'all' || k.endsWith('_' + second)),
                    )
                    .map((k) => (
                      <li key={k}>{readable(k)}</li>
                    ))}
                </ul>
              )}
            </fieldset>
          )}
          {code === 'submission' && !node.result && (
            <p role="status">
              Selección · {names[fileState.split('_')[1]!]}{' '}
              {item === 3 && ' · Adjunto · ' + names[fileState.split('_')[2]!]}
            </p>
          )}
          {code === 'settings' && item === 2 && !node.result && (
            <p>Vista actual · {names[screen === 'home' ? 'week' : screen]}</p>
          )}
          <div className={'campus-actions' + (linear ? ' linear' : '')}>
            {Object.keys(actions)
              .filter(
                (k) =>
                  !k.startsWith('first_') && !k.startsWith('second_') && !(isText && !node.result),
              )
              .map((k) => (
                <button
                  type="button"
                  data-action={k}
                  key={k}
                  disabled={busy}
                  onClick={() => move(k)}
                >
                  {k === 'invalid'
                    ? 'Revisar'
                    : k === 'review' && code === 'settings'
                      ? 'Aplicar filtros'
                      : (names[k] ?? k)}
                </button>
              ))}
          </div>
          <p role="status" id="campus-message">
            {issue}
          </p>
          {node.result && (
            <button
              disabled={busy}
              onClick={() =>
                void act({
                  ...fields,
                  kind: 'answer',
                  cursor,
                  answer: node.result!,
                  ms: timer(),
                  adaptations: [
                    ...(linear ? ['linear'] : []),
                    ...(large ? ['text_enlargement'] : []),
                    ...(contrast ? ['contrast'] : []),
                  ],
                })
              }
            >
              Confirmar respuesta
            </button>
          )}
        </div>
      )}
      <ActivityControls
        disabled={busy || interrupted}
        help={() => {
          setDialog('help');
          void act({ ...fields, kind: 'help' });
        }}
        pause={() => void act({ ...fields, kind: 'pause' })}
        skip={() => void act({ ...fields, kind: 'skip_item' })}
        omit={() => setDialog('skip')}
      />
      {dialog && (
        <Dialog
          title={dialog === 'help' ? 'Ayuda' : 'Omitir actividad'}
          onClose={() => setDialog(null)}
        >
          <GuideNote>
            {dialog === 'help'
              ? 'Relee el encargo. Puedes explorar, revisar tu selección y volver a editar antes de confirmar.'
              : 'Se conservarán tus respuestas confirmadas y se omitirán los ejercicios pendientes.'}
          </GuideNote>
          <button onClick={() => setDialog(null)}>Volver al ejercicio</button>
          {dialog === 'skip' && (
            <button disabled={busy} onClick={() => void act({ ...fields, kind: 'skip' })}>
              Confirmar omisión
            </button>
          )}
        </Dialog>
      )}
    </section>
  );
}
