# U-Scan · 9.10 · Resultados y orientación

**Subfase implementada · 13 de diciembre de 2026.** [Mi participación](../../apps/pwa/src/features/results/ResultsPage.tsx) permite revisar una sesión finalizada y sus actividades. [Opciones de apoyo](../../apps/pwa/src/features/results/SupportOrientation.tsx) está disponible desde Bienvenida sin iniciar sesión. Las láminas documentan la propuesta aprobada. Los estados previstos para futuras publicaciones se identifican por separado.

**Decisión de publicación.** Abrir «Mi participación» con el registro propio que pueda comprobarse. Mantener «Opciones de apoyo» accesible desde Bienvenida. Reservar «Mis resultados» para cuando exista una observación publicada para el estudiante. El motor actual produce exclusivamente cálculos experimentales privados. Ninguna de sus 16 definiciones habilita hoy la publicación de un resultado individual.

## 1. Recorrido y diseño aprobado

Las láminas son escenarios de diseño sin datos de estudiantes. Representan el caso de detalle histórico no disponible antes de la nueva RPC. En recorridos compatibles la interfaz muestra la cobertura confirmada. Las cuatro estaciones cerradas ilustran la condición de finalización exigida por el recorrido. Una estación puede cerrarse con ejercicios omitidos.

![Finalización con agradecimiento de Tuki y estado de las cuatro estaciones. El resumen permite consultar la participación y explica que las observaciones aún no están habilitadas.](results-01.png)

### Cierre y resumen

1. Desde **Mi recorrido**, mantener «Finalizar recorrido». Solo después de que el servidor confirme la finalización de esa sesión, mostrar **Recorrido finalizado**. Ante error de red, volver a consultar la sesión antes de anunciar el cierre. «Cerrar sin terminar» conserva su significado y lleva al historial sin celebrar una finalización.
2. Tuki acompaña con «¡Gracias por participar! Puedes revisar tu recorrido y explorar formas de apoyo cuando quieras». Debajo aparecen las cuatro estaciones con su icono, nombre y estado escrito. Acción principal **Ver mi participación**. Si hay observaciones autorizadas pasa a **Ver mis resultados**. La acción secundaria **Conocer opciones de apoyo** está siempre disponible.
3. El resumen muestra la fecha del recorrido seleccionado, las cuatro estaciones en orden estable y una explicación de lo que puede consultarse. Cada fila enlaza al detalle con un nombre accesible único, por ejemplo «Consultar participación en la estación visual». Cuando existan resultados parciales, identificar las estaciones que tienen información disponible, sin ocultar las demás.
4. Para volver más tarde, usar **Mi recorrido → Consultar sesiones anteriores → Elegir por fecha → Ver mi participación**. Una sesión anterior nunca se sustituye silenciosamente por la más reciente. Conservar el foco y la posición de la fila al volver.

**Aviso junto al resumen.** «U-Scan ofrece orientación educativa inicial. Lo que hiciste en estas actividades depende también del formato y de las condiciones del momento. Esta herramienta no realiza diagnósticos médicos ni psicológicos. Si no hay observaciones disponibles, eso no permite concluir si existen barreras de accesibilidad».

![Detalle de la estación visual con catálogo de actividades previstas y límite del historial. Opciones de apoyo con formatos accesibles y una explicación del alcance de Bienestar Universitario.](results-02.png)

### Detalle y orientación

El detalle comienza con nombre, estado de participación y cobertura comprobada, si existe. Distinguir **Actividades previstas** del catálogo de **Tu participación por actividad**, que exige evidencia individual. Si el historial solo acredita cierre, mostrar el primer bloque con su aviso. Si la versión del catálogo no puede asociarse a la sesión, omitir incluso la lista prevista.

Con publicación autorizada, cada actividad se leería en este orden. Las expresiones entre llaves describen campos de diseño. Nunca se muestran literalmente ni se sustituyen por valores supuestos.

