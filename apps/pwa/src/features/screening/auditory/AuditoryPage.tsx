import { useState } from 'react';
import { GuideNote } from '../../../components/common/GuideNote';
import { Button } from '../../../components/ui/Button';
import { StationPage } from '../shared/StationPage';
import { AudioPlayer, type Volume } from '../shared/AudioPlayer';
import { activities, trackUrl, type AuditoryActivity } from './exercises';
import { AuditoryExercise } from './AuditoryExercise';

function SymbolIcon({ code }: { code: AuditoryActivity['code'] }) {
  const paths = {
    everyday: 'M5 16h14l-2-4V9a5 5 0 0 0-10 0v3z M10 19q2 3 4 0 M12 4V2',
    pairs: 'M3 10v4m4-8v12m4-9v6m5-9v12m4-8v4',
    messages: 'M4 4h16v12H9l-5 4z M8 8h8m-8 4h5',
    sequence: 'M3 17v-4h4v4z M10 17V9h4v8z M17 17V5h4v12z',
  };
  return (
    <svg
      className="audio-symbol"
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={paths[code]} />
    </svg>
  );
}

function SoundCheck({ accept, ...volume }: Volume & { accept: () => void }) {
  const [heard, setHeard] = useState(false);
  return (
    <section aria-label="Ajuste inicial">
      <h3>Antes de escuchar</h3>
      <p>
        Empieza con el volumen bajo. Ajusta también el de tu dispositivo. Si no te resulta cómodo,
        puedes omitir ejercicios o actividades sin reproducirlos.
      </p>
      <AudioPlayer {...volume} src={trackUrl(0)} onComplete={() => setHeard(true)} />
      <Button disabled={!heard || !volume.volume} onClick={accept}>
        Lo escucho cómodamente
      </Button>
    </section>
  );
}

function Practice({ exit, ...volume }: Volume & { exit: () => void }) {
  const [silent, setSilent] = useState(false);
  const [played, setPlayed] = useState(false),
    [answer, setAnswer] = useState<boolean>();
  return (
    <section className="visual-card">
      <h2 tabIndex={-1}>Conoce la dinámica</h2>
      <GuideNote>Practica a tu ritmo. Tus elecciones de práctica no se guardan.</GuideNote>
      <button
        className="practice-link"
        aria-pressed={silent}
        onClick={() => {
          setSilent(!silent);
          setPlayed(false);
          setAnswer(undefined);
        }}
      >
        Practicar sin sonido
      </button>
      {silent ? (
        <p>
          Ejemplo de lectura para practicar los botones. En el escritorio hay un libro y un lápiz.
          ¿Cuántos objetos hay? Esta opción no mide la escucha.
        </p>
      ) : (
        <>
          <p>Prueba los controles y cuenta los tonos. Puedes repetir el audio.</p>
          <AudioPlayer {...volume} src={trackUrl(13)} onComplete={() => setPlayed(true)} />
        </>
      )}
      <div className="exercise-options">
        {(silent ? ['Un objeto', 'Dos objetos'] : ['Un tono', 'Dos tonos']).map((label, i) => (
          <button key={label} disabled={!played && !silent} onClick={() => setAnswer(i === 1)}>
            {label}
          </button>
        ))}
      </div>
      <p role="status">
        {answer === undefined
          ? ''
          : answer
            ? '¡Así es! Puedes practicar de nuevo.'
            : 'Inténtalo de nuevo si quieres.'}
      </p>
      <Button onClick={exit}>Volver a las actividades</Button>
    </section>
  );
}

export default function AuditoryPage() {
  const [volume, setVolume] = useState(30);
  const [ready, setReady] = useState(false);
  const sound = { volume, setVolume };
  const check = ready ? (
    <Button onClick={() => setReady(false)}>Volver a comprobar el audio</Button>
  ) : (
    <SoundCheck {...sound} accept={() => setReady(true)} />
  );
  return (
    <StationPage
      station="auditory"
      title="Estación auditiva"
      activities={activities}
      guide="Elige el orden y escucha a tu ritmo. Puedes repetir, pedir ayuda y omitir. Esta experiencia explora situaciones del campus y no evalúa tu capacidad auditiva."
      intro={check}
      icon={(a) => <SymbolIcon code={a.code} />}
      practice={(exit) => <Practice {...sound} exit={exit} />}
      exercise={(props) => <AuditoryExercise {...props} {...sound} check={ready ? null : check} />}
    />
  );
}
