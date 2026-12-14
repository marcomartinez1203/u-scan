import type { AuditoryCode } from '@u-scan/shared';

export type AuditoryActivity = {
  code: AuditoryCode;
  name: string;
  guide: string;
  help: string;
  items: readonly { track: number; question: string; choices: readonly string[] }[];
};
export function trackUrl(i: number) {
  return new URL(`./audio/v1-${i}.wav`, import.meta.url).href;
}
const pair = { question: '¿Cómo son los dos sonidos?', choices: ['Iguales', 'Diferentes'] };
const order = ['Golpe, campana, golpe', 'Campana, golpe, golpe', 'Golpe, golpe, campana'];
export const activities: AuditoryActivity[] = [
  {
    code: 'everyday',
    name: 'Identifica el sonido',
    guide: 'Escucha un sonido cotidiano y elige lo que te recuerda.',
    help: 'Piensa en el lugar donde podrías escucharlo. Puedes repetirlo sin límite.',
    items: [
      {
        track: 1,
        question: '¿Qué escuchaste?',
        choices: ['Un teclado', 'Una campana', 'Una puerta al cerrarse'],
      },
      {
        track: 2,
        question: '¿Qué escuchaste?',
        choices: ['Un silbido', 'Una alarma de auto', 'Alguien tocando una puerta'],
      },
      {
        track: 3,
        question: '¿Qué escuchaste?',
        choices: ['Una notificación electrónica', 'Una pelota que rebota', 'Una cremallera'],
      },
    ],
  },
  {
    code: 'pairs',
    name: 'Distingue los sonidos',
    guide: 'Escucha dos sonidos separados por una pausa y compáralos.',
    help: 'Presta atención al sonido de cada parte. El espacio de silencio las separa.',
    items: [4, 5, 6].map((track) => ({ track, ...pair })),
  },
  {
    code: 'messages',
    name: 'Escucha el mensaje',
    guide: 'Escucha un aviso del campus y elige el dato que se pregunta.',
    help: 'Lee primero la pregunta y vuelve a escuchar el mensaje cuando quieras.',
    items: [
      {
        track: 7,
        question: '¿En qué sala será la clase?',
        choices: ['Sala uno', 'Sala tres', 'Sala dos'],
      },
      {
        track: 8,
        question: '¿Qué se debe presentar al entrar?',
        choices: ['El carné', 'El horario', 'Un informe'],
      },
      {
        track: 9,
        question: '¿A qué hora cierra la biblioteca?',
        choices: ['A las cuatro de la tarde', 'A las seis de la tarde', 'A las ocho de la noche'],
      },
    ],
  },
  {
    code: 'sequence',
    name: 'Sigue la secuencia',
    guide: 'Escucha tres sonidos y elige el orden en que aparecieron.',
    help: 'Recuerda qué sonido fue primero, cuál siguió y cuál cerró la secuencia.',
    items: [10, 11, 12].map((track, i) => ({
      track,
      question: '¿En qué orden sonaron?',
      choices: i === 0 ? [order[1]!, order[0]!, order[2]!] : order,
    })),
  },
];