| Bloque              | Ejemplo de contenido condicionado                                                                                                                           |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actividad           | Nombre conocido por el estudiante, por ejemplo «Lee el aviso»                                                                                               |
| Participación       | «Respondiste {cantidad} de {total} ejercicios». Añadir «Omitiste {cantidad}» únicamente con omisión registrada                                              |
| Observación         | Una frase descriptiva aprobada para esa versión y finalidad. Omitir el bloque si falta autorización                                                         |
| Condiciones         | «Usaste texto ampliado durante esta actividad» únicamente si existe registro atribuible y publicación permitida. Una preferencia no demuestra una necesidad |
| Alcance             | «Hay información de una parte de la actividad» o «Falta información para describir esta actividad», según la evidencia                                      |
| Orientación general | La misma sugerencia de formato para toda persona que explore esa estación, con acceso al resto de opciones                                                  |

**Opciones de apoyo** se abre desde Bienvenida, Mi recorrido, el resumen, el detalle y los estados sin resultados. No exige iniciar sesión, participar, aceptar consentimientos ni revelar datos. Tuki dice «Tú decides. Puedes conocer estas opciones aunque no hayas hecho el recorrido».

| Estación    | Mensaje general disponible para cualquier persona                                          |
| ----------- | ------------------------------------------------------------------------------------------ |
| Visual      | «Puedes probar texto ampliable, un documento accesible o una versión con mayor contraste». |
| Auditiva    | «Para seguir una clase grabada, puedes buscar subtítulos o consultar una transcripción».   |
| Cognitiva   | «Puedes dividir una tarea en pasos y marcar cada paso en una lista».                       |
| Tecnológica | «Puedes explorar atajos de teclado o consultar una guía paso a paso del campus virtual».   |

**Bienestar Universitario.** «Puedes consultar qué alternativas ofrece tu sede. Esta página es informativa. Al abrirla no se comparte tu recorrido». Incorporar solo canales institucionales verificados. Sin formularios de solicitud, contactos inventados, remisiones ni envío de datos. El consentimiento de acompañamiento pertenece a otra finalidad.

### Navegación y componentes

| Ruta PWA                          | Acceso y comportamiento                                                                                          |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `/recorrido/finalizacion`         | Estudiante vinculado. Confirmar la sesión seleccionada y su cierre. Si falta la selección, volver al historial   |
| `/recorrido/resultados`           | Estudiante vinculado. Mostrar participación o resultados según disponibilidad real                               |
| `/recorrido/resultados/:estacion` | Mismo control. Segmentos públicos visual, auditiva, cognitiva y tecnologica. Al volver, mantener la misma sesión |
| `/orientacion`                    | Pública. Texto estático sin consulta de registros personales. «Volver» regresa al origen interno o a Bienvenida  |

Mantener las tres entradas de [MainNavigation](../../apps/pwa/src/components/common/MainNavigation.tsx). Integrar las rutas en [AppRoutes](../../apps/pwa/src/routes/AppRoutes.tsx) con carga diferida y `RequireAccount student` para las vistas privadas. Conservar la referencia técnica de la sesión seleccionada solo en memoria mientras se navega. Tras recarga sin selección, pedir elegir el recorrido de nuevo. Evitar UUID y datos personales en la dirección de la PWA, almacenamiento web y estado persistido del navegador.

En `apps/pwa/src/features/results/` se incluyen páginas de cierre, resumen, detalle y orientación, un hook de lectura cancelable, servicio HTTP, tipos y estilos locales. Reutilizar `PageLayout`, `GuideNote`, `TukiMascot`, `Icon`, `Button`, `StatusMessage`, `RouteFocus` y `SkipLink`. Componer con `ResultsOverview`, `StationResultsCard`, `ActivityObservation`, `ResultsAvailability`, `SupportOrientation` y `MethodologicalNotice`. La mascota conserva [el SVG original](../../apps/pwa/src/assets/images/mascot/tuki.svg). El mensaje de Tuki debe quedar como texto y la imagen contigua será decorativa.

