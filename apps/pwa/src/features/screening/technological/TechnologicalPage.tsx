import { useState } from 'react';
import { technologyCodes, technologyTasks } from '@u-scan/shared';
import { StationPage } from '../shared/StationPage';
import { GuideNote } from '../../../components/common/GuideNote';
import { CampusExercise } from './CampusExercise';
import './campus.css';

function Practice({ exit }: { exit: () => void }) {
  const [open, setOpen] = useState(false);
  const [choice, choose] = useState('');
  const [message, announce] = useState('');
  return (
    <section className="visual-card campus">
      <h2 tabIndex={-1}>Conoce la dinámica</h2>
      <GuideNote>
        Abre el club de lectura, elige el taller de cuentos y confirma tu selección. Puedes volver a
        practicar.
      </GuideNote>
      {open ? (
        <fieldset>
          <legend>Club de lectura</legend>
          {['Cuentos', 'Poesía'].map((v) => (
            <label key={v}>
              <input
                type="radio"
                name="taller"
                checked={choice === v}
                onChange={() => {
                  choose(v);
                  announce('');
                }}
              />
              {v}
            </label>
          ))}
          <button
            disabled={!choice}
            onClick={() =>
              announce(
                choice === 'Cuentos'
                  ? 'Coincide con el encargo.'
                  : 'Revisa el encargo y vuelve a elegir.',
              )
            }
          >
            Comprobar práctica
          </button>
          <button
            onClick={() => {
              setOpen(false);
              choose('');
              announce('');
            }}
          >
            Volver al campus
          </button>
        </fieldset>
      ) : (
        <button onClick={() => setOpen(true)}>Club de lectura</button>
      )}
      <p role="status">{message}</p>
      <button onClick={exit}>Volver a las actividades</button>
    </section>
  );
}
const activities = technologyCodes.map((code) => ({ code, ...technologyTasks[code] }));
export default function TechnologicalPage() {
  return (
    <StationPage
      station="technological"
      title="Estación tecnológica"
      activities={activities}
      guide="Este campus es de práctica. Puedes explorar, pedir ayuda, descansar u omitir un encargo."
      icon={(a) => (
        <span aria-hidden="true">
          {{ navigation: '⌖', request: '✎', submission: '▤', settings: '⚙' }[a.code]}
        </span>
      )}
      practice={(exit) => <Practice exit={exit} />}
      exercise={(props) => <CampusExercise {...props} />}
    />
  );
}
