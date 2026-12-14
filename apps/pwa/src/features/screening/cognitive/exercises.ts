import type { CognitiveCode } from '@u-scan/shared';

type Exercise = { prompt: string; choices: readonly string[] };
export type CognitiveActivity = {
  code: CognitiveCode;
  name: string;
  guide: string;
  help: string;
  items: readonly [Exercise, Exercise, Exercise];
};
const supplies = ['Agenda', 'Guía', 'Mapa', 'Carné'];
const remember = 'Reproduce el orden de los materiales.';
const find = 'Busca el aula B27.';
export const activities: CognitiveActivity[] = [
  {
    code: 'instructions',
    name: 'Sigue las instrucciones',
    guide: 'Prepara tu carpeta para la clase. Selecciona los materiales en el orden indicado.',
    help: 'Cada selección ocupa un lugar. Puedes quitarla o moverla antes de confirmar.',
    items: [
      { prompt: 'Añade la guía.', choices: supplies },
      { prompt: 'Añade primero el mapa y después la agenda.', choices: supplies },
      { prompt: 'Añade el carné, luego la guía y al final el mapa.', choices: supplies },
    ],
  },
  {
    code: 'memory',
    name: 'Recuerda la secuencia',
    guide:
      'Observa los materiales a tu ritmo. Cuando estés listo, oculta el modelo y reconstruye el orden.',
    help: 'Puedes ordenar las fichas y corregir tu selección. Para ver el modelo de nuevo debes reiniciar el intento.',
    items: [
      { prompt: remember, choices: ['Llave', 'Libro'] },
      { prompt: remember, choices: ['Libro', 'Reloj', 'Lápiz'] },
      { prompt: remember, choices: ['Libro', 'Reloj', 'Lápiz', 'Llave'] },
    ],
  },
  {
    code: 'target',
    name: 'Encuentra el objetivo',
    guide: 'Localiza el aula de tu clase en el directorio del campus.',
    help: 'Lee el código de referencia y elige una ficha. Puedes cambiar la selección antes de confirmar.',
    items: [
      { prompt: find, choices: ['A14', 'B27', 'C36', 'D58', 'E49', 'F63'] },
      { prompt: find, choices: ['B24', 'D58', 'A14', 'E49', 'B27', 'C27'] },
      { prompt: find, choices: ['C27', 'B37', 'B24', 'B27', 'F63', 'B29'] },
    ],
  },
  {
    code: 'steps',
    name: 'Organiza los pasos',
    guide: 'Organiza las tarjetas siguiendo la regla de cada situación del campus.',
    help: 'Selecciona las acciones una a una. Usa Subir y Bajar para ajustar la lista o Quitar para volver a elegir.',
    items: [
      {
        prompt: 'Abre la entrega antes de adjuntar el documento. Envíalo después de adjuntarlo.',
        choices: ['Enviar', 'Abrir la entrega', 'Adjuntar el documento'],
      },
      {
        prompt:
          'Abre el formulario al inicio. Elige sala y día en cualquier orden antes de confirmar.',
        choices: ['Elegir día', 'Confirmar la reserva', 'Abrir el formulario', 'Elegir sala'],
      },
      {
        prompt:
          'Elige el tema antes de crear las diapositivas. Ensaya con ellas antes de presentar.',
        choices: ['Ensayar', 'Crear diapositivas', 'Presentar', 'Elegir tema'],
      },
    ],
  },
];