**Diseño y accesibilidad.** Usar [las variables actuales](../../apps/pwa/src/theme/variables.css), Nunito para títulos, Nunito Sans para lectura, verde institucional para acciones, superficies suaves y bordes redondeados. En móvil, una columna con navegación inferior y áreas seguras. En escritorio, dos columnas de estaciones cuando haya espacio. La preferencia lineal mantiene una sola columna. Conservar orden del DOM, texto adaptable, modo oscuro, colores forzados y movimiento reducido. Sin medallas por desempeño, semáforos ni rankings. Cualquier barra indicará exclusivamente avance, con etiqueta y cantidades en texto.

Objetivo WCAG 2.2 AA. Foco visible sin quedar bajo la navegación, títulos jerárquicos, acciones de al menos 44 × 44 píxeles CSS como criterio del proyecto, iconos acompañados de texto y enlaces descriptivos. Anunciar la carga y los cambios mediante estado accesible y los errores que requieran acción mediante alerta. Comprobar teclado, lector de pantalla, contraste, ampliación al 200 % y redistribución a 320 píxeles CSS sin desplazamiento lateral.

## 2. Qué permite la evidencia

El _Proyecto de Grado, Formato II_ de Marco Martínez y Camilo Reyes, en los objetivos 1.3, el marco conceptual de tamizaje educativo y la metodología de observación y pilotaje, plantea identificar posibles barreras durante la inducción, registrar resultados y evaluar la usabilidad. El diseño distingue el registro de participación, la observación de una interacción concreta y cualquier interpretación futura. Las condiciones del dispositivo, el contexto y la interfaz limitan lo que puede inferirse.

### Inventario revisado

El [manifiesto de claves](../../apps/api/src/modules/screening/indicators/keys.v1.json) y el [catálogo SQL](../../supabase/migrations/20261212000800_indicator_calculations.sql) identifican 16 definiciones de versión 1, banco v1, tres ejercicios previstos por actividad y 48 posiciones en total. Metodología 0.1, motor 0.1.0, revisión técnica de claves y comparación deshabilitada. La familiarización y la comprobación de sonido quedan fuera del recuento. Los códigos de esta tabla son únicamente para revisión del equipo.

| Estación    | Correspondencia entre definición y actividad en la PWA                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------ |
| Visual      | V01 Encuentra el símbolo · V02 Lee el aviso · V03 Distingue el mensaje · V04 Encuentra la diferencia         |
| Auditiva    | A01 Identifica el sonido · A02 Distingue los sonidos · A03 Escucha el mensaje · A04 Sigue la secuencia       |
| Cognitiva   | C01 Sigue las instrucciones · C02 Recuerda la secuencia · C03 Encuentra el objetivo · C04 Organiza los pasos |
| Tecnológica | T01 Encuentra tu destino · T02 Completa tu solicitud · T03 Entrega tu actividad · T04 Configura tu entorno   |

| Información                                                                             | Decisión de consulta para 9.10                                                                                                               |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Orientación general                                                                     | Pública e independiente de resultados y decisiones de consentimiento                                                                         |
| Sesión, fecha y estado de cada estación                                                 | Solo al titular autenticado y vinculado, con la autorización vigente que ampara ese recorrido                                                |
| Nombre y cobertura de cada actividad                                                    | Solo con versión y conteos verificables. Para sesiones cerradas se usa la lectura limitada de la sección 4                                   |
| Omisiones, faltantes e interrupciones                                                   | Distinguir únicamente lo que conste. Una respuesta ausente puede tener varias causas. Una omisión de actividad conserva lo ya respondido     |
| Suficiencia, ayudas, adaptaciones, repeticiones y demás observaciones del motor         | Reservadas para validación. Una publicación futura exigirá aprobación específica de la definición, versión, finalidad, destinatario y campos |
| Claves, coincidencias, tiempos crudos, selecciones, eventos, intentos, huellas y trazas | Excluidos de las respuestas de resultados y de la interfaz                                                                                   |
| Hallazgos, posibles barreras, niveles y recomendaciones personalizadas                  | Deshabilitados. Sin clasificaciones, diagnósticos, puntuaciones ni derivaciones                                                              |

## 3. Estados y mensajes

