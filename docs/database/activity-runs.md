# Ejecución de actividades e interacciones · subfase 9.5

La [migración 20261212000200](../../supabase/migrations/20261212000200_activity_runs.sql) creó la base común. El contrato [visual v1](../../supabase/migrations/20261212000300_visual_v1.sql) habilita las cuatro actividades visuales. La [corrección de identidad](../../supabase/migrations/20261212000400_workflow_identity.sql) permite validar al titular sin ampliar los permisos del rol interno sobre `auth`. La [migración auditiva](../../supabase/migrations/20261212000500_auditory_v1.sql) añade la segunda estación al motor compartido. Consulta las pruebas de [Visual](../architecture/visual.md) y [Auditiva](../architecture/auditory.md).

## Modelo común

```mermaid
erDiagram
  screenings ||--o{ station_runs : contiene
  stations ||--o{ station_runs : identifica
  stations ||--o{ activities : publica
  station_runs ||--o{ activity_runs : planifica
  activities ||--o{ activity_runs : fija_revision
  activity_runs ||--o{ interaction_events : registra
  activity_runs ||--o{ responses : recibe
```

El estudiante se obtiene a través de la sesión y el consentimiento. El modelo sirve para Visual, Auditiva, Cognitiva y Tecnológica. Al iniciar la primera actividad en Visual o Auditiva, `uscan.station_plan_v1` fija en una transacción las revisiones de las cuatro actividades del plan. La práctica «Conoce la dinámica» es opcional y local. Solo en la práctica se muestra corrección.

### `uscan.activity_runs`

Una fila por actividad prevista, incluso si está pendiente. Todas las columnas son obligatorias salvo las fechas marcadas como opcionales.

| Atributo    | Tipo                 | Regla                                                     |
| ----------- | -------------------- | --------------------------------------------------------- |
| id          | uuid                 | PK generada en PostgreSQL                                 |
| run_id      | uuid                 | FK a station_runs.id                                      |
| activity_id | uuid                 | FK a una revisión inmutable de activities.id              |
| state       | text                 | pending, active, paused, interrupted, completed o skipped |
| created_at  | timestamptz          | Alta del plan en el servidor                              |
| started_at  | timestamptz opcional | Primer inicio. Puede faltar si se omitió directamente     |
| ended_at    | timestamptz opcional | Solo para completed o skipped                             |

La clave única `(run_id, activity_id)` evita duplicar la ejecución por reintentos y cubre la búsqueda por estación. Un control adicional serializado por estudiante impide dos versiones del mismo código de actividad en la visita. Índice por `activity_id` para recorrer la FK inversa. No se impone orden entre actividades.

### `uscan.interaction_events`

Registro inmutable de acciones. Los intentos de respuesta siguen en `responses`.

| Atributo        | Tipo              | Regla                                                                                                                      |
| --------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------- |
| id              | uuid              | PK de operación, se conserva al reintentar                                                                                 |
| activity_run_id | uuid              | FK a activity_runs.id                                                                                                      |
| event_no        | bigint            | Orden generado por el servidor dentro de la ejecución bajo bloqueo                                                         |
| kind            | text              | start, pause, interrupt, resume, skip, complete, skip_item, help, listen, replay, adaptation_on, adaptation_off o viewport |
| stimulus_no     | smallint opcional | Posición en la revisión. Obligatoria para omisiones individuales, escuchas y adaptaciones                                  |
| detail          | text opcional     | Lista cerrada según el evento. Sin texto libre                                                                             |
| recorded_at     | timestamptz       | Recepción en el servidor                                                                                                   |

Índice por `(activity_run_id, event_no)` para reconstruir la secuencia e índice único parcial para una omisión por ejercicio. Las adaptaciones admiten ampliación de texto, contraste reforzado, descripción, lectura asistida, presentación lineal o alternativa de entrada. El tamaño de ventana se reduce a una categoría. Solo se registrarán cambios conocidos por la aplicación. No se intentará detectar la discapacidad, el lector de pantalla o el dispositivo individual.

### Cambios en tablas existentes

- **activities** incorpora `stimulus_count smallint` positivo, opcional para revisiones históricas. Solo se planifican revisiones con cantidad definida. Cada par `(activity_id, stimulus_no)` identifica un estímulo en la especificación inmutable `spec_ref`. Cambiar contenido, parámetros, orden canónico u opciones exige publicar otra versión de la actividad. La posición canónica permanece estable aunque cambie el orden de presentación.
- **responses** incorpora `stimulus_no smallint` y `last_event_no bigint` obligatorios, una FK compuesta de `(run_id, activity_id)` a `activity_runs` y un índice por esos campos y estímulo. Mantiene UUID, secuencia por estación, código, duración y fecha. Cada reintento de red debe reutilizar el UUID y los datos originales. La operación visual rechaza reintentos con contenido diferente.
- **station_runs, screenings, consents y findings** conservan su estructura. No se agregan puntuaciones, claves de corrección, indicadores ni identificadores personales.

