# U-Scan · 9.12 · Panel de Bienestar Universitario

**Subfase 9.12 · 14 de diciembre de 2026 · UPC, Seccional Aguachica.** M1 y M2 se aplicaron en Supabase. Las secciones 1 a 8 documentan el análisis previo y la propuesta. Las secciones 9 a 11 recogen la implementación, las pruebas locales y el despliegue verificado.

**Decisión recomendada.** Empezar por la bandeja, la asignación y el seguimiento de solicitudes voluntarias. Coordinación distribuye el trabajo y consulta los totales que se autoricen. Cada profesional ve únicamente sus casos abiertos y vigentes. Los reportes académicos requieren un acuerdo sobre finalidad y privacidad. Los resultados experimentales se mantienen fuera del panel.

## 1. Evidencia y límites actuales

El _Proyecto de Grado, Formato II_ de Marco Martínez y Camilo Reyes sitúa el proyecto en la identificación temprana de posibles barreras de accesibilidad en estudiantes de primer ingreso de Aguachica. Los objetivos 1.3 y los apartados sobre tratamiento de datos, instrumento y pilotaje fundamentan una herramienta educativa de participación voluntaria. El panel atenderá solicitudes expresas. Quedan excluidos los diagnósticos, la clasificación de estudiantes, las remisiones automáticas y las decisiones sobre admisión, permanencia o rendimiento.

**Verificación en Supabase.** Se cotejaron en una transacción de solo lectura los nombres y el contenido de las 13 migraciones, hasta [20261214000100_support_v1.sql](../../supabase/migrations/20261214000100_support_v1.sql). El inventario arrojó 20 tablas con RLS, 31 claves foráneas, 54 índices, 110 restricciones y 39 políticas. Se comprobaron las concesiones de ejecución de las RPC y los privilegios de tabla y columna. No se consultaron fichas personales.

En el corte había **0 asignaciones de rol institucional, 0 estudiantes vinculados, 0 solicitudes, 0 opciones de apoyo habilitadas y 0 versiones efectivas de consentimiento**. Son conteos técnicos de esta instalación. No describen la población universitaria, las cuentas de Auth ni la oferta real de la sede. El primer acceso institucional requiere designación externa de personal autorizado. El panel no creará su propio primer administrador.

| Base revisada                                                                                                                                             | Qué permite hoy                                                                                                                                                                                                               | Consecuencia para el panel                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 9.1–9.3 · [Identidad](../../apps/api/src/modules/auth/account-access.ts), [perfil](student-profile.md) y [consentimientos](consents.md)                   | `accountAccess` verifica el token y consulta `uscan_my_access`. `students.user_id` referencia Auth. `staff_roles` admite `advisor` y `coordinator`. `consents.version_id` determina la finalidad mediante `consent_versions`. | El vínculo se deriva de `students`. Una cuenta, una declaración en `student_declarations` y un vínculo estudiantil tienen significados distintos. No se puede inferir matrícula vigente.              |
| 9.4–9.8 · [Recorrido](journey.md) y estaciones [visual](visual.md), [auditiva](auditory.md), [cognitiva](cognitive.md) y [tecnológica](technological.md)  | `screenings` distingue `open`, `completed` y `stopped`. `station_runs` conserva apertura y cierre por estación. `activities` versiona el contenido y `activity_runs` registra ejecución.                                      | Un cierre técnico admite omisiones. No demuestra que se respondió, que se superó una actividad ni que exista una barrera.                                                                             |
| 9.9 · [Definiciones](../../apps/api/src/modules/screening/indicators/definitions.ts) y [motor](../../apps/api/src/modules/screening/indicators/engine.ts) | `indicators` contiene definiciones. El motor 0.1.0, metodología 0.1, conserva 16 indicadores experimentales y la comparación desautorizada. `indicator_calculations` tiene políticas de validación privada.                   | Mantener fuera de los contratos del panel `indicator_calculations`, `findings`, claves, respuestas y trazas. No invocar el motor ni usar sus credenciales.                                            |
| 9.10 · [Participación](../../apps/api/src/modules/results/results.service.ts)                                                                             | La publicación sigue en `not_enabled`. `uscan_participation_v1` ofrece al titular información de su recorrido finalizado con consentimiento vigente.                                                                          | Reutilizar el significado de los estados. Nunca ejecutar la consulta suplantando al estudiante ni ampliar su RLS para generar reportes.                                                               |
| 9.11 · [Apoyo](support.md) y [contratos](../../packages/shared/src/support.ts)                                                                            | `support_types`, `referrals` y `referral_events` ya contienen tipo, consentimiento, asesor actual, historial, autor, hora, revisión e idempotencia.                                                                           | Reutilizar el ciclo y `SupportCommand`. `uscan_support_read_v1` es una consulta del titular. Faltan la proyección institucional, el registro de actuaciones sin transición y la auditoría de lectura. |

La política `own` en `referrals` convive con la revocación de lectura directa para `authenticated`. Las políticas de `referral_events` solo conceden lectura e inserción al flujo autorizado. `uscan_case_queue` entrega cuatro campos de abiertos autorizados, sin estado ni revisión. `uscan_case_contact` devuelve un identificador de cuenta al asesor asignado. Ninguna de estas funciones proporciona nombres, directorio ni correo. Ambas permiten ejecución autenticada directa y tendrían que quedar cubiertas por la auditoría. Las antiguas `uscan_assign`, `uscan_close_case`, `uscan_refer`, `uscan_referrals` y `uscan_supports` siguen revocadas.

## 2. Matriz de permisos propuesta

`advisor` representa al profesional de Bienestar y `coordinator` a coordinación. «Administrador técnico» describe una responsabilidad de infraestructura fuera de la aplicación. El esquema actual no contiene ese rol. Las funciones internas de PostgreSQL tampoco son perfiles de personas.