Resolver por separado el estado del recorrido, la cobertura y la autorización de publicación. El permiso de consulta tiene prioridad. Si deja de poder verificarse, retirar el contenido individual de inmediato. Una estación puede estar cerrada, tener participación parcial y carecer de observaciones publicables al mismo tiempo.

| Situación                             | Condición y mensaje                                                                                                                                               | Acción                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Recorrido pendiente                   | Sin sesión propia seleccionable. «Aún no has iniciado un recorrido».                                                                                              | Ir a Mi recorrido                                             |
| En progreso                           | Sesión abierta. «Tu recorrido sigue abierto. Puedes continuar a tu ritmo».                                                                                        | Continuar recorrido                                           |
| Cierre sin terminar                   | Sesión detenida. «Cerraste este recorrido antes de terminar». Conservar solo el historial permitido                                                               | Volver al historial                                           |
| Procesamiento pendiente               | Solo ante una señal explícita y autorizada de trabajo pendiente. «Tus observaciones se están preparando». Sin promesa de plazo                                    | Volver a consultar                                            |
| Disponibles y autorizados             | Publicación vigente y verificable. «Puedes consultar las observaciones de este recorrido».                                                                        | Ver mis resultados                                            |
| Parciales                             | Hay observaciones autorizadas para una parte del recorrido. «Puedes consultar lo que está disponible. Hay actividades sin observaciones».                         | Ver detalle                                                   |
| Información insuficiente              | Fuente autorizada con evidencia incompleta o inconsistente. «Falta información para describir esta actividad».                                                    | Ver participación                                             |
| Participación omitida                 | Omisión íntegra explícita. «Elegiste omitir esta actividad». Si se respondió una parte, indicar que se omitió el resto                                            | Volver al resumen                                             |
| Consulta no habilitada                | Estado actual para las observaciones experimentales. «Las observaciones aún no están habilitadas. Esto no permite concluir si existen barreras de accesibilidad». | Ver participación                                             |
| Consentimiento retirado               | Retirada comprobada. «Retiraste tu autorización de tamizaje. Dejamos de mostrar la información de ese recorrido».                                                 | Mis autorizaciones                                            |
| Autorización ausente o desactualizada | «No hay una autorización vigente que permita consultar este recorrido». No atribuir una retirada sin evidencia                                                    | Mis autorizaciones                                            |
| Sin conexión o error temporal         | «No pudimos comprobar tu información. Vuelve a intentarlo cuando tengas conexión». Descartar los datos anteriores                                                 | Reintentar y acceder a orientación general si está disponible |

«Opciones de apoyo» se mantiene en todos los estados. La versión actual carece de cola pública de procesamiento y de publicaciones individuales aprobadas. La ausencia de una fila nunca activa por sí sola «procesando», «información insuficiente», «omitida» o «sin barreras». La suficiencia del motor describe la evidencia de cada actividad. Incluso una ficha completa puede seguir excluida de la consulta.

## 4. Contratos técnicos y decisión de datos

### Hallazgos de la inspección

