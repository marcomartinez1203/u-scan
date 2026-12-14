# U-Scan · Estación tecnológica · Subfase 9.8

**Implementación y despliegue en Supabase · 12 de diciembre de 2026.** La metodología fue aprobada. Los doce ejercicios están integrados en la PWA y la API. La [migración 20261212000700](../../supabase/migrations/20261212000700_technological_v1.sql) se aplicó en Supabase después de restaurar una copia en PostgreSQL 17 y ensayar la migración en una transacción reversible.

## Propósito y alcance

La pregunta de pilotaje es **¿qué ocurre cuando una persona de primer ingreso intenta realizar una gestión académica digital y qué condiciones facilitan o interrumpen esa gestión?** Se observarán acciones dentro de un campus ficticio. El alcance se limita a las tareas y condiciones presentadas. No se estimará competencia digital general, inteligencia, diagnóstico ni riesgo.

El _Proyecto de Grado, Formato II_ de Marco Andrés Martínez Malagón y Camilo Reyes sitúa el pilotaje en primer semestre de la Universidad Popular del Cesar, Seccional Aguachica. Sus apartados 2.2.3 y 2.4.3 sobre Diseño Universal para el Aprendizaje, la definición de barreras tecnológicas y la metodología descriptiva orientan tres decisiones. Toda la información necesaria permanecerá visible, se ofrecerán medios equivalentes de interacción y se revisará la accesibilidad del propio entorno antes de interpretar cualquier dificultad.

### Antecedentes y criterio de uso

