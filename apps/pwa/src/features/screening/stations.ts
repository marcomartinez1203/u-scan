export const stations = [
  {
    id: 'visual',
    name: 'Visual',
    summary: 'Percepción y lectura',
    description: 'Explora cómo percibes formas y reconoces información visual.',
  },
  {
    id: 'auditory',
    name: 'Auditiva',
    summary: 'Sonidos e instrucciones',
    description: 'Conoce la estación dedicada a escuchar y comprender instrucciones.',
  },
  {
    id: 'cognitive',
    name: 'Cognitiva',
    summary: 'Atención y memoria',
    description: 'Descubre la dimensión de atención, memoria y comprensión de indicaciones.',
  },
  {
    id: 'technological',
    name: 'Tecnológica',
    summary: 'Navegación digital',
    description: 'Explora cómo te orientas e interactúas en entornos digitales.',
  },
] as const;
export type Station = (typeof stations)[number];