- [Autenticación](../../apps/api/src/modules/auth/account-access.ts) verifica el token con Supabase Auth y comprueba el acceso institucional. [Consentimiento](../../apps/api/src/modules/consents/consent.service.ts) resuelve la decisión vigente por finalidad. La consulta exige `screening`. La decisión `support` no sustituye ni condiciona ese permiso.
- [Recorrido](../../apps/api/src/modules/screening/journey.repository.ts) utiliza `uscan_sessions` y `uscan_runs`. La primera RPC incluye `consent_id`, que el DTO habitual de sesión descarta. El repositorio de resultados compara internamente ese identificador con el recibo vigente de tamizaje. La pertenencia por RLS y una nueva aceptación por sí solas no reactivan una sesión anterior.
- [El plan de estaciones](../../supabase/migrations/20261212000700_technological_v1.sql) exige `screenings.state = 'open'`, incluso al consultar con comando nulo. Mientras está abierto entrega estado, cantidad respondida, cantidad resuelta y total por actividad. `done` puede incluir omisiones. Tras el cierre, `station_runs.completed_at` acredita cierre, sin distinguir cuántas respuestas se confirmaron. El [historial](../../apps/pwa/src/features/screening/JourneyHistory.tsx) ya expone esta distinción básica de estado.
- [El esquema inicial](../../supabase/migrations/20261209000000_relational_model.sql) publica `uscan_responses` y `uscan_findings` con RLS de titular. La primera incluye respuestas y duraciones, sin toda la información de omisiones o versiones. La segunda devuelve códigos de hallazgos. Las políticas de propiedad requieren una comprobación adicional de vigencia para este uso. Excluir ambas RPC de la presentación. Revisar explícitamente la vigencia en los accesos directos preexistentes antes de una publicación individual. Un filtro en Express por sí solo carece de efecto sobre una llamada directa a Supabase.
- `indicators` identifica estación, código, versión y referencia de definición. `indicator_calculations` enlaza ejecución y definición, conserva huellas de fuente y manifiesto, versión del motor, suficiencia, observaciones, procedencia y auditoría. La restricción de estado admite exclusivamente `experimental`. RLS forzada y permisos privados impiden la consulta directa por el cliente. `findings` tiene su propio contrato de emisión, con `approved_code` cerrado. No usarlo como sustituto de un resultado descriptivo ni cambiar esas restricciones.
- [El motor](../../apps/api/src/modules/screening/indicators/engine.ts) y [su servicio](../../apps/api/src/modules/screening/indicators/indicator.service.ts) calculan y persisten cuatro fichas por estación en un proceso privado. Leer resultados no debe disparar `processStation`, recalcular observaciones, crear hallazgos ni usar la conexión del validador. Reutilizar en el servidor las [definiciones y revisiones](../../apps/api/src/modules/screening/indicators/definitions.ts) para comprobar compatibilidad. No distribuir el manifiesto de claves con la PWA.

### Participación histórica en Supabase

Se aplicó exclusivamente [20261213000100_participation_v1.sql](../../supabase/migrations/20261213000100_participation_v1.sql). Su huella SHA-256 es `5c448e44371f3715894c05875efecfc20ab5260961d5436edc647b357d414634`. El historial pasó de once a doce versiones. La simulación se revirtió y se contrastó el inventario antes de confirmar. El único cambio del esquema fue una función adicional. Se conservaron 19 tablas con RLS, 28 claves foráneas, 52 índices, 95 restricciones y 37 políticas. El inventario cuenta 65 funciones, 31 RPC públicas tipadas.

La copia lógica previa `.backups/uscan-pre-20261213000100.sql` se restauró y verificó en PostgreSQL 17 local. SHA-256 `cf76be317344bdf9654e4e594307eb1191f23a508bff9759b3d17f0822face60`. Cubre esquema de aplicación, historial y catálogos de las cuatro estaciones, dieciséis actividades y dieciséis definiciones con sus identificadores. Las demás tablas de aplicación estaban vacías. Los servicios gestionados de Auth y Storage quedan fuera de la copia.

La función de lectura `public.uscan_participation_v1(p_session uuid)` es `STABLE STRICT SECURITY INVOKER`, con RLS activa y ruta de búsqueda fija. Solo se concede ejecución al rol de aplicación `authenticated`. Comprueba identidad con `auth.uid()`, estudiante, titularidad, cierre y recibo original de tamizaje aceptado, vigente y sin retirada. La autorización de acompañamiento es independiente. Una nueva aceptación no vuelve a habilitar sesiones del recibo retirado.

- Una fila por ejecución de actividad compatible del plan v1. El contrato lleva estación, actividad, versión, estado de participación, total, ejercicios respondidos, omisiones individuales y ejercicios omitidos por cierre voluntario del resto. El historial identifica la sesión por fecha. Una sesión ajena, abierta, detenida, inexistente o sin recibo vigente no devuelve filas.
- El estado técnico de cierre se traduce a participación completa, parcial u omitida según elecciones y omisiones acreditadas. Se conservan los estados pendiente, activo, en pausa e interrumpido si figuran en la ejecución. Una interrupción ya reanudada no sustituye el estado final. La referencia de una estación sin plan compatible se conserva sin inventar cantidades. Los registros contradictorios dejan los conteos sin valor. El resumen omite las sumas cuando falta parte de la información.
- La consulta excluye respuestas individuales, trazas, claves y cálculos privados. Los contratos se validan contra las definiciones del servidor sin ejecutar el motor.

