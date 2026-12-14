export const technologyCodes = ['navigation', 'request', 'submission', 'settings'] as const;
export type TechnologyCode = (typeof technologyCodes)[number];
export interface CampusScreen {
  title: string;
  actions: Record<string, string>;
  result?: string;
}
export type CampusMap = Record<string, CampusScreen>;
export function campusMap(code: TechnologyCode, item: number): CampusMap {
  const map: CampusMap = {};
  const screen = (id: string, title: string, actions: Record<string, string>, result?: string) => {
    map[id] = { title, actions, ...(result ? { result } : {}) };
  };
  const review = (from: string, result: string) => {
    const id = 'review_' + from;
    screen(id, 'Revisar selección', { edit: from }, result);
    return id;
  };
  if (code === 'navigation' || (code === 'settings' && item === 1)) {
    const sections: Record<string, string[]> =
      code === 'navigation'
        ? {
            classes: ['schedule', 'calendar'],
            library: ['resources', 'catalog'],
            life: ['welfare', 'clubs'],
          }
        : { space: ['preferences'] };
    const leaves = code === 'navigation' ? Object.values(sections).flat() : ['agenda', 'notices'];
    if (code === 'settings') sections.preferences = leaves;
    const entries = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, id]));
    screen('home', 'Campus de práctica', {
      ...entries(code === 'settings' ? ['space'] : Object.keys(sections)),
      directory: 'directory',
    });
    screen('directory', 'Directorio', {
      ...Object.fromEntries(leaves.map((id) => [id, 'directory_' + id])),
      back: 'home',
    });
    for (const [group, ids] of Object.entries(sections)) {
      screen(group, names[group]!, {
        ...entries(ids),
        back: group === 'preferences' ? 'space' : 'home',
        home: 'home',
      });
      for (const id of ids.filter((id) => leaves.includes(id))) {
        for (const parent of [group, 'directory']) {
          const state = parent === 'directory' ? 'directory_' + id : id;
          screen(state, names[id]!, { choose: review(state, id), back: parent, home: 'home' });
        }
      }
    }
  } else if (code === 'request' && item !== 2) {
    screen('home', 'Solicitud de taller', {});
    // Cada revisión conserva la categoría del texto, nunca el contenido.
    screen('review_match', 'Revisar solicitud', { edit: 'home' }, 'match');
    screen('review_other', 'Revisar solicitud', { edit: 'home' }, 'other');
    map.home!.actions = { match: 'review_match', other: 'review_other', invalid: 'invalid' };
    screen('invalid', 'Corregir el campo', map.home!.actions);
  } else if (code === 'request' || (code === 'settings' && item === 3)) {
    const form = code === 'request';
    const first = form ? ['none', 'maps', 'writing', 'photo'] : ['all', 'workshop', 'talk'];
    const second = form ? ['none', 'am', 'pm'] : ['all', 'am', 'pm'];
    const state = (a: string, b: string) =>
      a === first[0] && b === second[0] ? 'home' : a + '_' + b;
    for (const a of first)
      for (const b of second) {
        const id = state(a, b);
        const actions: Record<string, string> = {};
        for (const val of first) actions['first_' + val] = state(val, b);
        for (const val of second) actions['second_' + val] = state(a, val);
        if (!form) actions.clear = 'home';
        if (!form || (a !== 'none' && b !== 'none')) actions.review = review(id, a + '_' + b);
        else actions.invalid = id;
        screen(id, form ? 'Solicitud de taller' : 'Tablón de anuncios', actions);
      }
  } else if (code === 'submission') {
    const folders: Record<string, string[]> = {
      classroom: ['guide', 'map', 'reading'],
      projects: ['plan', 'draft', 'report'],
    };
    const files = Object.values(folders).flat();
    for (const attached of item === 3 ? ['empty', ...files] : ['empty']) {
      const state = (loc: string, selected = 'empty') => loc + '_' + selected + '_' + attached;
      screen(state('root'), 'Carpetas', {
        classroom: state('classroom'),
        projects: state('projects'),
      });
      for (const [folder, ids] of Object.entries(folders)) {
        for (const selected of ['empty', ...ids]) {
          const id = state(folder, selected);
          const actions: Record<string, string> = {
            back: state('root'),
            ...Object.fromEntries(ids.map((f) => [f, state(folder, f)])),
          };
          if (item === 3) {
            if (selected !== 'empty') actions.attach = folder + '_' + selected + '_' + selected;
            if (attached !== 'empty') {
              actions.remove = folder + '_' + selected + '_empty';
              actions.review = review(id, attached);
            }
          } else if (selected !== 'empty') actions.review = review(id, selected);
          screen(id, names[folder]!, actions);
        }
      }
    }
    map.home = map[item === 1 ? 'classroom_empty_empty' : 'root_empty_empty']!;
  } else {
    for (const view of ['day', 'week', 'month']) {
      const id = view === 'week' ? 'home' : view;
      screen(id, 'Vista de la agenda', {
        day: 'day',
        week: 'home',
        month: 'month',
        save: review(id, view),
      });
    }
  }
  return map;
}
export const names: Record<string, string> = {
  classes: 'Clases',
  schedule: 'Horario',
  calendar: 'Calendario',
  library: 'Biblioteca',
  resources: 'Recursos académicos',
  catalog: 'Catálogo',
  life: 'Vida universitaria',
  welfare: 'Bienestar',
  clubs: 'Clubes',
  space: 'Mi espacio',
  preferences: 'Preferencias',
  agenda: 'Agenda',
  notices: 'Avisos',
  directory: 'Todas las páginas',
  choose: 'Elegir esta página',
  back: 'Volver',
  home: 'Inicio',
  edit: 'Volver a editar',
  review: 'Revisar',
  clear: 'Limpiar filtros',
  classroom: 'Clase',
  projects: 'Proyectos',
  guide: 'Guía.pdf',
  map: 'Mapa.pdf',
  reading: 'Lectura.pdf',
  plan: 'Plano.pdf',
  draft: 'Boceto.pdf',
  report: 'Informe.pdf',
  attach: 'Adjuntar o reemplazar',
  remove: 'Quitar adjunto',
  day: 'Día',
  week: 'Semana',
  month: 'Mes',
  save: 'Guardar vista simulada',
  workshop: 'Taller',
  talk: 'Charla',
  pm: 'Tarde',
  am: 'Mañana',
  all: 'Todos',
  none: 'Selecciona',
  maps: 'Cartografía',
  writing: 'Escritura',
  photo: 'Fotografía',
  empty: 'Ninguno',
};
export const technologyTasks: Record<
  TechnologyCode,
  { name: string; prompts: string[]; goals: string[] }
