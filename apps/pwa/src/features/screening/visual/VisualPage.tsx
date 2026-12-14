import { StationPage } from '../shared/StationPage';
import { activities } from './exercises';
import { Practice, VisualExercise } from './VisualExercise';
import { Figure } from './Figure';

export function VisualPage() {
  return (
    <StationPage
      station="visual"
      title="Estación visual"
      activities={activities}
      guide="Practica con figuras y avisos del campus. Puedes elegir el orden, pedir ayuda, pausar u omitir. No hay límite de tiempo."
      icon={(a) => <Figure name={a.icon} decorative />}
      practice={(exit) => <Practice exit={exit} />}
      exercise={(props) => <VisualExercise {...props} />}
    />
  );
}