### API implementada

El [módulo de resultados](../../apps/api/src/modules/results/) usa autenticación, Zod, servicio, repositorio y [contratos compartidos](../../packages/shared/src/participation.ts). Las consultas del historial exigen el token del estudiante vinculado. La [consulta de resúmenes autorizados](institutional.md#resumen-voluntario-de-participación) tiene un contrato independiente para el profesional asignado. Se comprueba el consentimiento antes de consultar, en SQL y de nuevo antes de entregar los datos.

| GET bajo `/api/v1/results`               | Datos entregados                                                                                        |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `/availability`                          | Estado de la autorización o del recorrido más reciente bajo el recibo vigente. Sin datos de actividades |
| `/sessions/:sessionId`                   | Fecha de cierre y las cuatro estaciones con participación disponible y señal de integridad por estación |
| `/sessions/:sessionId/stations/:station` | Mismo contrato limitado a una de `visual`, `auditory`, `cognitive` o `technological`                    |

La publicación se fija en `not_enabled`. El tipo compartido prohíbe adjuntar indicadores, interpretaciones, barreras, niveles, orientación individual o recomendaciones de apoyo. Una versión desconocida se rechaza. El resumen, la tarjeta de estación y el detalle son los puntos de extensión para una revisión futura.

Los DTO de disponibilidad, resumen y detalle se construyen mediante listas explícitas de campos. Los estados internos se traducen a mensajes en la PWA. Evitar en el contenido personal identificadores, códigos de indicadores, respuestas, texto libre, tiempos precisos, claves, trazas, huellas y auditoría. Las referencias de consulta provienen del historial autenticado. Validar parámetros y rechazar campos extra. Exigir sesión y rol de estudiante en cada petición. Devolver 401 ante sesión inválida, 403 si falta la autorización general, 404 indistinguible para una sesión ajena o inexistente y 503 si no puede verificarse la fuente. Una consulta válida sin publicación devuelve un estado explícito con el historial permitido.

**Publicación futura.** La lista de versiones publicables empieza vacía. Antes de exponer una observación, exigir una proyección de lectura autorizada independiente del motor, aprobación metodológica por finalidad y audiencia, correspondencia exacta entre estación, actividad, definición, versión, manifiesto, motor y fuente vigente. Cualquier discrepancia impide mostrar el campo. Conservar la procedencia dentro del servidor. Una futura revisión del contrato podrá añadir bloques opcionales de interpretación, posibles barreras, atención y orientación individual. Quedan ausentes del DTO y del renderizado actual. Una bandera de interfaz jamás habilitará datos privados.

### Privacidad y PWA

La selección se guarda en memoria en el ámbito de la cuenta. El historial del navegador solo recibe una referencia efímera. Al recargar, se vuelve a elegir la sesión. Los cambios de autorización locales notifican a otras pestañas por BroadcastChannel sin datos personales. Se revalida al recuperar el foco o la visibilidad y cada 30 segundos mientras la vista está visible. Una retirada desde otro dispositivo se refleja en la próxima comprobación. No se mantiene una suscripción en tiempo real.

- Usar el cliente del titular y verificar el consentimiento al leer y antes de entregar la respuesta. Al retirar la autorización, cerrar sesión, cambiar de cuenta, perder conexión o recibir una denegación, cancelar solicitudes y vaciar las vistas privadas. Ignorar respuestas tardías de la identidad o selección anterior. Revalidar al volver a la pestaña, restaurar desde el historial del navegador o recuperar conexión antes de volver a mostrar información.
- Mantener [`Cache-Control: no-store`](../../apps/api/src/middlewares/request-log.ts) en éxitos y errores, solicitudes sin caché y [Workbox limitado a archivos públicos](../../apps/pwa/vite.config.ts). Sin resultados en Cache Storage, IndexedDB, almacenamiento local, telemetría o registros. Los logs conservarán solo operación genérica, estado, duración e identificador de solicitud. No prometer recarga directa sin conexión de rutas que el Service Worker actual no cubre.
- La orientación general puede consultarse sin recuperar datos individuales. Un enlace de orientación nunca envía resultados, crea remisiones ni solicita consentimiento de acompañamiento. Retirar una autorización y solicitar la supresión de datos son operaciones distintas.

## 5. Verificación de la entrega

- **Supabase.** Se verificaron el catálogo, la función, su configuración de seguridad y los permisos tras confirmar la migración. El SDK denegó el acceso anónimo. No había estudiantes vinculados ni consentimientos publicados y efectivos. La consulta con una cuenta vinculada remota queda pendiente de un entorno autorizado.
- **PostgreSQL local y SDK.** El [ensayo de permisos](../../apps/api/tests/participation.mjs) incluye lectura bajo RLS, acceso cruzado, falta de plan compatible, retirada y 44 respuestas con una omisión individual y tres por cierre voluntario. El ensayo de preparación comprobó también cambio de versión, reaceptación, omisión total y un cierre excepcional con actividades pendientes e interrumpidas revertido en la prueba. El flujo normal de las estaciones exige resolver o saltar las actividades antes de cerrarlas.
- **PWA en móvil emulado.** [Recorrido de ensayo](../../apps/api/tests/visual-mobile.mjs) con autenticación simulada, consentimiento, las cuatro estaciones, 48 respuestas, resumen, los cuatro detalles y selección histórica tras recarga. Al desconectar la red con el Service Worker activo se ocultó la participación y se pudo abrir la orientación pública desde la aplicación. Cache Storage no incluyó peticiones a la API. El motor independiente conservó 16 fichas en PostgreSQL local. Las pruebas de concurrencia y retirada se mantuvieron sin hallazgos ni remisiones.
- **API y PWA.** Pasaron 27 pruebas de API y 32 unitarias de la PWA. [Pruebas del contrato HTTP](../../apps/api/tests/results.mjs) y [pruebas de navegador](../../apps/pwa/tests/results.spec.ts). El análisis automático de accesibilidad no equivale a una certificación de conformidad. Quedan pendientes las pruebas con lectores de pantalla físicos y el pilotaje con estudiantes.

- **Navegador.** Pasaron los 41 escenarios de Playwright en Edge. Se revisaron las cuatro vistas con axe, navegación por teclado, retorno del foco, pérdida y recuperación de conexión y retirada desde otra pestaña. Se ensayaron anchos de 320, 768 y 1280 píxeles. La inspección de capturas al 200 % motivó colocar la navegación en el flujo de la página cuando falta espacio. Tras el ajuste pasaron los 11 escenarios de presentación y resultados, sin infracciones detectadas por las reglas de axe ejecutadas.

### Reproducción local

Ejecutar desde la raíz con las dependencias instaladas. El ensayo integral usa PostgreSQL 17 temporal y Edge. Ajustar la ruta de binarios al equipo. El servidor de identidad y las observaciones de prueba son sintéticos.

```powershell
$env:VITE_SUPABASE_URL='https://uscan-test.example.invalid'
$env:VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test_only'
$env:VITE_API_BASE_URL='/api'
$env:PLAYWRIGHT_CHANNEL='msedge'
npm.cmd run check
npm.cmd test --workspace=@u-scan/api
npm.cmd test --workspace=@u-scan/pwa
npm.cmd run test:e2e --workspace=@u-scan/pwa
npm.cmd exec --workspace=@u-scan/pwa -- vite build --outDir test-results/mobile-dist
node apps/api/tests/consent-concurrency.mjs (Join-Path $env:TEMP 'uscan-phase7-postgres/node_modules/@embedded-postgres/windows-x64/native/bin') --activity-runs --auditory --cognitive --technological --indicator-proposal --mobile
```

Las variables anteriores corresponden a una terminal de pruebas. Para desarrollo habitual usar otra terminal con la configuración local del proyecto. No se han implementado solicitudes de acompañamiento ni panel de Bienestar.
