import { useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { GuideNote } from '../../../components/common/GuideNote';
import { OrderedPicker } from '../shared/OrderedPicker';
import { StationPage } from '../shared/StationPage';
import { CognitiveExercise } from './CognitiveExercise';
import { activities, type CognitiveActivity } from './exercises';
import './cognitive.css';

function StationSymbol({ code }: { code: CognitiveActivity['code'] }) {
  const shapes = {
    instructions: 'M4 5h6l2 3h8v11H4z M8 13l3 3 5-5',
    memory: 'M3 7h5v10H3z M10 5h5v12h-5z M17 9h4v8h-4z',
    target: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6 M8 10h4m-2-2v4',
    steps: 'M4 5h2m4 0h10M4 12h2m4 0h7M4 19h2m4 0h5',
  };
  return (
    <svg
      className="cognitive-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      <path d={shapes[code]} />
    </svg>
  );
}
function Practice({ exit }: { exit: () => void }) {
  const [order, change] = useState<number[]>([]);
  const [message, setMessage] = useState('');
  return (
    <section className="visual-card cognitive-task">
      <h2 tabIndex={-1}>Conoce la dinámica</h2>
      <GuideNote>
        Prepara tu mochila. Elige primero la libreta y luego la botella. Puedes cambiar el orden. La
        práctica no se guarda.
      </GuideNote>
      <OrderedPicker
        items={['Botella', 'Libreta', 'Estuche']}
        limit={2}
        order={order}
        change={(v) => {
          change(v);
          setMessage('');
        }}
      />
      <Button
        disabled={order.length !== 2}
        onClick={() =>
          setMessage(
            order.join('.') === '2.1'
              ? '¡Coinciden! Ya conoces los controles.'
              : 'El orden es distinto. Puedes volver a intentarlo.',
          )
        }
      >
        Comprobar práctica
      </Button>
      <p role="status">{message}</p>
      <Button onClick={exit}>Volver a las actividades</Button>
    </section>
  );
}
export default function CognitivePage() {
  return (
    <StationPage
      station="cognitive"
      title="Estación cognitiva"
      activities={activities}
      guide="Vamos a preparar una clase, recordar materiales y orientarnos por el campus. Elige el orden, pide ayuda o descansa cuando quieras. Puedes omitir sin penalización."
      icon={(a) => <StationSymbol code={a.code} />}
      practice={(exit) => <Practice exit={exit} />}
      exercise={(props) => <CognitiveExercise {...props} />}
    />
  );
}
