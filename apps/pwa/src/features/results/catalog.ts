import type { StationCode } from '@u-scan/shared';

export const topics = {
  visual: {
    slug: 'visual',
    title: 'Lectura y materiales',
    tip: 'Puedes probar texto ampliable, documentos accesibles o una versión con mayor contraste.',
    activities: {
      symbols: 'Encuentra el símbolo',
      reading: 'Lee el aviso',
      contrast: 'Distingue el mensaje',
      difference: 'Encuentra la diferencia',
    },
  },
  auditory: {
    slug: 'auditiva',
    title: 'Audio y video',
    tip: 'Para seguir una clase grabada, puedes buscar subtítulos o consultar una transcripción.',
    activities: {
      everyday: 'Identifica el sonido',
      pairs: 'Distingue los sonidos',
      messages: 'Escucha el mensaje',
      sequence: 'Sigue la secuencia',
    },
  },
  cognitive: {
    slug: 'cognitiva',
    title: 'Instrucciones',
    tip: 'Puedes dividir una tarea en pasos y marcar cada paso en una lista.',
    activities: {
      instructions: 'Sigue las instrucciones',
      memory: 'Recuerda la secuencia',
      target: 'Encuentra el objetivo',
      steps: 'Organiza los pasos',
    },
  },
  technological: {
    slug: 'tecnologica',
    title: 'Entorno digital',
    tip: 'Puedes explorar atajos de teclado o consultar una guía paso a paso del campus virtual.',
    activities: {
      navigation: 'Encuentra tu destino',
      request: 'Completa tu solicitud',
      submission: 'Entrega tu actividad',
      settings: 'Configura tu entorno',
    },
  },
} satisfies Record<
  StationCode,
  { slug: string; title: string; tip: string; activities: Record<string, string> }
>;
