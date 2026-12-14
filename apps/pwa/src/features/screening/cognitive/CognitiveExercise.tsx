import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { cognitiveSize, type CognitiveAction } from '@u-scan/shared';
import { usePreferences } from '../../../components/accessibility/preferences';
import { GuideNote } from '../../../components/common/GuideNote';
import { Button } from '../../../components/ui/Button';
import { Dialog } from '../../../components/ui/Dialog';
import { ActivityControls, ActivityMeter } from '../shared/ActivityControls';
import { OrderedPicker } from '../shared/OrderedPicker';
import type { ExerciseProps } from '../shared/StationPage';
import { useInterruption, viewport } from '../shared/useActivitySession';
import { useResponseTimer } from '../shared/useResponseTimer';
import type { CognitiveActivity } from './exercises';

type Phase = 'ready' | 'expose' | 'respond' | 'waiting' | 'interrupted';

function subscribeLayout(update: () => void) {
  const colors = matchMedia('(forced-colors: active)');
  colors.addEventListener('change', update);
  window.addEventListener('resize', update);
  return () => {
    colors.removeEventListener('change', update);
    window.removeEventListener('resize', update);
  };
}
const forcedContrast = () => matchMedia('(forced-colors: active)').matches;

export function CognitiveExercise({
  activity,
  item,
  attempt,
  act,
  busy,
}: ExerciseProps<CognitiveActivity>) {
  const { code, name, guide, help } = activity;
  const { choices, prompt } = activity.items[item - 1]!;
  const memory = code === 'memory';
  const [stage, setPhase] = useState<Phase>('ready');
  const [localAttempt, rememberAttempt] = useState<string | null>();
  const phase =
    (stage === 'expose' || stage === 'respond') && localAttempt !== attempt ? 'ready' : stage;
  const lastLayout = useRef('');
  const [model, setModel] = useState<string>();
  const [order, setOrder] = useState<number[]>([]);
  const [edits, setEdits] = useState(0);
  const [large, enlarge] = useState(false);
  const [strong, enhance] = useState(false);
  const [dialog, show] = useState<'skip' | 'help' | null>(null);
  const { linear } = usePreferences();
  const forced = useSyncExternalStore(subscribeLayout, forcedContrast);
  const width = useSyncExternalStore(subscribeLayout, viewport);
  const contrast = strong || forced;
  const count = cognitiveSize(code, item);
  const blocked = busy || dialog !== null || phase === 'waiting' || phase === 'interrupted';
  const timerKey = code + item + (attempt ?? '');
  const exposure = useResponseTimer(timerKey, blocked || phase !== 'expose');
  const response = useResponseTimer(timerKey, blocked || phase !== 'respond');
  const context = useCallback(
    () => ({
      code,
      item,
      attempt,
      layout: [
        width,
        linear ? 'linear' : 'grid',
        large ? 'large' : 'base',
        contrast ? 'contrast' : 'standard',
      ].join('.'),
    }),
    [code, item, attempt, linear, large, contrast, width],
  );
  useEffect(() => {
    if (blocked || (phase !== 'expose' && phase !== 'respond')) return;
    const current = context();
    if (current.layout === lastLayout.current) return;
    lastLayout.current = current.layout;
    void act({ ...current, kind: 'mode' });
  }, [phase, context, blocked, act]);
  const heading = useRef<HTMLHeadingElement>(null);
  const cancelled = useRef(false);
  const interrupt = useCallback(() => {
    cancelled.current = true;
    setModel(undefined);
    setPhase('interrupted');
    show(null);
  }, []);
  useInterruption(code, item, interrupt);
  useEffect(() => {
    window.addEventListener('pagehide', interrupt);
    return () => window.removeEventListener('pagehide', interrupt);
  }, [interrupt]);
  useEffect(() => {
    if (phase === 'interrupted' && !busy) void act({ ...context(), kind: 'interrupt' });
  }, [phase, busy, act, context]);
  useEffect(() => {
    if (phase === 'expose' || phase === 'respond') heading.current?.focus();
  }, [phase]);
  function present() {
    setPhase('waiting');
    setOrder([]);
    setEdits(0);
    setModel(undefined);
    lastLayout.current = context().layout;
    void act({ ...context(), kind: 'present' }, (row) => {
      if (cancelled.current || document.hidden) {
        interrupt();
        return;
      }
      if (memory && !row.model) {
        setPhase('ready');
        return;
      }
      rememberAttempt(row.attempt);
      setModel(row.model);
      setPhase(memory ? 'expose' : 'respond');
    });
  }
  function hideModel() {
    const ms = exposure();
    setModel(undefined);
    setPhase('waiting');
    void act({ ...context(), kind: 'exposure', ms }, () => {
      if (cancelled.current || document.hidden) {
        interrupt();
        return;
      }
      setPhase('respond');
    });
  }
  function leave(kind: 'pause' | 'skip' | 'skip_item') {
    setModel(undefined);
    setPhase('waiting');
    void act({ ...context(), kind });
  }
  function answer() {
    if (blocked || phase !== 'respond' || order.length !== count) return;
    const adaptations = [];
    if (linear) adaptations.push('linear');
    if (large) adaptations.push('text_enlargement');
    if (contrast) adaptations.push('contrast');
    const command: CognitiveAction = {
      ...context(),
      kind: 'answer',
      answer: order.join('.'),
      edits,
      ms: response(),
      adaptations,
    };
    void act(command);
  }
  return (
    <section className="visual-card cognitive-task">
      <h2 tabIndex={-1}>{name}</h2>
      <ActivityMeter label="Ejercicios resueltos u omitidos" value={item - 1} total={3} />
      <GuideNote>{guide}</GuideNote>
      <div className="exercise-tools">
        <button
          aria-label="Ampliar"
          disabled={blocked}
          aria-pressed={large}
          onClick={() => enlarge(!large)}
        >
          Ampliar
        </button>
        <button
          aria-label="Reforzar contraste"
          disabled={blocked}
          aria-pressed={strong}
          onClick={() => enhance(!strong)}
        >
          Reforzar contraste
        </button>
      </div>
      {phase === 'ready' && (
        <>
          {attempt && (
            <p role="status">
              Quedó un intento sin confirmar. Puedes reiniciar este ejercicio u omitirlo. El nuevo
              intento quedará registrado.
            </p>
          )}
          {memory && (
            <p>
              Verás {count} materiales. Si pausas o sales, necesitarás reiniciar el intento para
              verlos otra vez.
            </p>
          )}
          <Button disabled={blocked} onClick={present}>
            {attempt ? 'Reiniciar ejercicio' : 'Iniciar ejercicio'}
          </Button>
        </>
      )}
      {phase === 'interrupted' && (
        <p role="status">Ejercicio interrumpido. Se conserva el avance confirmado.</p>
      )}
      <div className={'cognitive-board' + (large ? ' bigger' : '') + (contrast ? ' stronger' : '')}>
        {phase === 'expose' && model && (
          <>
            <h3 tabIndex={-1} ref={heading}>
              Recuerda este orden
            </h3>
            <ol className={'memory-order' + (linear ? ' linear' : '')}>
              {model.split('.').map((id, i) => (
                <li key={id}>
                  <span aria-hidden="true">{i + 1}</span>
                  {choices[Number(id) - 1]}
                </li>
              ))}
            </ol>
            <Button disabled={blocked} onClick={hideModel}>
              Ocultar y responder
            </Button>
          </>
        )}
        {phase === 'respond' && (
          <>
            <h3 tabIndex={-1} ref={heading}>
              {prompt}
            </h3>
            <OrderedPicker
              items={choices}
              order={order}
              limit={count}
              disabled={blocked}
              linear={linear}
              directory={code === 'target'}
              change={(next) => {
                setOrder(next);
                setEdits((n) => n + 1);
              }}
            />
            <Button disabled={blocked || order.length !== count} onClick={answer}>
              Confirmar respuesta
            </Button>
            {memory && (
              <button className="practice-link" disabled={blocked} onClick={present}>
                Reiniciar y volver a ver la secuencia
              </button>
            )}
          </>
        )}
      </div>
      <ActivityControls
        disabled={blocked}
        pause={() => leave('pause')}
        skip={() => leave('skip_item')}
        omit={() => show('skip')}
        help={() => {
          show('help');
          void act({ ...context(), kind: 'help' });
        }}
      />
      {dialog && (
        <Dialog title={dialog === 'help' ? 'Ayuda' : 'Omitir actividad'} onClose={() => show(null)}>
          <GuideNote>
            {dialog === 'help'
              ? help
              : 'Conservarás las respuestas confirmadas. Se omitirán los ejercicios pendientes de esta actividad.'}
          </GuideNote>
          <Button onClick={() => show(null)}>Volver al ejercicio</Button>
          {dialog === 'skip' && (
            <Button disabled={busy} onClick={() => leave('skip')}>
              Confirmar omisión
            </Button>
          )}
        </Dialog>
      )}
    </section>
  );
}