| Operación                                                      | Estudiante sin rol institucional       | Profesional                                               | Coordinación                              | Administración técnica         |
| -------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------- | ----------------------------------------- | ------------------------------ |
| Abrir el panel                                                 | Denegado                               | Bandeja propia                                            | Resumen y bandeja                         | Sin acceso por función técnica |
| Consultar solicitudes                                          | Propias en Apoyo                       | Abiertas asignadas                                        | Abiertas de la sede, proyección operativa | Denegado                       |
| Buscar estudiantes                                             | Perfil propio                          | Referencias de casos propios y vigentes                   | Sin listado nominal                       | Denegado                       |
| Consultar programa y periodo                                   | Propios                                | Solo en caso asignado y con finalidad habilitada          | Solo agregados autorizados                | Denegado                       |
| Consultar contacto                                             | Cuenta propia                          | Solo tras habilitación específica, justificada y auditada | Denegado                                  | Denegado                       |
| Asignar o reasignar                                            | Denegado                               | Denegado                                                  | Sí, a un profesional elegible             | Denegado                       |
| Iniciar revisión, acompañamiento o cierre                      | Denegado                               | Solo sobre el caso asignado                               | Denegado                                  | Denegado                       |
| Registrar actuación                                            | Denegado                               | Solo en acompañamiento asignado                           | Denegado                                  | Denegado                       |
| Cancelar                                                       | Solo solicitud propia abierta en Apoyo | Denegado                                                  | Denegado                                  | Denegado                       |
| Consultar historia                                             | Hitos propios permitidos               | Hitos y actuaciones permitidas de abiertos asignados      | Solo hitos operativos de abiertos         | Denegado                       |
| Informes                                                       | Sin informes institucionales           | Recuentos de su bandeja                                   | Agregados con finalidad aprobada          | Denegado                       |
| Ver resultados individuales o indicadores experimentales       | Sin acceso institucional               | Denegado                                                  | Denegado                                  | Denegado                       |
| Gestionar roles, leer auditoría completa o exportar individuos | Denegado                               | Denegado                                                  | Denegado                                  | Sin permiso en la aplicación   |

El servidor evalúa cada acción por separado. Si una persona reúne ambos roles, elige el contexto y se vuelve a comprobar la capacidad correspondiente. La selección visual no concede permisos. Excluir siempre el expediente propio de las acciones institucionales. Propongo impedir también que un coordinador con ambos roles se asigne un caso a sí mismo. Esta segunda regla requiere reforzar la función actual y aprobación expresa como parte de la propuesta.

El modelo actual carece de columna de sede y de ámbito territorial en `staff_roles`. El diseño presupone que el proyecto está dedicado a Aguachica. Si se comparte con otra sede, suspender el acceso transversal hasta disponer de un ámbito institucional verificable. Un filtro de pantalla no ofrece aislamiento.

## 3. Qué podrá hacer cada persona

### Coordinación

- Consultar volumen de solicitudes y distribución por estado dentro del ámbito autorizado. Los filtros se aplican antes de paginar o contar. La bandeja empieza por la recepción más antigua con desempate estable por identificador. No hay priorización automática por necesidades o resultados.
- Filtrar por estado abierto, asignación, tipo y fecha. Revisar referencia de caso, nombre autorizado del tipo, fecha, estado, responsable operativo y última modificación. Mostrar solo la información necesaria para distribuir el trabajo.
- Elegir un profesional habilitado, revisar el cambio y confirmar. La asignación no inicia revisión. Si faltan profesionales identificables, mostrar «Sin profesionales habilitados» y no permitir escribir un UUID manualmente.
- El selector necesita etiquetas institucionales inequívocas. Se propone una correspondencia administrada fuera del panel entre cuentas autorizadas y etiquetas de trabajo, validada en servidor contra `staff_roles`. Sin una fuente aprobada, no habilitar el selector. Evitar listar `auth.users` o inferir habilitación profesional de los metadatos del usuario.

### Profesional de Bienestar

La sección «Estudiantes» es una vista de los casos asignados, sin directorio global. Buscar por referencia exacta del caso y filtrar por los campos autorizados dentro de ese conjunto. Un estudiante puede tener varios casos. Entrar en uno nunca abre los demás. Evitar inferir que su ausencia del listado indica que no está vinculado.