## Estados y participación

| Evento            | Origen                                                                 | Destino              |
| ----------------- | ---------------------------------------------------------------------- | -------------------- |
| start             | pending                                                                | active               |
| pause o interrupt | active                                                                 | paused o interrupted |
| resume            | paused o interrupted                                                   | active               |
| skip              | pending, active, paused o interrupted con ejercicios pendientes        | skipped              |
| complete          | active con todos los ejercicios respondidos u omitidos individualmente | completed            |

Los eventos de ayuda, adaptación, ventana, escucha y omisión individual requieren actividad activa. Auditiva registra la primera reproducción completa como `listen` y las siguientes como `replay`. El cliente envía `listen` y la función elige el evento bajo bloqueo. No se puede omitir un ejercicio ya respondido ni contestar uno omitido. Omitir una actividad conserva los intentos previos y descarta los ejercicios pendientes. Los estados finales son irreversibles. El cierre de la sesión o la retirada del consentimiento impiden nuevas escrituras. El último estado se conserva como historial. Sin conexión, la aplicación deberá consultar el servidor antes de reanudar. Una interrupción abrupta puede no generar un evento confirmado.

Al confirmar el cierre, `uscan.station_plan_v1` comprueba que las cuatro actividades hayan terminado. Cuenta los estímulos distintos con respuesta confirmada entre los doce previstos. El tiempo, las adaptaciones y la opción elegida no afectan la participación.

| Participación   | Regla al cerrar                                   |
| --------------- | ------------------------------------------------- |
| Completa        | Todos los ejercicios respondidos                  |
| Parcial         | Algún ejercicio respondido y alguno omitido       |
| Omisión íntegra | Ninguna respuesta y todos los ejercicios omitidos |

El cierre voluntario cuenta como avance del recorrido y la participación se muestra por separado. Una actividad interrumpida queda pendiente de resolución.

El servidor fija `last_event_no` bajo bloqueo al insertar la respuesta. Para reconstruir la presentación se consideran los eventos de esa ejecución hasta ese número, con el último cambio de cada adaptación para el estímulo en cuestión. La operación visual registra las condiciones comunicadas por la aplicación en la misma transacción que la respuesta.

## Permisos y despliegue

- RLS activa en las dos tablas. `authenticated` puede leer únicamente filas propias por la cadena de propiedad hasta `auth.uid()`. Asesores y coordinadores no reciben acceso al historial ajeno. `anon`, `PUBLIC` y `service_role` no reciben permisos sobre las tablas.
- `uscan_workflow`, sin inicio de sesión, puede leer y escribir en el contexto del titular. Solo inserta identificadores de planificación o eventos, y actualiza estado y fechas de la ejecución. Las escrituras verifican titularidad, consentimiento vigente, sesión abierta y estación sin finalizar. Sin permisos de borrado. Los cambios de estado se procesan al insertar eventos.
- Las operaciones `public.uscan_visual_v1(uuid, jsonb)` y `public.uscan_auditory_v1(uuid, jsonb)` permiten ejecución por `authenticated`. El servidor controla las opciones de cada revisión. La función compartida es privada y cada operación pública fija su propia estación.
- Ejecutar en orden tras `20261212000100_journey.sql`, en una única transacción y únicamente tras recibir autorización. El ensayo local usa una base efímera. Si hay respuestas históricas, la migración se detiene antes del cambio y se requiere un mapeo verificable de estímulos. Nunca se asignan posiciones arbitrarias ni se eliminan filas.
- Se verificaron 18 tablas con RLS, 26 FK, 49 índices, 83 restricciones, 35 políticas y 22 disparadores de aplicación. El generador de tipos reconoce relaciones compuestas. Si se habilitan nuevas operaciones, regenera los tipos desde PostgreSQL.

## Ensayo local

La [prueba de la migración](../../apps/api/tests/activity-runs.mjs) utiliza PGlite instalado según la [guía de PostgreSQL local](phase-7.md). Desde la raíz se puede repetir con PowerShell.

```powershell
node apps/api/tests/activity-runs.mjs (Join-Path $env:TEMP 'uscan-phase7-engine/node_modules/@electric-sql/pglite/dist/index.js')
```

La prueba aplica las cuatro versiones previas en memoria, ensaya el rechazo ante respuestas antiguas y comprueba el nuevo esquema sin registros históricos. Un contrato temporal comprueba respuestas repetidas y adaptaciones. Se revierten la ampliación y todas las filas del ensayo. Las pruebas de integración se documentan en la [estación visual](../architecture/visual.md).