- [DigComp 3.0, quinta edición del JRC](https://publications.jrc.ec.europa.eu/repository/handle/JRC144121) ofrece un vocabulario para delimitar tareas. Usaremos como referencias parciales 1.1 para navegar, buscar y filtrar, 1.3 para gestionar información, 2.1 para interactuar, 2.2 para compartir y 5.2 para atender una necesidad mediante opciones tecnológicas. La correspondencia es una decisión de diseño de U-Scan. No se asignarán niveles DigComp.
- [Van Deursen, van Dijk y Peters (2012)](https://doi.org/10.1080/10447318.2012.670086) relacionaron medidas declaradas con dos pruebas de desempeño en Internet. Aquí interesa distinguir entre ejecutar un control, orientarse y encontrar información. Una tarea breve puede implicar las tres acciones.
- [Schmutz, Sonderegger y Sauer (2017)](https://pubmed.ncbi.nlm.nih.gov/28467134/) estudiaron la accesibilidad web con personas con y sin discapacidad visual, considerando desempeño y experiencia percibida. Por ello, el pilotaje combinará observación de tareas y revisión cualitativa de la interfaz. El tiempo por sí solo no establece una causa.

Los estudios orientan el diseño. Ninguno valida los doce ejercicios de U-Scan. La cantidad de ejercicios, los nombres y las condiciones quedan sujetos a pilotaje.

## Experiencia propuesta

1. **Introducción.** Tuki, con su SVG original, dirá «Este campus es de práctica. Todo lo que necesitas está aquí. Puedes explorar, pedir ayuda, descansar u omitir cualquier ejercicio». Un rótulo permanente distinguirá la simulación de las opciones reales de U-Scan.
2. **Conoce la dinámica.** Práctica opcional y local. «Abre el club de lectura, elige el taller de cuentos y confirma tu selección». Se puede volver, deshacer y repetir. Solo aquí se explica si la selección coincide. No se persiste la práctica.
3. **Elección libre.** Cuatro accesos con nombre, estado textual y avance de 0 a 3. Se puede pausar una actividad y elegir otra. Cada ejercicio parte de un estado independiente, sin arrastrar selecciones anteriores.
4. **Interacción.** Una tarjeta de encargo junto al entorno simulado contiene los datos de referencia y se puede releer sin perder el trabajo. La persona opera directamente menús, formularios, bandejas y herramientas. Tendrá ayuda sobre los controles, pausa, omisión y posibilidad de cambiar la selección.
5. **Confirmación.** Las acciones de la simulación y el registro en U-Scan estarán diferenciados. La revisión mostrará el estado elegido. Una confirmación explícita guardará la respuesta. El mensaje «Respuesta guardada» aparecerá tras la confirmación del servidor. No habrá pistas de acierto, puntuaciones, vidas, rachas ni cuenta regresiva.
6. **Cierre.** Cada ejercicio se resuelve al confirmar una respuesta admisible o al omitirlo. También se puede omitir el resto de una actividad previa confirmación. Se conservarán las respuestas previas. Tras resolver las cuatro actividades se ofrecerá confirmar el cierre de la estación y volver a «Mi recorrido».

**Regla común.** Se aceptará una respuesta técnicamente posible aunque difiera del encargo. El servidor distinguirá objetivo cumplido, objetivo no cumplido y omisión sin comparación. Un comando imposible o una versión obsoleta se tratarán como incidencias de integridad. No se convertirán en errores del estudiante. Ningún acierto será requisito para avanzar.

## 1. Encuentra tu destino · `navigation`

**Objetivo.** Observar cómo se localiza información universitaria desde una portada y cómo se recupera la orientación después de explorar otras secciones. Referencia DigComp 1.1.

**Fundamento.** [Katz y Byrne (2003)](https://chil.rice.edu/research/pdf/KatzByrne03.pdf) estudiaron cómo la amplitud de los menús y las pistas que ofrecen sus etiquetas influyen en el uso de la navegación y la búsqueda. Su contexto comercial difiere de un campus universitario. Nos interesa controlar los rótulos y ofrecer más de una entrada al mismo contenido.

**Mecánica.** Portada con tres secciones, un índice «Todas las páginas» y navegación interna con «Volver» e «Inicio». Cada sección tendrá dos destinos de igual peso visual. El índice mostrará los seis destinos. En cualquier página de destino se podrá pulsar «Elegir esta página» y revisar la elección.

| Ejercicio e instrucción visible                                                        | Ejemplo de ruta por menú                  | Otra ruta válida             |
| -------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------- |
| 1. «Consulta a qué hora tienes clase. Abre el horario y elige esa página».             | Inicio → Clases → Horario                 | Índice → Horario             |
| 2. «Quieres consultar una guía de estudio. Localiza la página de recursos académicos». | Inicio → Biblioteca → Recursos académicos | Índice → Recursos académicos |
| 3. «Busca dónde informarte sobre el acompañamiento de Bienestar Universitario».        | Inicio → Vida universitaria → Bienestar   | Índice → Bienestar           |

Los otros destinos serán Calendario, Catálogo y Clubes. Bienestar mostrará información ficticia identificada como ejemplo. No abrirá una solicitud real.

**Variables y registro.** Mantener rótulos, seis destinos, posición del índice, profundidad por menú y punto de partida. Registrar páginas abiertas por código, orden, uso del índice, retrocesos, destino confirmado, ayudas y tiempo activo. Volver al inicio por decisión propia se distinguirá de retroceder un paso.

**Finalización y alternativas.** Se comprobará que la página elegida era la página abierta y que coincide con el destino solicitado. Cualquier recorrido permitido puede llegar a ella. Por ejemplo, explorar Clubes, volver y entrar en Bienestar es válido. El menú tendrá enlaces o botones semánticos, título de página enfocable, ubicación actual y lista lineal equivalente. Ninguna ruta dependerá de pasar el puntero.

**Límite.** La familiaridad con términos como «Bienestar», el uso previo del índice y el aprendizaje de la portada pueden explicar la ruta. Se revisará en pilotaje si las etiquetas se comprenden sin conocer la institución.

## 2. Completa tu solicitud · `request`

**Objetivo.** Observar la interacción con campos, listas, opciones y correcciones de formato en una solicitud ficticia de taller. Referencia parcial DigComp 2.1.

**Fundamento.** [Seckler y colaboradores (2014)](https://research.google/pubs/designing-usable-web-forms-empirical-evaluation-of-web-form-improvement-guidelines/) encontraron diferencias en tiempos y reenvíos al mejorar el diseño de formularios. Se mantendrán visibles los requisitos y se separará una incidencia de validación de una diferencia con el encargo.

| Ejercicio e instrucción visible                                                                 | Interacción                                                                             | Objetivo verificable                                                            |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 1. «Escribe o copia el código de taller LUNA en el campo Código».                               | Campo de cuatro letras, con referencia visible y posibilidad de pegar.                  | Valor equivalente a LUNA tras quitar espacios extremos y normalizar mayúsculas. |
| 2. «Elige el taller Cartografía y selecciona la jornada Tarde».                                 | Lista con Cartografía, Escritura y Fotografía. Radios Mañana y Tarde sin preselección.  | Ambos valores solicitados, en cualquier orden de selección.                     |
| 3. «La ficha dice sala 204. El borrador contiene 2O4. Corrige el número y revisa la solicitud». | Campo precargado con la letra O, instrucción «Usa tres dígitos» y validación accesible. | Confirmar 204. Se admite corregir directamente o tras revisar el aviso.         |

**Mecánica y finalización.** Se podrá revisar un borrador y regresar a editar. «Confirmar solicitud simulada» admitirá cualquier valor con formato válido. Un dato vacío o mal formado recibirá una indicación de formato, sin revelar la coincidencia. Siempre se podrá omitir. El error sembrado en el tercer ejercicio pertenece al escenario y no se contabilizará como acción del estudiante.

**Variables y registro.** Mantener la tarjeta de referencia, la norma de formato, las opciones, la ubicación de la validación y el mismo mecanismo de revisión. Guardar códigos de controles utilizados, opciones elegidas, revisiones explícitas, errores por campo y motivo, correcciones, ayudas y tiempo activo. No contar cada pulsación ni validar mientras se compone texto.

**Privacidad y límites.** El texto se compara exclusivamente en memoria y se descarta. Para código y sala solo se transmitirá una categoría cerrada de formato y correspondencia con la referencia. El servidor podrá validar la coherencia de esa categoría con la secuencia, pero no verificar por sí mismo lo tecleado. El teclado, la lectura de la referencia y la familiaridad con formularios pueden influir.

**Accesibilidad.** Etiquetas persistentes, grupos con leyenda, instrucciones asociadas, resumen de errores enlazado al campo, foco recuperable y mensajes de estado. Admitir teclado, pegado y dictado del sistema sin solicitar micrófono. No pedir nombres, correos, contraseñas ni códigos estudiantiles.

## 3. Entrega tu actividad · `submission`

**Objetivo.** Observar cómo se reconoce un documento, se selecciona en una carpeta y se comprueba qué quedó adjunto. Referencias DigComp 1.3 y 2.2.

**Fundamento.** [Bergman y colaboradores, _The effect of folder structure on personal file navigation_](https://research.ibm.com/publications/the-effect-of-folder-structure-on-personal-file-navigation), relacionaron el tamaño y la profundidad de carpetas con la recuperación de archivos propios. Aquí se fijarán ambos parámetros dentro de cada escenario. Los archivos serán desconocidos y virtuales, lo que limita la transferencia de sus resultados.

**Mecánica.** El escritorio de ensayo tendrá dos carpetas, «Clase» y «Proyectos», con tres entradas virtuales cada una. La ficha de cada documento mostrará nombre completo y tipo. La selección tendrá estado textual. La bandeja de entrega permitirá quitar o sustituir el adjunto antes de confirmar.

| Ejercicio e instrucción visible                                                             | Estado inicial                                                | Confirmación y objetivo                                                      |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| 1. «Abre la ficha de Guía.pdf en Clase y confirma el documento».                            | Clase abierta con Guía.pdf, Mapa.pdf y Lectura.pdf.           | Elegir una ficha abierta. El objetivo es Guía.pdf.                           |
| 2. «En Proyectos, selecciona Plano.pdf y revisa tu selección».                              | Raíz. Proyectos contiene Plano.pdf, Boceto.pdf e Informe.pdf. | Confirmar el identificador de la selección actual. El objetivo es Plano.pdf. |
| 3. «Adjunta Informe.pdf de Proyectos a la entrega de clase y confirma la entrega simulada». | Raíz y bandeja vacía.                                         | Confirmar un adjunto presente en la bandeja. El objetivo es Informe.pdf.     |

**Variables y registro.** El árbol, el orden de lectura, los nombres y el tipo de archivo serán estables. Se variará la operación solicitada. Registrar apertura de carpeta o ficha, selección, incorporación, reemplazo, retirada y confirmación por identificador del catálogo, además de retrocesos, ayudas y tiempo activo. Seleccionar un archivo distinto después de adjuntar no cambiará la bandeja hasta elegir «Reemplazar».

**Accesibilidad y protección.** Lista de botones con nombre completo anunciado, ruta navegable, estado «Seleccionado» o «Adjunto» y alternativa «Seleccionar» → «Adjuntar» sin arrastrar. No habrá selector nativo de archivos, lectura de disco, carga, descarga, captura de rutas, inspección de elementos soltados ni permisos de almacenamiento. Los documentos son entradas del catálogo de la aplicación.

**Límite.** El escenario observa la interacción con un explorador ficticio. No permite concluir que la persona sabe gestionar los permisos de un dispositivo ni subir archivos a cualquier plataforma.

## 4. Configura tu entorno · `settings`

**Objetivo.** Observar cómo se descubre una herramienta, se cambia una opción y se aplica un filtro para atender una necesidad concreta. Referencias DigComp 5.2 y 1.1.

**Fundamento.** El estudio [_Demystifying Hidden Privacy Settings in Mobile Apps_ (IEEE, 2019)](https://doi.org/10.1109/SP.2019.00054) examinó la dificultad de localizar ajustes en aplicaciones. Se toma de este antecedente la importancia de las rutas y de los nombres de controles. Aquí se utilizarán opciones académicas inocuas, todas con etiqueta visible.

| Ejercicio e instrucción visible                                                    | Interacción                                                                                                          | Objetivo verificable                                                                                  |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 1. «Localiza las preferencias de la agenda y confirma el panel».                   | Portada → Mi espacio → Preferencias → Agenda, o directorio de herramientas → Agenda. También existe el panel Avisos. | Confirmar el panel Agenda mediante cualquier ruta permitida.                                          |
| 2. «En la agenda de práctica, cambia la vista de Semana a Día y guarda el cambio». | Agenda abierta con vista Semana. Se elige Día, Semana o Mes y se previsualiza.                                       | Confirmar la vista guardada dentro del simulador. El objetivo es Día.                                 |
| 3. «En el tablón, muestra solo los talleres de la tarde y aplica los filtros».     | Cuatro anuncios con las combinaciones de Taller o Charla y Mañana o Tarde. Ambos filtros inicialmente en Todos.      | Aplicar y confirmar la pareja Taller y Tarde. Se admite cualquier orden y corregir o limpiar filtros. |

**Variables y registro.** Mantener el mismo vocabulario, estados iniciales por ejercicio, opciones y cuatro anuncios versionados. Registrar paneles visitados, cambios confirmados de control, aplicación y limpieza de filtros, vista guardada, retrocesos, ayuda y tiempo activo. La comprobación utilizará el último estado aplicado, aunque se haya llegado con pasos intermedios distintos.

**Accesibilidad y aislamiento.** Paneles con encabezado y navegación por teclado, grupos de opciones con texto y anuncio del número de anuncios visibles. Cada escenario utilizará estado local desechable. No se escribirá en las preferencias de U-Scan, Ionic, el navegador o el dispositivo. Las opciones reales de accesibilidad seguirán disponibles y diferenciadas.

**Límite.** La habilidad de encontrar una opción depende de la organización del menú, el significado de «vista» y los hábitos previos. Un cambio de opción puede ser deliberadamente exploratorio.

## Protocolo común de observación

### Cómo distinguir una barrera de una dificultad de uso

| Observación durante el pilotaje                                                                    | Comprobación propuesta                                                                                                                   | Tratamiento                                                                                                             |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| El foco se pierde al abrir una carpeta, un lector no anuncia un error o el zoom oculta una acción. | Reproducir el paso con teclado, lector y ampliación. Revisar la interfaz y la alternativa equivalente.                                   | Tratar el bloqueo reproducible como incidencia de accesibilidad. Revisar el ejercicio antes de usar esa observación.    |
| La persona pregunta qué significa «adjuntar» y utiliza el control tras una explicación.            | Preguntar de forma opcional y fuera del ejercicio qué término o experiencia le faltaba. Ensayar una consigna más clara en otra revisión. | Considerar vocabulario, aprendizaje o experiencia previa como hipótesis. La ayuda por sí sola no permite distinguirlas. |
| Se exploran varias secciones y se llega al destino.                                                | Reconstruir la ruta y comprobar el estado final.                                                                                         | Ruta válida. La longitud no reduce el cumplimiento.                                                                     |
| Una solicitud pierde conexión, queda sin confirmar o la persona decide omitir.                     | Consultar el último estado persistido y distinguir el evento técnico de la decisión expresa.                                             | Separar interrupción, respuesta y omisión. No inferir falta de experiencia.                                             |

Si la evidencia no permite distinguir las causas, la observación quedará sin atribución. No se almacenarán hipótesis sobre las personas. La revisión cualitativa del pilotaje será voluntaria y requerirá el protocolo institucional correspondiente. Se examinará el efecto del orden de las tareas, el aprendizaje por repetición y la familiaridad con las palabras del campus.

### Métricas mínimas, tiempo y recuperación

- **Identificación.** Vincular la ejecución a la actividad y versión, el número de estímulo y un UUID de intento. La secuencia estará definida por eventos numerados por el servidor. Los nombres de pantalla y el orden del catálogo se reconstruirán desde la revisión publicada.
- **Tiempo.** Medir milisegundos activos desde que los controles estén operables hasta confirmar. Suspender al ocultarse la página, abrir una ayuda o diálogo que bloquee la tarea, pausar o esperar una operación bloqueante de red. La lectura voluntaria de la consigna y la revisión de un error en el formulario cuentan como interacción. Sin límites de tiempo. El tiempo del navegador es aproximado.
- **Intentos.** La primera presentación abre el intento. Retroceder, corregir y reenviar la misma operación lo conservan. Reiniciar explícitamente abre otro. Mantener separados los intervalos de cada intento y registrar los tramos confirmados. Si no se recibió un intervalo, dejarlo desconocido.
- **Interrupción.** Al pausar o perder visibilidad, detener el reloj y tratar de confirmar la interrupción. Al volver, consultar el estado, conservar los ejercicios confirmados y ofrecer reiniciar el pendiente u omitirlo. Descartar el borrador del simulador. Una salida abrupta puede dejar un intento abierto. No atribuirle una hora de interrupción inventada.
- **Adaptaciones.** Registrar únicamente cambios conocidos de presentación que alteren las condiciones, como modo lineal, ampliación o contraste, incluso si luego se desactivan. Diferenciarlos de cambiar la vista de la agenda simulada. No inferir el uso de lectores de pantalla. No comparar directamente tiempos de modalidades distintas.
- **Minimización.** Contar acciones semánticas, intentos, retrocesos, ayudas y validaciones a partir de la traza permitida. Excluir pulsaciones, coordenadas, historial externo, texto libre, ficheros, datos personales, huellas del dispositivo y trazas de analítica. Ninguna métrica aislada se interpretará como indicador negativo.

### Accesibilidad y presentación

Objetivo [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Apuntar a 44 × 44 px CSS para controles táctiles como criterio de U-Scan. Verificar reflujo a 320 px, texto al 200 %, contraste, foco visible y sin obstrucciones, ausencia de trampas, orden lógico y alternativas al arrastre. Los cambios de página moverán el foco al encabezado y «Volver» lo devolverá al control de origen. Deben poder anunciarse los estados de carga, guardado y error sin depender del color. Probar sin ratón y con lectores de pantalla.

Se mantiene el diseño Mobile First, la paleta institucional, Nunito y Nunito Sans, las áreas seguras y el movimiento reducido. El progreso se expresará como ejercicios resueltos u omitidos. Tuki acompañará la bienvenida, las instrucciones y el cierre sin alterar su ilustración. No habrá interfaces deliberadamente inaccesibles.

## Propuesta técnica

### Línea base comprobada

Se revisaron [autenticación](authentication.md), [perfil](student-profile.md), [consentimientos](consents.md), [recorrido](journey.md) y las estaciones [visual](visual.md), [auditiva](auditory.md) y [cognitiva](cognitive.md). Se conservarán la práctica local y el progreso por resolución de Visual, la separación de estados de preparación de Auditiva y el control de intentos y reanudación de Cognitiva. No se requiere prueba de sonido ni reconstrucción de memoria.

En la revisión del 12 de diciembre de 2026 pasaron **15 pruebas de API, 32 de Vitest y 35 de Playwright en Edge** de la implementación existente. Se contrastaron en Supabase, en una transacción de solo lectura, las nueve migraciones con el repositorio hasta `20261212000600_cognitive_v1.sql`. Se verificaron 18 tablas, 26 claves foráneas, 49 índices y 35 políticas. Existen cuatro actividades por cada estación anterior. `technological` ya es una estación del catálogo con cero actividades. Estas verificaciones corresponden a 9.1–9.7. Las pruebas de 9.8 quedan propuestas.

### Frontend y reutilización

En `apps/pwa/src/features/screening/technological/` solo existe el marcador de carpeta. Se propone la ruta protegida y diferida `/recorrido/tecnologica` con React, Ionic y TypeScript, enlazada desde `JourneyPage` y `AppRoutes`. Se mantendrá la PWA. La lógica de cada simulación se limitará al catálogo versionado, la vista actual y las transiciones entre estados.

| Contrato observado                                                                                                                                                                                                                                                                              | Uso o cambio mínimo propuesto                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [StationPage](../../apps/pwa/src/features/screening/shared/StationPage.tsx) recibe estación, título, actividades con código y nombre, guía, icono, práctica y ejercicio. Entrega al ejercicio `activity`, `item`, `busy`, `attempt` y `act(action, received?)`.                                 | Ampliar la unión de tres estaciones con `technological`. Mantener su verificación del recorrido y el plan de tres ejercicios por actividad. Generalizar el anuncio de guardado hoy limitado a Cognitiva.                                     |
| [ActivityControls y ActivityMeter](../../apps/pwa/src/features/screening/shared/ActivityControls.tsx) exponen `disabled, help, pause, skip, omit` y `label, value, total`.                                                                                                                      | Reutilizar los controles y el progreso. Mantener separadas la omisión de un ejercicio y la del resto de la actividad.                                                                                                                        |
| [GuideNote](../../apps/pwa/src/components/common/GuideNote.tsx) acepta `title?` y contenido, e incorpora `TukiMascot` decorativo.                                                                                                                                                               | Comunicar la instrucción en texto. Mantener el SVG original.                                                                                                                                                                                 |
| [useActivitySession y useInterruption](../../apps/pwa/src/features/screening/shared/useActivitySession.ts) ofrecen `rows, send, error, busy` y `useInterruption(code, item, onInterrupt)`. El primero crea una clave por envío y bloquea envíos simultáneos. El segundo observa la visibilidad. | Serializar las operaciones y añadir el intento al aviso de interrupción. Reconciliar el plan tras un fallo. Si se reenvía la misma operación, permitir conservar su UUID. Cubrir salida de página y pérdida de red además de la visibilidad. |
| [useResponseTimer](../../apps/pwa/src/features/screening/shared/useResponseTimer.ts) recibe clave de ejercicio y suspensión, y devuelve una función de lectura de milisegundos.                                                                                                                 | Clave por actividad, ejercicio e intento. Calcular tramos desde la última lectura confirmada sin acumular dos veces un mismo intervalo.                                                                                                      |
| [activity-api](../../apps/pwa/src/features/screening/shared/activity-api.ts) ofrece `requestActivities(path, token, signal, command?)`.                                                                                                                                                         | Conservar GET, POST, autorización y cancelación. Ampliar los tipos de [contratos compartidos](../../packages/shared/src/index.ts) para las acciones tecnológicas y el último evento confirmado.                                              |

Se propone un contenedor común para el encargo, las acciones y la revisión. Cada entorno conservará su semántica propia. Se reutilizarán los botones, campos, diálogos y mensajes existentes. No se necesita un selector de secuencias para navegar por menús ni una segunda implementación de los controles compartidos.

### API y validación de acciones

Crear tras la aprobación el módulo `apps/api/src/modules/screening/technological/`. Seguir el patrón de [activityController](../../apps/api/src/modules/screening/activity.controller.ts) y [journey.routes](../../apps/api/src/modules/screening/journey.routes.ts). Controlador para identidad y contrato HTTP, esquemas Zod estrictos para comandos y respuestas, servicio para consentimiento y reglas, repositorio para la RPC con el token del estudiante y `checkedPlan` para verificar el resultado.

| Operación propuesta                                         | Responsabilidad                                                                                                                                                                   |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/journey/sessions/:sessionId/technological`     | Consultar la revisión v1, el estado de las cuatro actividades, progreso, intento pendiente y último evento confirmado. No devolver comparaciones, texto ni respuestas históricas. |
| `POST` en la misma ruta                                     | Iniciar, reanudar, presentar, confirmar acciones, pedir ayuda, cambiar modalidad, pausar, interrumpir, omitir, responder o finalizar la estación.                                 |
| `POST /api/v1/journey/sessions/:sessionId/finish` existente | Confirmar por separado el cierre del recorrido cuando se hayan cerrado las cuatro estaciones.                                                                                     |

**Validación propuesta.** Para cada revisión se publicará un catálogo de estados, acciones permitidas y condiciones de confirmación. El servidor partirá del último estado confirmado, aplicará en orden las transiciones admisibles y derivará el resultado a partir del estado final. Se rechazará un identificador ajeno al catálogo, un salto imposible, un intento desplazado o la presentación de una respuesta después de omitir. Se aceptarán recorridos alternativos, correcciones y bucles de exploración. No se usará una ruta ideal como respuesta única.

Ejemplo de entrega válida con sustitución. Abrir Proyectos → seleccionar Plano → adjuntar → seleccionar Informe → reemplazar → confirmar. Si únicamente se hubiera seleccionado Informe al final, la bandeja seguiría conteniendo Plano. Confirmar una bandeja vacía sería una transición inválida. Esta distinción separa un estado diferente del pedido de un evento inconsistente.

**Transporte y recuperación.** Usar códigos cerrados de acción y objeto, un UUID por operación, identificador del intento y número del último evento confirmado. Se propone enviar pequeños lotes ordenados en puntos de control y al confirmar, pausar u omitir. Solo habrá un envío en curso. El límite de un lote protegerá el transporte sin limitar las acciones ni el tiempo del estudiante. La transacción validará la secuencia, guardará los eventos y, si corresponde, insertará la respuesta y devolverá el plan actualizado. Una operación idéntica repetida devolverá el estado ya confirmado. Reutilizar su clave con otro contenido será un conflicto.

Ante una respuesta de red incierta, bloquear nuevos envíos hasta consultar el plan. Si ya se confirmó, avanzar una sola vez. Si quedó un intento abierto, ofrecer reinicio u omisión. Sin conexión no se guardarán trazas ni respuestas en almacenamiento persistente. Los eventos de un lote aún sin confirmar pueden perderse al cerrar la aplicación. No se reconstruirán por suposición.

### Alcance de la futura migración independiente

La estructura inspeccionada permite trabajar **sin tablas nuevas**. Las siguientes decisiones describen el diseño a revisar antes de preparar SQL.

| Tabla y columnas existentes relevantes                                                                                  | Uso previsto                                                                                                                                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `activities` · `id, station_id, code, version, spec_ref, stimulus_count`                                                | Cuatro filas de versión 1, tres ejercicios cada una. Referencias `technological/v1/navigation`, `technological/v1/request`, `technological/v1/submission` y `technological/v1/settings`. Versionar todo cambio de estímulo, estado inicial, ruta o criterio.       |
| `station_runs` · `id, screening_id, station_id, started_at, completed_at`                                               | Conservar la visita del recorrido. Solo el servidor fijará el cierre tras resolver las cuatro actividades.                                                                                                                                                         |
| `activity_runs` · `id, run_id, activity_id, state, created_at, started_at, ended_at`                                    | Mantener una ejecución por visita y revisión. Representar los intentos dentro de la ejecución con eventos de presentación y reinicio.                                                                                                                              |
| `interaction_events` · `id, activity_run_id, event_no, kind, stimulus_no, detail, recorded_at`                          | Orden de servidor, acción y detalle codificado. Reutilizar eventos existentes de intento, ayuda, presentación, pausa, interrupción, reanudación, omisión y recibo. Proponer clases acotadas para navegación, operación de control, validación y tramo activo.      |
| `responses` · `id, run_id, activity_id, sequence_no, stimulus_no, answer_code, duration_ms, last_event_no, recorded_at` | Una respuesta final por estímulo respondido. Guardar el estado elegido como código de catálogo, tiempo activo del intento y corte de eventos. Separar la coincidencia interna de la participación. Las omisiones se derivan de eventos sin inventar una respuesta. |

Se propone `public.uscan_technological_v1(p_session uuid, p_command jsonb)` como entrada al motor privado `uscan.station_plan_v1`. Revisar en una nueva migración las listas de estaciones y comandos, `interaction_events_check`, `apply_interaction` y `check_code`. Aislar las reglas tecnológicas en funciones privadas. Mantener intactas las migraciones anteriores y comprobar los índices existentes antes de plantear otros.

Conservar RLS, el rol limitado `uscan_workflow`, la ruta de búsqueda fija y la ejecución de la RPC de cliente solo para `authenticated`. Comprobar en PostgreSQL propiedad, vinculación, sesión abierta y consentimiento bajo el mismo bloqueo que protege su retirada. Exigir la revisión, visita, ejercicio e intento vigentes. No confiar en un resultado calculado por el cliente. Las transiciones son acciones declaradas por la aplicación y no acreditan por sí solas la conducta de una persona. Se excluirán cuerpos de solicitudes de los registros y respuestas privadas del Service Worker.

### Integración del recorrido y plan de verificación

**Participación.** Doce respuestas constituyen participación completa. Entre una y once respuestas con el resto omitido constituyen participación parcial. Doce omisiones expresas, individuales o por actividad, constituyen omisión íntegra. Un ejercicio pendiente mantiene abierta la estación. El cierre voluntario de una estación resuelta permitirá pasar de 3/4 a 4/4 aunque haya omisiones. Se solicitará una confirmación separada para finalizar el recorrido. Las vías reales de apoyo y su consentimiento independiente seguirán disponibles con cualquier progreso y sin exigir aceptación del tamizaje.

| Prueba prevista tras aprobación | Evidencia requerida                                                                                                                                                                                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mecánicas y secuencias          | Recorrer los doce encargos. Comparar menú e índice, retroceso y reentrada, ambas órdenes de filtros, corrección directa o asistida y sustitución del adjunto. Rechazar saltos imposibles y aceptar estados distintos del objetivo.                                                          |
| Persistencia y concurrencia     | Recuperar en otro dispositivo, perder una confirmación, reenviar la misma clave, cambiar su contenido y competir desde dos pestañas. Verificar una única respuesta y el orden de eventos sin duplicar tiempo.                                                                               |
| Privacidad y seguridad          | Probar acceso anónimo, sin vinculación, a sesión ajena y tras revocación. Comparar permisos, políticas y catálogo antes y después. Inspeccionar red, registros, almacenamiento y caché con texto sintético para comprobar su exclusión. Verificar ausencia de permisos o acceso a archivos. |
| Accesibilidad y conectividad    | Teclado, lector de pantalla, tacto, foco, ampliación, contraste, orientación, movimiento reducido y reflujo en móvil, tableta y escritorio. Probar desconexión, reconexión y cierre abrupto. Confirmar que las preferencias reales permanecen iguales.                                      |
| Regresión e integración         | Compilar frontend y backend, ejecutar pruebas unitarias, API, Playwright, PWA y PostgreSQL. Probar las cuatro estaciones en distinto orden, cierres completo, parcial y omitido, bloqueo del cierre prematuro, confirmación única de 4/4 y apoyo independiente.                             |

## Implementación y verificación local

Pasaron las 15 pruebas de API, 32 unitarias del frontend, 37 de navegador y 4 de infraestructura PWA. También pasaron formato, lint, TypeScript y compilación de producción. En los ensayos con API simulada, Vite registró conexiones rechazadas al cerrar algunas vistas. El ensayo integral con Express activo completó las cuatro estaciones y recuperó el cierre.

El catálogo ejecutable de las cuatro simulaciones está en `packages/shared/src/campus.ts`. La API expone GET y POST en `/api/v1/journey/sessions/:sessionId/technological`. El navegador utiliza la ruta protegida `/recorrido/tecnologica`. La migración añade las cuatro revisiones v1 y la RPC `public.uscan_technological_v1(uuid,jsonb)`. Reutiliza las cinco tablas descritas arriba, los permisos del flujo y las políticas RLS. La RPC privada de transición comprueba el ejercicio, intento, último evento y movimientos admitidos por el catálogo.

Se confirma una acción por petición. Cada paso registra el movimiento y el estado de destino en `tech_step`, junto con su intervalo activo en `tech_time`. La respuesta guarda el tiempo activo total del intento. Sumar ambos valores mezclaría mediciones superpuestas. El campo de texto vive en memoria y solo se transmiten los códigos de validación. Ante una interrupción se recupera la posición confirmada y se ofrece reiniciar u omitir el ejercicio pendiente.

| Ensayo                         | Resultado                                                                                                                                                                                                                                                                   |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL 17 temporal         | La migración se instaló después de las nueve versiones previas. El catálogo SQL coincidió con las doce simulaciones TypeScript. Se conservaron los inventarios de tablas, índices y políticas.                                                                              |
| Participación                  | Se guardaron 12 respuestas completas, 4 en el caso parcial y 0 en omisión íntegra. Se aceptó confirmar un destino distinto del encargo y se registró la diferencia internamente.                                                                                            |
| Integridad y permisos          | Dos envíos simultáneos de una misma acción dejaron un avance. Se rechazaron transiciones imposibles, un cursor antiguo, un intento sustituido, el acceso ajeno y la consulta después de retirar el consentimiento.                                                          |
| PWA móvil con PostgreSQL local | Edge con emulación Pixel 5, Express, SDK y adaptadores de ensayo de Auth y PostgREST. Se confirmaron 48 respuestas entre las cuatro estaciones, se alcanzó 4/4, se finalizó el recorrido y se recuperó el cierre tras recargar. La caché del Service Worker excluyó la API. |
| Interfaz                       | Se probaron navegación con teclado, retorno de foco, validación, revisión privada, desconexión, reinicio y filtros de la agenda. Se comprobó el reflujo con axe y Playwright a 320 y 768 px.                                                                                |

Para repetir la integración, compilar el backend y `@u-scan/shared` y ejecutar desde la raíz el mismo ensayo de PostgreSQL de Cognitiva con la opción adicional `--technological`. Para la PWA integrada, compilar el frontend con la configuración local de ensayo y añadir `--mobile`. Las instrucciones para preparar ese entorno están en la [documentación de Cognitiva](cognitive.md#reproducción).

## Verificación del despliegue en Supabase

Se comprobó el historial de nueve migraciones y se restauró la copia lógica `.backups/uscan-pre-20261212000700.sql` en PostgreSQL 17. La copia incluye el esquema de la aplicación, sus datos de catálogo y el historial de migraciones. Auth y Storage administrados quedan fuera de su alcance. El SHA-256 del archivo es `a90337ad62e7ebe3b8f6371c0a2358df1b5a46c7af20f6c20c36b56d4b11f875`. Con la opción `--technological-snapshot`, el ensayo local verifica la restauración antes de probar la estación y las regresiones.

En Supabase, la simulación pasó de nueve a diez migraciones y la reversión recuperó las nueve originales. Después se aplicó exclusivamente `20261212000700_technological_v1.sql`. La comprobación posterior encontró las diez versiones, 18 tablas con RLS, 26 claves foráneas, 49 índices, 83 restricciones, 35 políticas y 59 funciones del inventario de U-Scan. El catálogo contiene las cuatro actividades tecnológicas v1. El SDK del backend recibió `42501` al consultar las cuatro RPC de estación sin sesión. La Data API rechazó el acceso directo al esquema `uscan` con `PGRST106`. En el momento del despliegue había cero estudiantes vinculados y cero versiones de consentimiento publicadas y efectivas.

El recorrido con respuestas se verificó en PostgreSQL local. La prueba integral con una cuenta institucional vinculada en Supabase, el pilotaje con estudiantes, las pruebas en dispositivos físicos y la revisión manual con lectores de pantalla quedan pendientes.
