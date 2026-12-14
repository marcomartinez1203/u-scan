import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import './audio-player.css';
let current: HTMLAudioElement | null = null;

export type Volume = { volume: number; setVolume: (value: number) => void };
type Props = Volume & {
  src: string;
  disabled?: boolean;
  onStart?: () => void;
  onComplete: () => void;
};
export function AudioPlayer({
  src,
  volume,
  setVolume,
  disabled = false,
  onStart,
  onComplete,
}: Props) {
  const media = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<
    'ready' | 'loading' | 'playing' | 'paused' | 'ended' | 'error'
  >('ready');
  const [progress, setProgress] = useState(0);
  const pending = useRef(0);
  const playing = state === 'playing' || state === 'loading';
  useEffect(() => {
    const el = media.current!;
    const hide = () => {
      if (document.hidden) el.pause();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      el.pause();
      if (current === el) current = null;
    };
  }, []);
  useEffect(() => {
    if (disabled) media.current?.pause();
  }, [disabled]);
  function toggle() {
    const el = media.current!;
    const id = ++pending.current;
    if (playing) {
      el.pause();
      setState('paused');
      return;
    }
    if (current && current !== el) current.pause();
    current = el;
    if (state === 'error') el.load();
    if (el.ended) el.currentTime = 0;
    el.volume = volume / 100;
    onStart?.();
    setState('loading');
    void el.play().catch(() => {
      if (media.current === el && pending.current === id) setState('error');
    });
  }
  return (
    <div className="audio-panel">
      <audio
        ref={media}
        src={src}
        preload="auto"
        onPlaying={() => setState('playing')}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration > 0) setProgress(el.currentTime / el.duration);
        }}
        onPause={(e) => {
          if (!e.currentTarget.ended && !e.currentTarget.error) setState('paused');
        }}
        onError={() => setState('error')}
        onEnded={() => {
          setState('ended');
          onComplete();
        }}
      />
      <div className="sound-strip" aria-hidden="true">
        {[2, 3, 6, 3, 4, 7, 5, 2, 4, 6, 3, 2, 5, 4, 7, 3, 2, 4, 6, 3, 2].map((n, i) => (
          <i key={i} style={{ height: n * 5, opacity: i / 21 < progress ? 1 : 0.32 }} />
        ))}
      </div>
      <Button disabled={disabled} onClick={toggle}>
        <span aria-hidden="true">{playing ? 'Ⅱ' : '▶'} </span>
        {playing
          ? 'Pausar audio'
          : state === 'ended'
            ? 'Repetir audio'
            : state === 'paused'
              ? 'Reanudar audio'
              : state === 'error'
                ? 'Reintentar audio'
                : 'Reproducir audio'}
      </Button>
      <label>
        Volumen del audio · {volume} %
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={volume}
          onChange={(e) => {
            const next = e.currentTarget.valueAsNumber;
            setVolume(next);
            if (media.current) media.current.volume = next / 100;
          }}
        />
      </label>
      <span role="status">
        {state === 'playing'
          ? 'Reproduciendo…'
          : state === 'ended'
            ? 'Audio finalizado.'
            : state === 'paused'
              ? 'Audio en pausa.'
              : state === 'loading'
                ? 'Cargando audio…'
                : ''}
      </span>
      {state === 'error' && (
        <div role="alert">
          No se pudo reproducir el audio. Revisa tu conexión y la salida de sonido. Puedes
          reintentar u omitir.
        </div>
      )}
    </div>
  );
}