La ficha mínima indica referencia, vínculo con `students` y solicitud activa. Programa y periodo de ingreso se resuelven con `program_id` y `entry_period_id` solo cuando la finalidad lo permita. Sin base autorizada, omitir los campos desde SQL. No hay búsqueda por documento, nombre o correo. La participación individual se limita al [resumen autorizado para el caso](#resumen-voluntario-de-participación). Contacto y resultados tienen controles separados.

| Estado inicial             | Acción confirmada           | Responsable                                 | Estado posterior                                 |
| -------------------------- | --------------------------- | ------------------------------------------- | ------------------------------------------------ |
| Sin caso                   | `create` desde Apoyo        | Titular, con autorización de acompañamiento | Pendiente                                        |
| Cualquier abierto          | `assign` o reasignación     | Coordinación                                | Se conserva el estado                            |
| Cualquier abierto asignado | `release` al retirar el rol | Sistema                                     | Se conserva el estado y se requiere reasignación |
| Pendiente                  | `review`                    | Profesional asignado                        | En revisión                                      |
| En revisión                | `start`                     | Profesional asignado                        | En acompañamiento                                |
| En acompañamiento          | `follow_up` propuesto       | Profesional asignado                        | En acompañamiento                                |
| En acompañamiento          | `finish`                    | Profesional asignado                        | Finalizada                                       |
| Cualquier abierto          | `cancel` desde Apoyo        | Titular                                     | Cancelada                                        |

Finalizada y cancelada son terminales. Tras el cierre, devolver un acuse mínimo y salir de la ficha. La bandeja institucional no reabre casos cerrados. En un cambio de asignación, el profesional anterior pierde el acceso inmediatamente en servidor. Si el consentimiento original se retira o pierde vigencia, excluir el caso de la cola y bloquear ficha, contacto y cambios. Conservar los registros sujetos a la política de retención. Una aceptación posterior no reactiva expedientes anteriores. Retirar `screening` no cancela `support`.

**Actuación propuesta.** Registrar un hecho ya realizado durante el acompañamiento con tipo controlado, profesional derivado de sesión, fecha de registro del servidor y estado del caso. Candidatos para revisión de Bienestar son «Orientación brindada», «Información entregada» y «Seguimiento realizado». Son etiquetas de registro tentativas. No se publican como servicios. Si no se aprueba un vocabulario, el alta de actuaciones sigue deshabilitada. La primera versión prevé el registro en el momento de actuar. Se excluyen las fechas retroactivas, narrativas clínicas, diagnósticos, soportes y adjuntos. El cierre requiere su propia confirmación.

## 4. Resumen, reportes y resultados

Separar el recuento operativo de una bandeja que el actor ya puede consultar del uso estadístico de datos con otra finalidad. Los desgloses permanecen cerrados hasta que la Universidad apruebe población, finalidad, dimensiones y protección frente a identificación.

| Medida propuesta                       | Unidad, fuente y regla                                                                                                                                                                                                                                                                                                                              |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Estudiantes vinculados                 | Personas distintas en `students` dentro del ámbito autorizado. Se muestra el vínculo actual. El esquema no registra la fecha de vinculación ni permite reconstruir la matrícula histórica.                                                                                                                                                          |
| Participación en el tamizaje           | Estudiantes distintos con al menos un recorrido iniciado en el intervalo autorizado. No contar cuentas de Auth ni sumar participaciones por estación.                                                                                                                                                                                               |
| Recorridos iniciados y finalizados     | Contar `screenings.id` por `started_at`. Del mismo conjunto, identificar los que tienen `state = completed` al corte. Separar `open` y `stopped`. Rotular «Finalizados de los iniciados en el periodo».                                                                                                                                             |
| Participación por estación             | Contar recorridos distintos por `station_id` con apertura en `station_runs`. Mostrar «Estación iniciada» y, por separado, cierre con `completed_at`. Una apertura o un cierre no acredita respuestas. Si se autoriza participación efectiva, exigir evidencia agregada válida según 9.10 y separar omisión, parcialidad e información insuficiente. |
| Solicitudes recibidas y por tipo       | Una por `referrals.id` según `opened_at`. Agrupar por `support_type_id` conservando el tipo histórico incluso si se deshabilita después.                                                                                                                                                                                                            |
| Situación de las solicitudes recibidas | Usar el último `to_state` por `revision` al corte. Separar pendientes, en revisión, en acompañamiento, finalizadas y canceladas. «En seguimiento» corresponde únicamente a `in_support`. «Sin asignar» es un filtro independiente.                                                                                                                  |
| Seguimiento institucional              | Distinguir número de actuaciones registradas en el periodo por `occurred_at` y solicitudes distintas con alguna actuación. Asignar, abrir una ficha o leer un registro no cuenta como actuación.                                                                                                                                                    |

**Filtros.** Programa actual y periodo académico de ingreso del perfil, sin inferir programa histórico ni semestre cursado. Fechas de inicio inclusivas y fin exclusivo en `America/Bogota`, convertidas a instantes UTC. Mostrar el intervalo y la fecha de corte. No mezclar el periodo de ingreso con la fecha de actividad. Si la fuente no permite aplicar un filtro, indicarlo en la medida afectada. No sumar registros de una unión que multiplique un recorrido por sus actividades.

**Publicación segura.** Cada celda de `InstitutionalSummary` devuelve un estado. `available` requiere un recuento entero autorizado, incluido cero. `unavailable` muestra «No disponible». `suppressed` muestra «Dato protegido». En los dos últimos se omite el valor. Un fallo de consulta muestra «No se pudo actualizar» y permite reintentar. Nunca se sustituye por cero.

- La población estadística y los filtros se autorizan antes de consultar. Para participación, verificar la finalidad de tamizaje y la base institucional del reporte. Para apoyo, verificar el consentimiento original correspondiente. Mantener fuentes separadas. No cruzar resultados con solicitudes para perfilar estudiantes.
- Proponer cortes predefinidos y revisar la supresión de celdas pequeñas contando **personas distintas**, incluso si una misma persona genera varios casos. Evaluar totales, subtotales, series sucesivas y filtros combinados que permitan reconstruir la cifra omitida. Aplicar supresión complementaria o retirar desgloses completos si hace falta. La [descripción de supresión complementaria del U.S. Census Bureau](https://www.census.gov/topics/business-economy/disclosure/about.html) orienta el mecanismo. La Universidad debe decidir su política y verificarla sobre sus poblaciones. No se fija un umbral.
- Sin política aprobada, no entregar desgloses estadísticos ni habilitar filtros que permitan deducirlos. El bloqueo se aplica también a la respuesta de red, las etiquetas accesibles, las tablas y los gráficos. Sin exportación individual ni navegación desde una celda a una lista nominal.
- Usar barras horizontales con valores escritos, unidad, leyenda y tabla equivalente basada en el mismo conjunto de celdas. Las cifras describen gestión y participación. No representan prevalencia de discapacidad ni riesgo.

**Resultados reservados.** Prever un contrato separado para una futura consulta de suficiencia, indicadores autorizados, observaciones por estación y, solo tras validación, posibles barreras, niveles orientativos y recomendaciones. Hoy no hay ruta habilitada, consulta al motor ni carga anticipada. En una fase autorizada exigir simultáneamente versión metodológica publicada, finalidad expresa para compartir, autorización correspondiente al origen de los datos, autorización de acompañamiento vigente, mismo titular, caso abierto, rol y asignación actual. `support` por sí solo no permite leer resultados. Un fallo de cualquiera de estas comprobaciones impide la entrega.

## 5. Navegación y propuesta visual

Dentro de la PWA actual, entrar desde **Mi cuenta → Bienestar Universitario**. Sin sesión, ofrecer ingreso y volver solo a un destino interno permitido. Con sesión sin rol, denegar la ruta y ofrecer volver a Mi cuenta. No redirigir a un recorrido. Al cambiar de rol, vaciar selecciones y volver a la entrada correspondiente.

| Ruta propuesta               | Destino y navegación                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `/institucional`             | Coordinación entra al resumen. El profesional entra en sus solicitudes. Si reúne ambos roles, selecciona contexto.   |
| `/institucional/solicitudes` | Bandeja, filtros, paginación y acceso autorizado al detalle. Coordinación puede elegir responsable y confirmar.      |
| `/institucional/estudiantes` | Vista restringida a las referencias de casos asignados al profesional. La ficha se abre desde un caso.               |
| `/institucional/seguimiento` | Caso seleccionado, historial permitido, actuación y cierre. Al perder la selección, volver a la bandeja y revalidar. |
| `/institucional/reportes`    | Agregados permitidos para coordinación y explicación de los no disponibles.                                          |
| Mi cuenta                    | Rol efectivo, accesibilidad, salida del espacio institucional y cierre de sesión.                                    |

Los componentes `users` y `audit` se limitan inicialmente al selector autorizado y al registro protegido. No habrá menú para otorgar roles, explorar usuarios ni leer la bitácora completa. El historial del caso y la auditoría administrativa tienen públicos distintos.

### A. Resumen de coordinación

Los ceros de esta maqueta proceden del recuento técnico de solicitudes del 14 de diciembre. La tarjeta académica ilustra la restricción de publicación. No hay estadísticas simuladas.

![Resumen de coordinación con solicitudes en cero, cinco estados, acceso a la tabla y estadísticas de participación no disponibles.](institutional-01.png)

### B. Bandeja y asignación

Plantilla de referencia para un caso futuro. No contiene un expediente, un profesional ni una opción de apoyo reales. El diálogo final debe mostrar el destino y permitir volver sin guardar.

![Tabla de solicitudes abiertas, filtros por estado y tipo, paginación y selector de profesional sin opciones precargadas.](institutional-02.png)

### C. Ficha y seguimiento

Escenario esquemático de una solicitud en acompañamiento. La ficha mínima y los hitos se separan del formulario de actuación. La acción de cierre se mantiene fuera del formulario.

![Ficha vinculada, historial de hitos, tipo de actuación, hora del servidor, responsable por sesión y cierre independiente.](institutional-03.png)

### D. Móvil

Tres vistas independientes. La navegación se abre con el botón de menú. En un ancho reducido, cada fila muestra las etiquetas junto a sus valores. La confirmación de cierre incluye una salida sin cambios.

![Mis solicitudes en móvil, confirmación de finalización y reporte de participación restringido.](institutional-04.png)

### Lenguaje visual y accesibilidad

Usar las variables del tema actual. Verde principal `#087B43`, oscuro `#04532F`, suave `#E2F3DC`, tinta `#172E27`, texto secundario `#52645B` y borde `#D9E3D5`. Nunito para títulos y Nunito Sans para contenido. Cabecera y menú propios, tarjetas sobrias y un botón principal por tarea. Conservar el SVG de Tuki sin cambios. Reservar su uso para ayuda opcional, fuera de fichas, decisiones, tablas y gráficos. Sin puntos, medallas ni comparaciones entre estudiantes.

El objetivo es [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Usar salto a contenido, encabezado principal único, `nav` identificado, enlace activo con `aria-current`, foco visible sin quedar oculto, teclado completo y retorno de foco tras Escape o confirmación. Tablas con título, encabezados asociados, orden anunciado y paginación etiquetada. Los gráficos necesitan resumen textual y tabla equivalente. Acompañar el color con texto e iconos. Revisar controles, áreas seguras, ampliación al 200 % y redistribución a 320 píxeles CSS. La prueba automática se complementará con lectores de pantalla.

Mostrar «Consultando…» en región de estado, «No hay solicitudes para estos filtros» solo tras consulta correcta y alertas de error con reintento. Si cambia la revisión, pedir recarga antes de confirmar. Si se pierde el permiso, retirar la ficha y anunciar «Esta solicitud ya no está disponible». Al perder conexión, ocultar datos y suspender operaciones. No guardar cambios para envío posterior.

## 6. Arquitectura y contratos propuestos

### Misma PWA y misma API

- **PWA.** En `apps/pwa/src/features/institutional/` organizar `dashboard`, `students`, `referrals`, `follow-up` y `reports`. Mantener `users` como selector, y la auditoría fuera del navegador. Cargar el módulo bajo demanda desde [AppRoutes](../../apps/pwa/src/routes/AppRoutes.tsx). Reutilizar `RequireAccount`, `useAuth`, `useOnlineStatus`, preferencias, `SkipLink`, `Button`, `Dialog`, `Icon`, `StatusMessage` y el cliente HTTP. `PageLayout` monta hoy `MainNavigation` estudiantil. Extraer la parte común de la cabecera y pasar navegación institucional sin alterar las rutas estudiantiles.
- **API.** En `apps/api/src/modules/institutional/` separar rutas, controladores, servicios, repositorios, esquemas Zod y tipos. Compartir contratos en `packages/shared`. Reutilizar el cliente Supabase del solicitante y [el módulo de apoyo](../../apps/api/src/modules/support/support.repository.ts). Extraer la ejecución común de comandos para que la respuesta profesional no invoque la relectura del titular. Reservar la lógica de transición e idempotencia a la base.
- **Precaución de identidad.** `requireConsent(client, 'support')` busca el consentimiento del usuario que llama. Usarlo con el token de un asesor comprobaría a la persona equivocada. En el panel se resuelve `referrals.consent_id → consents.student_id → students.id` y se comprueba la versión original con `active_consent` y, en escrituras, `lock_consent`. No se acepta el titular, finalidad, rol ni responsable actuante desde el cliente.

### Contratos HTTP bajo `/api/v1/institutional`

Los nombres son propuestas. Las consultas sensibles usarían POST para evitar filtros personales en URL y permitir a la RPC registrar la lectura en la misma transacción. No cambian el estado del caso.

| Método y recurso                                                             | Actor y DTO mínimo                                                                                                                                                           |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /access`                                                                | Capacidades efectivas para el contexto. Derivar de `accountAccess`. Sin listado de cuentas.                                                                                  |
| `POST /summary` y `POST /reports`                                            | Coordinación. Filtros permitidos, medida, corte, unidad, estado de publicación y valor solo cuando corresponda.                                                              |
| `POST /referrals/search`                                                     | Ambos, según alcance. `CaseRow` con referencia opaca, tipo, fecha, estado, revisión y asignación permitida. Cursor limitado y orden estable.                                 |
| `POST /referrals/detail`                                                     | Proyección distinta según rol. Coordinación recibe asignación e hitos administrativos. El profesional obtiene hitos autorizados del caso propio.                             |
| `POST /students/search` y `POST /students/context`                           | Profesional asignado. Búsqueda dentro de su conjunto y `CaseStudent` con referencia, vínculo y campos académicos expresamente habilitados. Sin correo ni identificador Auth. |
| `POST /referrals/advisors`                                                   | Coordinación. Devuelve referencias de destino y etiquetas de trabajo autorizadas para un caso.                                                                               |
| `POST /referrals/assign`                                                     | Coordinación. Referencia, revisión esperada y destino elegible. Resolver el identificador del destinatario en servidor.                                                      |
| `POST /referrals/review`, `POST /referrals/start` y `POST /referrals/finish` | Profesional asignado. Referencia y revisión esperada. Cada ruta fija una acción de `SupportCommand`. Tras el cierre, solo acuse.                                             |
| `POST /referrals/follow-up`                                                  | Profesional asignado. Referencia, revisión esperada y código de actuación aprobado. Sin texto libre ni fecha manual.                                                         |

Zod estricto para cuerpos, enumeraciones, referencias, fechas, cursores y claves UUID. Rechazar campos adicionales y filtros sin autorización. Mantener `requestId` y errores uniformes. Usar 400 para entrada inválida, 401 para sesión vencida, 403 para capacidad inexistente, 404 indistinguible para caso ajeno o ausente, 409 para revisión o clave incompatible y 503 cuando no sea posible verificar la operación. Sin endpoint genérico de modificación, descarga individual, otorgamiento de roles ni consulta de resultados restringidos.

## 7. Migraciones propuestas para revisión

**SQL aplicado.** [M1 · Auditoría](../../supabase/migrations/20261214000200_institutional_audit_v1.sql) y [M2 · Casos, asignación y seguimiento](../../supabase/migrations/20261214000300_institutional_cases_v1.sql). Se conservan las trece migraciones anteriores.

### M1 · `institutional_audit_v1` · Lecturas y auditoría

**Única tabla nueva propuesta, `uscan.institutional_audit`.** El historial de casos no cubre una lectura de ficha, una búsqueda o un reporte sin expediente. Añadirlos a `referral_events` alteraría la revisión de un caso solo por consultarlo.

| Atributo propuesto      | Tipo y restricción                                                                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                    | `uuid` PK, generado en servidor.                                                                                                                                             |
| `occurred_at`           | `timestamptz NOT NULL`, reloj del servidor.                                                                                                                                  |
| `actor_id`              | `uuid NOT NULL` FK a `auth.users(id)`, derivado de la sesión verificada. Sin borrado en cascada. Evaluar retención y desvinculación antes de activar.                        |
| `actor_role`            | `text NOT NULL`, restringido a `advisor` o `coordinator` y comprobado en el momento de la acción.                                                                            |
| `operation` y `purpose` | `text NOT NULL`, lista cerrada de combinaciones válidas. Distinguir bandeja, búsqueda, ficha, asignación, actuación, transición y reporte. Fijar la finalidad por operación. |
| `referral_id`           | `uuid` FK opcional a `uscan.referrals(id)`. Obligatoria para ficha, detalle y escritura de caso. Nula en consultas colectivas.                                               |
| `event_revision`        | `integer` positivo solo para modificación. FK compuesta con `referral_id` a `uscan.referral_events(referral_id,revision)`. Evita copiar el contenido del evento.             |
| `request_id`            | `uuid NOT NULL` para correlación técnica. Generar por operación en servidor. No usar como prueba de identidad ni llenar con tokens.                                          |

- Índices por `(actor_id, occurred_at DESC)` y `(referral_id, occurred_at DESC)` parcial para casos. Unicidad parcial de `(referral_id, event_revision)` para auditar una transición una vez. Conservar la PK de UUID. No indexar búsquedas personales ni almacenar sus términos.
- RLS habilitada y forzada, sin concesiones de tabla a `PUBLIC`, `anon`, `authenticated` ni `service_role`. Para el rol interno existente `uscan_workflow`, solo inserción por columnas desde funciones controladas, con política `WITH CHECK` que valide actor, rol, operación y recurso. Sin política de lectura ordinaria, actualización o borrado. Impedir mutaciones de registros de auditoría por los flujos de aplicación. La consulta de la bitácora requerirá una autorización independiente.
- Auditar la lectura permitida antes de devolver datos. Si la auditoría falla, abortar la consulta. Registrar modificaciones administrativas con el evento confirmado y en la misma transacción, también si se llama la RPC directamente. Una repetición idéntica no duplica el registro de modificación. Los rechazos se registran aparte con operación, código y correlación sin contenido, porque la reversión de una transacción descarta sus escrituras.
- Para accesos colectivos, registrar el tipo de consulta y su finalidad sin listas de estudiantes. Los cambios de rol externos no quedan auditados por este panel. No afirmar cobertura de operaciones administrativas realizadas fuera de U-Scan.

### M2 · `institutional_cases_v1` · Proyecciones y actuaciones

**Conservar** `referrals.advisor_id`, `closed_at`, la FK de consentimiento, el historial y la PK `(referral_id,revision)`. Reutilizar el índice parcial por asesor y apertura para abiertos y los índices de consentimiento y tipo. No añadir otra tabla de asignaciones, estados, estudiantes o seguimiento.

1. Ampliar `referral_events` con `action = 'follow_up'` y `action_code text` nullable. Exigir código aprobado y no vacío exclusivamente en actuaciones. Para los demás eventos exigir nulo. Delimitar una lista versionada, sin aceptar cadenas arbitrarias. Si no se aprueba la lista, no habilitar esta acción. Conservar eventos previos sin rellenar datos.
2. Ajustar los `CHECK` que hoy excluyen acciones nuevas y transiciones sin cambio. Exigir `actor_role = 'advisor'`, asesor asignado, `from_state = to_state = 'in_support'`, caso abierto, revisión consecutiva, hora y responsable de servidor. Conservar `assigned_advisor_id` solo para asignar. Mantener la unicidad de `(actor_id, operation_id)`. No exponer `action_code` en la proyección del titular. La última fecha pública sigue correspondiendo al último cambio de estado.
3. Reutilizar el flujo de `uscan_support_action_v1` para los comandos existentes. Extraer a una función privada la validación y escritura compartida, preservando firma y comportamiento estudiantil. Incorporar el código de actuación a la huella de la operación nueva. Interceptar las llamadas institucionales también en SQL para garantizar auditoría, control de autoasignación y validación de destino. Revocar cualquier vía anterior que eluda esos controles. Probar compatibilidad con los clientes de 9.11.
4. Proponer `uscan_institutional_cases_v1`, `uscan_institutional_detail_v1`, `uscan_institutional_advisors_v1` y `uscan_institutional_follow_up_v1`. Las lecturas auditadas necesitan funciones con escritura técnica y transacción de lectura/escritura. Retirar la ejecución directa autenticada de `uscan_case_queue` y `uscan_case_contact` al migrar sus usos a proyecciones auditadas. Dejar el contacto deshabilitado hasta que haya finalidad y fuente aprobadas. Sin nuevas concesiones de lectura a perfiles o tablas privadas.
5. Mantener los privilegios RLS sobre eventos. Las RPC privilegiadas tendrán propietario interno sin inicio de sesión ni privilegio de omitir RLS, `search_path` fijo y autorización por función. Revocar ejecución a `PUBLIC`, `anon` y `service_role`. Permitir a `authenticated` exclusivamente la entrada prevista, comprobando `request_user_id()`, `staff_roles`, propiedad, asignación, finalidad y vigencia dentro de cada función. La política amplia de flujo existente obliga a verificar explícitamente cada fila.
6. En escritura, validar sesión y rol efectivo, bloquear el titular como en 9.11, comprobar el consentimiento original, bloquear el caso y volver a validar asignación, revisión y cierre. Serializar la clave de operación. Igual clave y contenido devuelve acuse autorizado, distinto contenido genera conflicto. Verificar otra vez vigencia y acceso antes de confirmar evento y auditoría. En carrera entre cierre, retirada, cancelación o reasignación, nunca sobrescribir una versión posterior. Conservar `release` como operación técnica al retirar un rol.

### M3 · `institutional_reports_v1` · Condicionada a política de publicación

Prever una RPC de agregación de solicitudes y otra de participación, separadas por finalidad, con filtros cerrados, control de acceso, auditoría y supresión antes de salir de PostgreSQL. Sin tablas materializadas de perfiles, copias de resultados ni permisos de consulta directa. Las definiciones se validarán con la seccional antes de autorizar el SQL. Hasta entonces basta el recuento de casos operativos del ámbito visible. Revisar planes con datos sintéticos antes de añadir índices sobre fechas o estados. No incorporar una RPC de indicadores experimentales.

**Dependencias y revisión.** Preparar M1 y M2 conjuntamente para que no exista un intervalo de consultas sin auditoría. M3 queda separada. Antes de un futuro despliegue, presentar el SQL completo y sus diferencias de permisos, comprobar una copia restaurable, ensayar con reversión y comparar políticas, funciones, restricciones e historial. No ejecutar sin autorización expresa.

## 8. Privacidad, seguridad y pruebas de aceptación

Los artículos 4 a 6, 8, 9, 12 y 17 de la [Ley 1581 de 2012, texto de Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981) orientan la revisión de finalidad informada, acceso restringido, confidencialidad, derechos del titular, seguridad y condiciones de tratamiento de datos sensibles. La Universidad debe validar el fundamento aplicable, los destinatarios, los plazos de conservación, la atención de solicitudes del titular y los permisos antes de habilitar datos reales. La aprobación técnica no sustituye esa revisión.

Usar `Cache-Control: no-store` en respuestas, incluidos errores, y `cache: 'no-store'` en el cliente. Solo admitir recursos estáticos en la caché de la PWA. No conservar expedientes, filtros privados ni referencias de personas en URL, historial persistente, telemetría, almacenamiento local o colas sin conexión. Durante expiración, cambio de cuenta o pérdida de permisos, cancelar consultas, limpiar el estado de sesión y descartar respuestas tardías. Revalidar al recuperar foco o conexión y en toda operación. Una vista abierta no debe conservar indefinidamente datos tras una revocación. Incluir actualización de permisos mientras se usa la ficha y ocultarla cuando no puedan verificarse.

**Verificación realizada antes de proponer.** El paquete compartido, el backend y la PWA de producción compilaron. Pasaron las 27 pruebas existentes de la API y las 32 de la PWA. Se inspeccionaron visualmente las cuatro láminas y se comprobó que no desbordan sus contenedores de presentación.

| Prueba futura en entorno sintético | Evidencia esperada                                                                                                                                                                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Acceso por rol y ruta directa      | Sin sesión, estudiante, profesional ajeno y coordinación sin permiso reciben la denegación correspondiente, incluso por RPC. La cuenta con doble rol no accede a su propio caso.                                                  |
| Asignación y alcance               | Un asesor habilitado recibe solo su caso. Al reasignar o retirar el rol, el anterior deja de verlo. Sin directorio habilitado no se permite asignar.                                                                              |
| Ciclo e historial                  | Transiciones válidas, actuaciones sin cambio de estado y cierre producen revisiones consecutivas. Rechazar saltos, texto libre, alteración de responsables y reapertura.                                                          |
| Autorización y concurrencia        | Retirar o cambiar versión entre lectura y confirmación impide escribir. Probar carreras con cancelación y cierre, claves repetidas y pérdida de respuesta. Retirar tamizaje conserva el apoyo.                                    |
| Reportes                           | Comparar cada agregado con registros sintéticos conocidos. Separar cero, error, ausencia y supresión. Verificar periodos, límites de fecha, omisiones, doble conteo y deducción por totales o consultas sucesivas.                |
| Auditoría y privacidad             | Verificar registro de lectura autorizada y una entrada por cambio. Simular fallo de auditoría. Denegar RPC antiguas, escritura directa, trazas, indicadores y exportación. Comprobar que no se filtran filas ni secretos en logs. |
| PWA, accesibilidad y regresión     | Teclado, lector de pantalla, tablas y gráficos equivalentes, reflujo móvil, expiración, dos pestañas, desconexión y cachés. Repetir compilación, suites de 9.1 a 9.11 y ensayos en PostgreSQL temporal.                           |

## 9. Implementación y alcance efectivo

La [ruta protegida](../../apps/pwa/src/features/institutional/InstitutionalPage.tsx) se carga bajo demanda desde **Mi cuenta → Panel de Bienestar**. El personal con doble rol puede cambiar de contexto. La navegación, los filtros y el detalle se reinician al cambiar de contexto. La aplicación comprueba el acceso con Auth y el servidor lo vuelve a verificar en cada petición. Cada RPC resuelve el actor desde la sesión y verifica su rol. La referencia de un caso propio queda excluida incluso para quien también ejerce coordinación.

La [bandeja](../../apps/pwa/src/features/institutional/referrals/Queue.tsx) se reutiliza en Solicitudes, Estudiantes y Seguimiento. Esta última vista limita las filas a `in_support`. El [detalle](../../apps/pwa/src/features/institutional/referrals/Detail.tsx) comparte historial y confirmaciones e incluye el selector de profesionales solo para coordinación. No se ofrece un directorio de personas ni una interfaz de lectura de la auditoría. La vinculación se deduce de la relación del caso con el estudiante, sin afirmar matrícula vigente.

El [resumen y los reportes](../../apps/pwa/src/features/institutional/dashboard/Dashboard.tsx) comparten la consulta operativa de solicitudes abiertas. La tabla equivalente al gráfico se despliega en Reportes. Se cuentan pendientes, en revisión y en acompañamiento. Sin asignar es un subconjunto. Un cero se muestra únicamente si la consulta lo confirma. Quedan fuera de esta entrega la RPC de reportes M3, los acumulados históricos, la población de estudiantes, las estadísticas académicas, las exportaciones, el contacto y los resultados individuales. No hay acceso al motor de indicadores ni política de supresión numérica inventada.

### Contrato implementado

Los [contratos](../../packages/shared/src/institutional.ts) y las [rutas](../../apps/api/src/modules/institutional/institutional.routes.ts) se aplican bajo `/api/v1/institutional`. Las lecturas auditadas se realizan con POST. Cada cuerpo incluye el contexto `role` solicitado. Los [esquemas Zod](../../apps/api/src/modules/institutional/institutional.schema.ts) excluyen campos adicionales. La aplicación no envía identificadores de titulares ni de profesionales.

| Método y ruta relativa                                                                                                             | Alcance efectivo                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /access`                                                                                                                      | Capacidades `advisor` y `coordinator` de la cuenta. La PWA aprovecha la verificación común de Auth.                                                                                                                                                                       |
| `POST /summary`                                                                                                                    | Coordinación. Totales de abiertos visibles en ese momento, sin filtros históricos. No existe una ruta separada `/reports`.                                                                                                                                                |
| `POST /referrals/search`, `POST /students/search`                                                                                  | La segunda es exclusiva del profesional. Campos opcionales `id` exacto, `state`, `type`, `from`, `until`, `offset` y `unassigned` para coordinación. Diez filas por página, apertura ascendente y desempate por referencia. Fechas locales de Colombia con fin exclusivo. |
| `POST /referrals/detail`, `POST /students/context`, `POST /referrals/advisors`                                                     | Requieren `id`. Contexto estudiantil reservado al profesional asignado. Destinos reservados a coordinación. La selección excluye al titular, a quien asigna y al responsable actual.                                                                                      |
| `POST /referrals/assign`, `POST /referrals/review`, `POST /referrals/start`, `POST /referrals/follow-up`, `POST /referrals/finish` | Requieren `id`, `revision` e `Idempotency-Key` UUID. Asignar requiere `label`, registrar actuación requiere `code`. El acuse solo indica la referencia y si se repitió la operación.                                                                                      |

El [cliente](../../apps/pwa/src/features/institutional/client.ts) usa `no-store`, cancela solicitudes obsoletas y revalida al recuperar el foco y cada 30 segundos mientras la vista está visible. Una revocación externa puede tardar hasta el siguiente refresco y el tiempo de respuesta en ocultar la información ya mostrada. El servidor verifica el acceso al ejecutar cada operación. Se ocultan los datos al perder la conexión o la visibilidad de la página. No se encolan operaciones. Si se pierde una respuesta, hay que consultar de nuevo el estado antes de decidir si se debe repetir la acción.

### Decisiones de base de datos

- M1 añade la bitácora privada y revoca las lecturas antiguas de cola y contacto. Un disparador de inserción en `referral_events` cubre también las modificaciones de personal por la RPC de 9.11. En lecturas, PostgreSQL genera `request_id`. En escrituras corresponde al UUID de operación del cliente y se vincula a actor, caso y revisión. Es independiente del identificador HTTP.
- M2 concentra los contratos previstos en dos entradas, `public.uscan_institutional_read_v1` y `public.uscan_institutional_action_v1`. La primera valida combinaciones de vista y rol antes de proyectar datos y audita la lectura en la misma transacción. La segunda reutiliza `uscan_support_action_v1` para las transiciones existentes y añade el registro de actuación con revisión consecutiva. Cada función tiene propietario interno `uscan_workflow`, ruta de búsqueda fija y ejecución solo para el rol cliente `authenticated` entre los roles de la API.
- Se propone `staff_roles.work_label` como etiqueta opcional de trabajo de hasta 80 caracteres para profesionales, única sin distinción de mayúsculas. Se modifica el disparador de inmutabilidad para seguir protegiendo `user_id` y `role`. No se concede escritura al cliente. La provisión de etiquetas se mantiene fuera del panel y requiere una fuente institucional aprobada. Sin etiqueta no se puede asignar desde ninguna de las dos RPC.
- `referral_events.action_code` solo admite los tres códigos versionados descritos en la sección 3 y únicamente para `follow_up`. La función interna `uscan.institutional_codes_v1()` devuelve una lista vacía. Solo se habilitaron dos códigos durante el ensayo en la base efímera. La bitácora conserva actor y hora del servidor y el historial visible muestra el rol. Sin vocabulario aprobado, el formulario de actuación permanece deshabilitado.

### Activación institucional

La activación requiere personal designado, etiquetas de trabajo, opciones de apoyo publicadas y autorización de acompañamiento vigente. Antes de usar datos reales, confirmar con la institución el ámbito de sede, la retención de auditoría y las categorías de actuación.

## 10. Verificación local

El [ensayo PostgreSQL](../../apps/api/tests/institutional-integration.mjs) usa una instancia temporal de PostgreSQL 17 con datos sintéticos. El [adaptador HTTP](../../apps/api/tests/support-http.mjs) simula Auth y el transporte PostgREST, manteniendo Express, el SDK y la ejecución de las funciones sobre PostgreSQL con RLS. Las [pruebas de navegador](../../apps/pwa/tests/institutional.spec.ts) usan respuestas sintéticas controladas. Estos ensayos no verifican un despliegue remoto.

Para repetirlos desde la raíz se necesita la ruta local de los binarios de PostgreSQL 17 en `PG_BIN` y un navegador configurado para Playwright.

```powershell
npm.cmd run build -w @u-scan/shared
npm.cmd test -w @u-scan/api
node apps/api/tests/consent-concurrency.mjs $env:PG_BIN --activity-runs --auditory --cognitive --technological --indicator-proposal --support --institutional
npm.cmd test -w @u-scan/pwa
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm.cmd run test:e2e -w @u-scan/pwa
npm.cmd run test:pwa -w @u-scan/pwa
```

Tras M1 y M2 en la instancia temporal se verificaron 21 tablas con RLS, 34 claves foráneas, 59 índices y 40 políticas. Se generaron tipos para 36 funciones públicas. El ensayo comprobó separación por rol, denegación de autoasignación, cierre, retirada de consentimiento, retirada de rol, cambio de responsable, rechazo de escritura directa, fallo de auditoría y restricciones de indicadores. Tres reintentos concurrentes de una actuación generaron un único cambio. Dos asignaciones distintas sobre la misma revisión produjeron una confirmación y un conflicto.

Un segundo escenario con 11 solicitudes abiertas dio 10 filas en la primera página y una en la segunda, sin referencias repetidas. Coordinación obtuvo 11 pendientes y 10 sin asignar. El profesional vio su único caso asignado. El titular con rol de coordinación no vio sus propias solicitudes en el panel. Tras la retirada de la autorización, la bandeja quedó vacía.

Las capturas de [resumen en escritorio](institutional-test-dashboard.png) y [bandeja en móvil](institutional-test-queue.png) proceden de las pruebas de la interfaz con una solicitud sintética. Las cifras solo corresponden a ese escenario.

| Comprobación del 14 de diciembre de 2026 | Resultado                                                                                                                                                                                                                                                                                       |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript y compilación de producción   | Compartido, API y PWA correctos. Carga diferida del panel con 19,54 kB de JavaScript, 6,39 kB comprimidos con gzip.                                                                                                                                                                             |
| Suites de API y PWA                      | 27 de 27 y 32 de 32 respectivamente.                                                                                                                                                                                                                                                            |
| Regresión en Edge con Playwright         | 53 de 53, incluidas siete pruebas del panel. Se verificaron denegación de acceso estudiantil, doble rol, filtros, asignación, actuación, cierre y pérdida de permisos o conexión.                                                                                                               |
| PWA de producción                        | 4 de 4. La inspección de Cache Storage incluyó una petición a la bandeja institucional y solo encontró recursos estáticos.                                                                                                                                                                      |
| Accesibilidad                            | Capturas de coordinación a 320, 768 y 1280 px, ficha profesional a 375 px y resumen con texto al 200 %. Se comprobó el ancho de la página, el manejo de Enter y Escape y el retorno de foco. Sin infracciones detectadas por axe en las vistas examinadas para las etiquetas WCAG configuradas. |

Quedan pendientes las pruebas manuales con lectores de pantalla y dispositivos físicos, la validación con personal de la seccional y un flujo con una cuenta institucional autorizada en el proyecto remoto. Las comprobaciones automáticas no acreditan conformidad integral con WCAG 2.2 AA.

## 11. Despliegue verificado en Supabase

El 14 de diciembre de 2026 se cotejaron los nombres y el SQL de las 13 migraciones anteriores con el historial remoto. Se verificaron las huellas del esquema y los catálogos. La copia lógica de U-Scan quedó en `.backups/uscan-pre-20261214000200.sql`, fuera de Git, con SHA-256 `2257d6b8b460f47fb5e0f7b21621b8051b7d90f051aa2ae6b7bc653898e0130d`. Incluye esquema de aplicación, historial, cuatro estaciones, dieciséis actividades y dieciséis indicadores con sus identificadores originales. Las otras diecisiete tablas estaban vacías. Auth y Storage gestionados por Supabase quedan fuera de esta copia.

La restauración en PostgreSQL 17 temporal reprodujo el inventario y los catálogos. El ensayo remoto de M1 y M2 coincidió con el local y la reversión devolvió el esquema a las 13 versiones de partida. Se confirmaron exclusivamente `20261214000200_institutional_audit_v1.sql` y `20261214000300_institutional_cases_v1.sql` junto con sus dos entradas de historial en una misma transacción.

| Comprobación                                       | Antes | Después |
| -------------------------------------------------- | ----: | ------: |
| Migraciones                                        |    13 |      15 |
| Tablas con RLS                                     |    20 |      21 |
| Claves foráneas                                    |    31 |      34 |
| Índices válidos                                    |    54 |      59 |
| Restricciones validadas                            |   110 |     121 |
| Políticas RLS                                      |    39 |      40 |
| Disparadores de aplicación                         |    28 |      31 |
| Funciones del esquema privado y públicas de U-Scan |    71 |      76 |

Una conexión nueva confirmó las huellas, los permisos y el historial. PostgreSQL rechazó con `42501` cinco operaciones con identidad transitoria sin rol institucional sobre la fuente de indicadores, la lectura y el comando del panel, la bitácora y la cola anterior. Por separado, las dos RPC nuevas devolvieron HTTP 401 y código `42501` al SDK del backend sin sesión. La Data API mantuvo oculto el esquema privado. No se insertaron identidades, solicitudes ni actuaciones de prueba en el proyecto remoto.

En el momento de la verificación no había roles institucionales asignados, estudiantes vinculados, opciones de apoyo ni versiones de consentimiento publicadas. El catálogo de actuaciones siguió desactivado. Este despliegue corresponde a la base de datos. La publicación de la API y la PWA en un servicio de alojamiento queda fuera de esta operación.

## Resumen voluntario de participación

En **Mi participación → Compartir con Bienestar** el estudiante consulta sus solicitudes abiertas con profesional asignado, revisa la fecha de cierre y los recuentos por estación, y confirma cada permiso por separado. Puede retirarlo desde la misma sección. Solicitar apoyo sigue siendo independiente del recorrido.

En el detalle de la solicitud, **Consultar resúmenes** muestra al profesional asignado únicamente el cierre y el número de ejercicios con respuesta registrada por estación. Un cero indica que no hay respuestas registradas. Una estación sin detalle se muestra como «Sin información». La consulta se audita como lectura de la ficha del estudiante. La vista vuelve a comprobar el permiso cada 30 segundos mientras muestra datos y se limpia al ocultarse o perder conexión. Una retirada impide nuevas lecturas, sin poder deshacer una consulta ya realizada.

El endpoint `POST /api/v1/results/sharing` valida el token, el rol y los campos con Zod. La [migración](../../supabase/migrations/20261215000100_participation_sharing.sql) define `public.uscan_sharing_v1` con cuatro operaciones.

- `options` recibe `sessionId` y devuelve la vista previa y las solicitudes disponibles del titular.
- `share` y `withdraw` requieren además `caseId`, `assignment` y `generation`. La revisión identifica la asignación concreta. La generación evita reactivar un permiso retirado mediante reintentos antiguos.
- `read` recibe solo `caseId`. Verifica rol, asignación y vigencia de las dos autorizaciones originales. Una reasignación, incluso de vuelta al mismo profesional, requiere otro permiso.

La tabla privada `uscan.participation_shares` conserva permisos y fechas, sin copias del resumen. La RPC calcula los recuentos al consultar. No entrega respuestas individuales, indicadores experimentales, identificadores de recorridos al profesional ni datos académicos. La PWA utiliza memoria temporal. No se envían correos.

### Verificación local

Tras compilar la API, ejecutar en una instancia temporal con los binarios de PostgreSQL 17.

```powershell
node apps/api/tests/consent-concurrency.mjs $env:PG_BIN --activity-runs --auditory --cognitive --technological --sharing --support --institutional
npm.cmd run test:e2e --workspace=@u-scan/pwa -- results.spec.ts institutional.spec.ts support.spec.ts
```

El ensayo usa datos sintéticos, autenticación y transporte de PostgREST simulados, Express y PostgreSQL local con RLS. Comprueba la vista previa, la entrega, el aislamiento entre usuarios, la retirada, reintentos, concesiones simultáneas, reasignación y cierre. Para la regresión conjunta, sustituir `--sharing` por `--indicator-proposal`. La prueba comprueba las huellas actuales de `CampusExercise.tsx` y del módulo de interrupciones. También reconstruye en memoria la revisión previa a `f55dfd4` para verificar su coincidencia exacta con el manifiesto congelado. La comparación de respuestas continúa deshabilitada.

## Alta inicial en producción

El operador autorizado utiliza [el script privado](../../apps/api/scripts/institutional-setup.mjs) con la conexión de administración del backend. El comando sin argumentos devuelve conteos sin identificar personas.

```powershell
npm.cmd run institutional:setup --workspace=@u-scan/api
```

El archivo local `apps/api/.env.institutional.json` se excluye de Git. La [plantilla del alta](../../apps/api/scripts/institutional-setup.example.json) incluye dos servicios sugeridos y dos borradores pendientes de revisión. Conservar en el archivo local solo la oferta y los textos autorizados. El marcador de pendiente impide activar los borradores. La referencia de aprobación permite localizar la evidencia externa. El script no puede comprobar su autenticidad.

Verificar la titularidad de las cuentas por un canal institucional. Registrar los UUID de Auth del estudiante, de quien coordina y de quien atiende, junto con la etiqueta profesional aprobada. El alta comprueba la coincidencia del programa y el periodo declarados con los datos verificados. Se requieren tres personas distintas para que coordinación pueda asignar el caso sin autoasignación ni acceso al propio expediente.

Con la aprobación documentada, simular el alta y comprobar los conteos antes de confirmarla.

```powershell
npm.cmd run institutional:setup --workspace=@u-scan/api -- dry-run
npm.cmd run institutional:setup --workspace=@u-scan/api -- apply
```

El alta inicial crea los vínculos, documentos de versión 1 y servicios en una transacción. Una incompatibilidad revierte la operación completa. Repetir la misma configuración conserva los registros. Cada estudiante decide sobre los dos documentos y sobre cada permiso de consulta dentro de la PWA. No se generan decisiones ni solicitudes automáticas.