> = {
  navigation: {
    name: 'Encuentra tu destino',
    prompts: [
      'Abre el horario de clases y elige esa página.',
      'Encuentra la página de recursos académicos.',
      'Localiza la información de Bienestar Universitario.',
    ],
    goals: ['schedule', 'resources', 'welfare'],
  },
  request: {
    name: 'Completa tu solicitud',
    prompts: [
      'Escribe o copia el código de taller LUNA. Usa cuatro letras.',
      'Elige el taller Cartografía y la jornada Tarde.',
      'La ficha indica sala 204. Corrige el borrador y revisa la solicitud. Usa tres dígitos.',
    ],
    goals: ['match', 'maps_pm', 'match'],
  },
  submission: {
    name: 'Entrega tu actividad',
    prompts: [
      'Abre la ficha Guía.pdf en Clase y confirma el documento.',
      'Selecciona Plano.pdf en Proyectos y revisa tu selección.',
      'Adjunta Informe.pdf de Proyectos y confirma la entrega simulada.',
    ],
    goals: ['guide', 'plan', 'report'],
  },
  settings: {
    name: 'Configura tu entorno',
    prompts: [
      'Localiza y confirma el panel Agenda.',
      'Cambia la vista de Semana a Día y guarda el cambio.',
      'En el tablón, muestra solo talleres de la tarde y aplica los filtros.',
    ],
    goals: ['agenda', 'day', 'workshop_pm'],
  },
};
