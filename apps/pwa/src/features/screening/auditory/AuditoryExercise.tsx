import { type ReactNode, useState } from 'react';
import { usePreferences } from '../../../components/accessibility/preferences';
import { GuideNote } from '../../../components/common/GuideNote';
import { Button } from '../../../components/ui/Button';
import { Dialog } from '../../../components/ui/Dialog';
import { ActivityControls, ActivityMeter } from '../shared/ActivityControls';
import { AudioPlayer, type Volume } from '../shared/AudioPlayer';
import type { ExerciseProps } from '../shared/StationPage';
import { useInterruption } from '../shared/useActivitySession';
import { useResponseTimer } from '../shared/useResponseTimer';
import { type AuditoryActivity, trackUrl } from './exercises';

export function AuditoryExercise({
  activity,
  item,
  busy,
  act,
  check,
  ...volume
}: ExerciseProps<AuditoryActivity> & Volume & { check: ReactNode }) {
  const { code, guide, name, help } = activity;
  const exercise = activity.items[item - 1]!;
  const [dialog, show] = useState<'skip' | 'help' | null>(null);
  const [heard, setHeard] = useState(false);
  const [choice, choose] = useState<number>();
  const [large, enlarge] = useState(false);
  const [contrast, enhance] = useState(false);
  const { linear } = usePreferences();
  const stopped = busy || dialog !== null;
  const elapsed = useResponseTimer(code + item, stopped || !heard);
  useInterruption(code, item, act);
  function answer() {
    if (!heard || choice === undefined || stopped) return;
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
      <h2 tabIndex={-1}>{name}</h2>
      <ActivityMeter
        label="Ejercicios resueltos u omitidos"
        value={item - 1}
        total={activity.items.length}
      />
      <GuideNote>{guide}</GuideNote>
      {check ?? (
        <>
          <h3 id="audio-prompt">{exercise.question}</h3>
          <AudioPlayer
            {...volume}
            src={trackUrl(exercise.track)}
            disabled={stopped}
            onStart={() => setHeard(false)}
            onComplete={() => {
              void act({ kind: 'listen', code, item }).then(setHeard);
            }}
          />
          <div className="exercise-tools">
            <button aria-pressed={large} onClick={() => enlarge(!large)}>
              Ampliar
            </button>
            <button aria-pressed={contrast} onClick={() => enhance(!contrast)}>
              Reforzar contraste
            </button>
          </div>
          <div
            className={
              'exercise-area' + (large ? ' enlarged' : '') + (contrast ? ' reinforced' : '')
            }
          >
            <div className="exercise-options stacked" role="group" aria-labelledby="audio-prompt">
              {exercise.choices.map((label, i) => (
                <button
                  className="audio-choice"
                  key={label}
                  aria-pressed={i === choice}
                  disabled={stopped || !heard}
                  onClick={() => choose(i)}
                >
                  <span aria-hidden="true" className="option-tag">
                    {choice === i ? '✓' : String.fromCharCode(65 + i)}
                  </span>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <Button disabled={stopped || !heard || choice === undefined} onClick={answer}>
            Confirmar respuesta
          </Button>
        </>
      )}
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
              ? help +
                ' Si el sonido no te resulta accesible, puedes pasar al siguiente ejercicio o saltar esta actividad.'
              : 'Se conservarán las respuestas guardadas y se omitirán los ejercicios pendientes.'}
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
