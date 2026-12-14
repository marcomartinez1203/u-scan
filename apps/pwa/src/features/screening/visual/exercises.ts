export const figures = {
  circle: 'Círculo',
  triangle: 'Triángulo',
  square: 'Cuadrado',
  diamond: 'Rombo',
  up: 'Flecha hacia arriba',
  right: 'Flecha hacia la derecha',
  left: 'Flecha hacia la izquierda',
  north: 'Punto en la parte superior',
  south: 'Punto en la parte inferior',
  bars: 'Dos líneas verticales',
  lines: 'Dos líneas horizontales',
};
export type FigureName = keyof typeof figures;
export type Exercise =
  | { type: 'symbols'; target: FigureName; choices: FigureName[] }
  | { type: 'difference'; choices: FigureName[] }
  | {
      type: 'reading' | 'contrast';
      message: string;
      question: string;
      choices: string[];
      size: number;
      ink: string;
    };
type Activity = {
  code: string;
  name: string;
  guide: string;
  help: string;
  icon: FigureName;
  items: [Exercise, Exercise, Exercise];
};
// Revisión 1. Los índices canónicos identifican estímulos de esta revisión.
export const activities: Activity[] = [
  {
    code: 'symbols',
    name: 'Encuentra el símbolo',
    icon: 'diamond',
    guide: 'Elige la figura que coincide con el modelo.',
    help: 'Mira el contorno de la figura central. Busca la misma forma entre las cuatro opciones.',
    items: [
      { type: 'symbols', target: 'diamond', choices: ['square', 'circle', 'diamond', 'triangle'] },
      { type: 'symbols', target: 'triangle', choices: ['triangle', 'diamond', 'square', 'circle'] },
      { type: 'symbols', target: 'square', choices: ['circle', 'square', 'triangle', 'diamond'] },
    ],
  },
  {
    code: 'reading',
    name: 'Lee el aviso',
    icon: 'lines',
    guide: 'Lee el aviso y busca la información que te pido. El texto seguirá visible.',
    help: 'Puedes consultar el aviso las veces que necesites y ampliar el texto. Elige una de las tres opciones.',
    items: [
      {
        type: 'reading',
        size: 1.5,
        ink: '#172e27',
        message: 'La biblioteca estará abierta hasta las seis de la tarde.',
        question: '¿A qué hora cierra la biblioteca?',
        choices: ['A las cuatro', 'A las seis', 'A las ocho'],
      },
      {
        type: 'reading',
        size: 1.25,
        ink: '#172e27',
        message: 'La charla de bienvenida será en el auditorio.',
        question: '¿Dónde será la charla?',
        choices: ['En la cafetería', 'En la biblioteca', 'En el auditorio'],
      },
      {
        type: 'reading',
        size: 1,
        ink: '#172e27',
        message: 'La jornada de inscripción comienza el martes.',
        question: '¿Qué día inicia la inscripción?',
        choices: ['El martes', 'El jueves', 'El sábado'],
      },
    ],
  },
  {
    code: 'contrast',
    name: 'Distingue el mensaje',
    icon: 'south',
    guide:
      'Identifica el servicio que aparece en el letrero. El contraste cambiará entre ejercicios.',
    help: 'Compara el nombre del letrero con las opciones. Si lo necesitas, activa el contraste reforzado.',
    items: [
      {
        type: 'contrast',
        size: 1.25,
        ink: '#383838',
        message: 'Enfermería',
        question: '¿Qué servicio aparece en el letrero?',
        choices: ['Enfermería', 'Biblioteca', 'Cafetería'],
      },
      {
        type: 'contrast',
        size: 1.25,
        ink: '#595959',
        message: 'Biblioteca',
        question: '¿Qué servicio aparece en el letrero?',
        choices: ['Admisiones', 'Cafetería', 'Biblioteca'],
      },
      {
        type: 'contrast',
        size: 1.25,
        ink: '#767676',
        message: 'Admisiones',
        question: '¿Qué servicio aparece en el letrero?',
        choices: ['Enfermería', 'Admisiones', 'Biblioteca'],
      },
    ],
  },
  {
    code: 'difference',
    name: 'Encuentra la diferencia',
    icon: 'right',
    guide: 'Elige la figura diferente entre las cuatro opciones.',
    help: 'Compara la orientación de las flechas, la posición del punto o la dirección de las líneas.',
    items: [
      { type: 'difference', choices: ['up', 'up', 'right', 'up'] },
      { type: 'difference', choices: ['north', 'south', 'south', 'south'] },
      { type: 'difference', choices: ['bars', 'bars', 'bars', 'lines'] },
    ],
  },
];
