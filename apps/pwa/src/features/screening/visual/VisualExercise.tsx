import { useCallback, useState } from 'react';
import type { ActivityAction } from '@u-scan/shared';
import { GuideNote } from '../../../components/common/GuideNote';
import { Dialog } from '../../../components/ui/Dialog';
import { Button } from '../../../components/ui/Button';
import { usePreferences } from '../../../components/accessibility/preferences';
import { ActivityControls, ActivityMeter } from '../shared/ActivityControls';
import { useInterruption } from '../shared/useActivitySession';
import { useResponseTimer } from '../shared/useResponseTimer';
import { Figure } from './Figure';
import { activities, type FigureName } from './exercises';

export function Practice({ exit }: { exit: () => void }) {
  const [correct, setCorrect] = useState<boolean>();
  return (
    <section className="visual-card">
      <h2 tabIndex={-1}>Conoce la dinámica</h2>
      <GuideNote>
        Practica sin límite de tiempo. Elige la misma figura que ves en el centro. Esta práctica no
        se guarda.
      </GuideNote>
      <div className="exercise-model">
        <Figure name="circle" />
      </div>
      <div className="exercise-options">
        {(['triangle', 'circle', 'square', 'diamond'] as const).map((shape) => (
          <button key={shape} onClick={() => setCorrect(shape === 'circle')}>
            <Figure name={shape} />
          </button>
        ))}
      </div>
      <p role="status">
        {correct === undefined
          ? ''
          : correct
            ? '¡Coinciden! Puedes practicar de nuevo o continuar.'
            : 'Las figuras son distintas. Puedes volver a intentarlo.'}
      </p>
      <Button onClick={exit}>Volver a las actividades</Button>
    </section>
  );
}

export function VisualExercise({
  activity,
  item,
  busy,
  act,
}: {
  activity: (typeof activities)[number];
  item: number;
  busy: boolean;
  act: (a: ActivityAction) => Promise<boolean>;
}) {
  const { code, help } = activity;
  const exercise = activity.items[item - 1]!;
  const [choice, choose] = useState<number>(),
    [dialog, show] = useState<'help' | 'skip' | null>(null);
  const [large, enlarge] = useState(false),
    [contrast, enhance] = useState(false);
  const { linear } = usePreferences();
  const elapsed = useResponseTimer(code + item, busy || dialog !== null);
  const interrupt = useCallback(
    (action: ActivityAction) => {
      void act(action);
    },
    [act],
  );
  useInterruption(code, item, interrupt);
  const geometric = exercise.type === 'symbols' || exercise.type === 'difference';
  function answer() {
    if (choice === undefined) return;
    const adaptations = [];
    if (large) adaptations.push('text_enlargement');
    if (contrast || matchMedia('(forced-colors: active)').matches) adaptations.push('contrast');
    if (linear) adaptations.push('linear');
    void act({
      kind: 'answer',
      code,
      item,
      answer: 'option_' + (choice + 1),
      ms: elapsed(),
      adaptations,
    });
  }
  return (
    <section className="visual-card">
      <h2 tabIndex={-1}>{activity.name}</h2>
      <ActivityMeter
        label="Ejercicios resueltos u omitidos"
        value={item - 1}
        total={activity.items.length}
      />
      <GuideNote>{activity.guide}</GuideNote>
      <div className="exercise-tools">
        <button aria-pressed={large} onClick={() => enlarge(!large)}>
          Ampliar
        </button>
        <button aria-pressed={contrast} onClick={() => enhance(!contrast)}>
          Reforzar contraste
        </button>
      </div>
      <div
        className={'exercise-area' + (large ? ' enlarged' : '') + (contrast ? ' reinforced' : '')}
      >
        {exercise.type === 'symbols' && (
          <div className="exercise-model">
            <Figure name={exercise.target} />
          </div>
        )}
        {!geometric && (
          <div className="exercise-notice">
            <span>
              {exercise.type === 'reading' ? 'Aviso universitario' : 'Servicios del campus'}
            </span>
            <p
              style={{
                fontSize: exercise.size * (large ? 1.5 : 1) + 'rem',
                color: contrast ? '#000' : exercise.ink,
              }}
            >
              {exercise.message}
            </p>
          </div>
        )}
        <h3 id="exercise-prompt">
          {!geometric
            ? exercise.question
            : exercise.type === 'symbols'
              ? '¿Cuál coincide con el modelo?'
              : '¿Cuál es diferente?'}
        </h3>
        <div
          role="group"
          aria-labelledby="exercise-prompt"
          className={'exercise-options' + (!geometric || linear ? ' stacked' : '')}
        >
          {exercise.choices.map((v, i) => (
            <button key={i} aria-pressed={choice === i} onClick={() => choose(i)} disabled={busy}>
              <span className="option-tag">{String.fromCharCode(65 + i)}</span>
              {geometric ? <Figure name={v as FigureName} /> : v}
              {choice === i && (
                <span aria-hidden="true" className="option-check">
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <Button disabled={busy || choice === undefined} onClick={answer}>
        Confirmar respuesta
      </Button>
      <ActivityControls
        disabled={busy}
        pause={() => void act({ kind: 'pause', code, item })}
        skip={() => void act({ kind: 'skip_item', code, item })}
        omit={() => show('skip')}
        help={() => {
          show('help');
          void act({ kind: 'help', code, item });
        }}
      />
      {dialog && (
        <Dialog title={dialog === 'help' ? 'Ayuda' : 'Omitir actividad'} onClose={() => show(null)}>
          <GuideNote>
            {dialog === 'help'
              ? help
              : 'Conservarás las respuestas guardadas. Los ejercicios pendientes de esta actividad quedarán omitidos.'}
          </GuideNote>
          <Button onClick={() => show(null)}>Volver al ejercicio</Button>
          {dialog === 'skip' && (
            <Button disabled={busy} onClick={() => void act({ kind: 'skip', code, item })}>
              Confirmar omisión
            </Button>
          )}
        </Dialog>
      )}
    </section>
  );
}
