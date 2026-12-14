# Estación cognitiva · Subfase 9.7

**Subfase 9.7 · 12 de diciembre de 2026.** La [migración 20261212000600](../../supabase/migrations/20261212000600_cognitive_v1.sql) se aplicó y verificó en Supabase. Las pruebas de participación se hicieron sobre una restauración local aislada.

## Qué se observa

El _Proyecto de Grado, Formato II_ de Marco Andrés Martínez Malagón y Camilo Reyes plantea observar la interacción de estudiantes de primer ingreso con instrucciones y tareas de atención y memoria. Su apartado sobre Diseño Universal para el Aprendizaje orienta las alternativas de participación. Los ejercicios se sitúan en un campus ficticio. Toda regla necesaria se presenta en pantalla.

La estación ofrece **cuatro actividades de tres ejercicios** y una familiarización opcional. Tres ejercicios permiten ensayar tres condiciones por actividad y mantener la extensión de Visual y Auditiva. Con un solo ejemplo por condición no se pueden aislar efectos de dificultad, aprendizaje ni fatiga. Las cantidades son decisiones de diseño sujetas a pilotaje. Las referencias sustentan las preguntas de observación, sin validar los estímulos de U-Scan.

## Recorrido del estudiante

1. Al abrir Cognitiva desde «Mi recorrido», Tuki explica que se puede elegir el orden, pedir ayuda, pausar u omitir sin penalizaciones. Su SVG permanece intacto y no se anima durante los ejercicios.
2. «Conoce la dinámica» permite escoger, deshacer y reordenar tarjetas de ejemplo distintas a las del recorrido. Solo aquí hay retroalimentación de coincidencia. La práctica es local y no se registra.
3. El estudiante elige una actividad. La consigna permanece visible. En memoria solo se oculta el modelo al pasar a responder. No hay cuenta regresiva ni límite obligatorio.
4. Se puede revisar y corregir antes de confirmar. La aplicación anuncia «Confirmando con el servidor…» y solo muestra «Respuesta guardada» tras recibir confirmación. Ante un fallo, consulta el servidor antes de reintentar.
5. Cada ejercicio se resuelve con una respuesta confirmada o una omisión. Omitir la actividad requiere confirmación y conserva lo ya guardado. Al resolver las cuatro actividades se ofrece confirmar el cierre y regresar a «Mi recorrido».

El avance depende de los ejercicios resueltos u omitidos. Se mantienen las categorías de participación existentes. Completa corresponde a doce respuestas, parcial a una combinación de respuestas y omisiones, e íntegramente omitida a doce omisiones. Una pausa o un estado sin confirmar dejan el ejercicio pendiente. No hay aciertos mínimos.

## 1. Sigue las instrucciones

**Objetivo y fundamento.** Observar cómo se traduce una consigna escrita en acciones. [Yang y colaboradores (2014)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3901937/) estudiaron la retención y ejecución de instrucciones sobre objetos. En U-Scan se mantiene el texto visible para reducir la necesidad de memorizarlo y diferenciar esta actividad de la siguiente.

**Mecánica.** Preparar una carpeta para la clase. Cuatro tarjetas con texto e indicador de selección representan agenda, guía, mapa y carné. Cada selección ocupa una posición numerada. La persona puede deshacer la última acción o cambiar el orden.

| Ejercicio | Consigna                                            | Condición     |
| --------- | --------------------------------------------------- | ------------- |
| 1         | «Añade la guía».                                    | Una acción    |
| 2         | «Añade primero el mapa y después la agenda».        | Dos acciones  |
| 3         | «Añade el carné, luego la guía y al final el mapa». | Tres acciones |

**Controles y registro.** Mantener el vocabulario, el número de tarjetas y la disposición del tablero. Variar la cantidad de acciones. Registrar el intento, la selección ordenada al confirmar, los cambios de selección, ayudas, tiempo activo y omisiones. Verificar la coincidencia exacta con la instrucción versionada. Permitir confirmar cualquier orden de la longitud solicitada.

**Accesibilidad y límites.** Ofrecer lista de botones, descripción de posición y lectura de la consigna sin señalar los elementos esperados. Influyen la comprensión lectora, la familiaridad con las palabras y la destreza de entrada. El uso de lectores externos no se detecta.

## 2. Recuerda la secuencia

**Objetivo y fundamento.** Explorar el mantenimiento temporal y la reconstrucción del orden de elementos de estudio. [Ward y colaboradores (2010)](https://pubmed.ncbi.nlm.nih.gov/20804293/) investigaron la longitud de las listas y el orden de recuperación. [Wilhelm, Hildebrandt y Oberauer (2013)](https://pmc.ncbi.nlm.nih.gov/articles/PMC3721021/) describen la diversidad de tareas implicadas en la medición de la memoria de trabajo. Esta propuesta observa una parte concreta del proceso y no permite estimar la capacidad general de memoria de trabajo.

**Mecánica.** Observar una tira numerada de materiales para una sesión de estudio. Al pulsar «Ocultar y responder», desaparece el modelo y aparecen los mismos objetos en un banco de selección. Reconstruir la secuencia y confirmar. No se exige recordar nombres ni escribir.

| Ejercicio | Modelo de pilotaje            | Longitud |
| --------- | ----------------------------- | -------: |
| 1         | Libro → llave                 |        2 |
| 2         | Lápiz → libro → reloj         |        3 |
| 3         | Reloj → llave → libro → lápiz |        4 |

**Controles y registro.** La progresión 2, 3 y 4 permite comenzar por la relación mínima entre dos posiciones y añadir un elemento por vez, sin introducir distractores. Es una hipótesis de usabilidad. Mantener el estilo, el tamaño y la presentación simultánea. Fijar por versión la disposición del banco, independiente del orden correcto. Registrar longitud, modalidad, exposición activa, tiempo de reconstrucción, orden confirmado, ayudas, reinicios y omisiones. La coincidencia requiere conservar todas las posiciones.

**Accesibilidad y límites.** Con lector de pantalla, presentar una lista ordenada navegable. Al ocultarla, retirarla también del árbol de accesibilidad y trasladar el foco al inicio de la respuesta. Anunciar solo el orden elegido por el estudiante. La exploración secuencial, el tiempo de estudio libre y la repetición cambian la tarea. Analizar por separado esas condiciones. Una sola presentación por longitud no permite establecer un límite individual.

## 3. Encuentra el objetivo

**Objetivo y fundamento.** Observar la selección de un código de aula cuando hay alternativas parecidas. [Duncan y Humphreys (1989)](https://pubmed.ncbi.nlm.nih.gov/2756067/) describen la relación entre búsqueda visual y similitud de los estímulos. A diferencia de la tarea de figuras de Visual, aquí se mantiene un código de referencia y se manipula explícitamente la semejanza de las alternativas.

**Mecánica.** «Busca el aula B27». La referencia permanece visible. Elegir una de seis fichas y confirmar. Hay un solo objetivo. Se considera cercano un distractor que conserva dos de los tres caracteres en la misma posición. Los demás ejemplos cambian los tres caracteres.

| Ejercicio | Fichas en orden de lectura        | Distractores cercanos |
| --------- | --------------------------------- | --------------------: |
| 1         | A14 · B27 · C36 · D58 · E49 · F63 |                0 de 5 |
| 2         | B24 · D58 · A14 · E49 · B27 · C27 |                2 de 5 |
| 3         | C27 · B37 · B24 · B27 · F63 · B29 |                4 de 5 |

**Controles y registro.** Mantener seis fichas, longitud del código, tipografía y contraste. Variar la posición del objetivo para que no pueda elegirse siempre la misma casilla. Registrar identificación de la ficha, cambios previos, tiempo activo, ayudas, omisiones y presentación en cuadrícula o lista. Verificar únicamente el código elegido.

**Accesibilidad y límites.** Los botones se nombran por su código, sin revelar cuál es correcto. Permitir búsqueda lineal con teclado o lector y registrar el modo seleccionado en la aplicación. El cambio de modalidad, la agudeza visual, el reconocimiento de caracteres, la posición y la repetición del objetivo pueden influir. La similitud definida por caracteres es una aproximación de diseño, pendiente de comprobar perceptualmente.

## 4. Organiza los pasos

**Objetivo y fundamento.** Explorar la organización de acciones con dependencias explícitas. [Smith, Kurby y Bailey (2023)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10343716/) utilizaron una tarea de ordenación de pasos cotidianos para estudiar conocimiento de eventos. En U-Scan se indican las dependencias necesarias para evitar exigir conocimientos de un trámite universitario.

**Mecánica.** Ordenar tarjetas mezcladas bajo una regla visible y revisar la lista antes de confirmar. Las letras son identificadores internos del diseño. No se mostrarán como pistas del orden.

| Situación               | Tarjetas                                                        | Regla visible                                                                           |
| ----------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Entregar una tarea      | A abrir la entrega, B adjuntar el documento, C enviar           | «Abre la entrega antes de adjuntar el documento. Envíalo después de adjuntarlo».        |
| Reservar un espacio     | A abrir el formulario, B elegir sala, C elegir día, D confirmar | «Abre el formulario al inicio. Elige sala y día en cualquier orden antes de confirmar». |
| Preparar una exposición | A elegir tema, B crear diapositivas, C ensayar, D presentar     | «Elige el tema antes de crear las diapositivas. Ensaya con ellas antes de presentar».   |

**Controles y registro.** Se usan tres o cuatro pasos, reglas visibles, lenguaje sencillo y posiciones iniciales fijadas por versión. Registrar la permutación final, movimientos, intentos, ayudas, tiempo activo y omisiones. Comprobar que cada tarjeta aparece una vez y que se cumplen todas las precedencias. En la reserva se aceptan tanto A-B-C-D como A-C-B-D. Una contradicción con la regla es una respuesta registrable.

**Accesibilidad y límites.** Elegir una tarjeta y su destino o usar «Subir» y «Bajar». Conservar el foco en la tarjeta movida y anunciar su nueva posición. La longitud de las frases, las convenciones de uso y el número de movimientos afectan al tiempo. No se inferirá una dificultad de planificación a partir del resultado.

## Protocolo común de medición y reanudación

- **Intento.** Se abre al presentar el ejercicio por primera vez o reiniciarlo explícitamente. Una corrección, un reenvío HTTP y una doble pulsación no crean intentos nuevos. Registrar solo acciones discretas pertinentes y códigos del catálogo. Una única respuesta final por estímulo.
- **Tiempo.** Reutilizar `useResponseTimer` y `performance.now()`. En las actividades 1, 3 y 4 medir desde que la consigna y los controles estén listos hasta confirmar. En memoria, medir primero el intervalo visible del modelo y después el intervalo con controles de reconstrucción disponibles. Excluir red, diálogos de ayuda, pausa y pestaña oculta. Los milisegundos comunicados por el navegador son observaciones aproximadas.
- **Interrupción.** Ocultar el estímulo y suspender el reloj. En memoria, una pausa, salida o pérdida de visibilidad antes de confirmar cierra el intento como interrumpido. Ofrecer repetir el mismo estímulo desde el comienzo, marcado como reexposición, u omitirlo. No sumar tiempos de intentos distintos. La ayuda explica controles sin mostrar el modelo. Mostrarlo de nuevo implica reiniciar. En las demás actividades también se descarta la selección sin confirmar al abandonar el ejercicio. Tras recarga se recupera la posición confirmada y se reinicia el ejercicio pendiente.
- **Conectividad.** Si se pierde la confirmación, bloquear escrituras nuevas hasta reconciliar el estado. Nunca deducir una omisión de una desconexión. Si el cierre abrupto impide enviar la interrupción, señalar la recuperación de un intento abierto al volver, sin inventar hora ni duración. Excluir datos privados y respuestas de la caché del Service Worker.
- **Accesibilidad.** Objetivo WCAG 2.2 AA. Controles de 44 × 44 px como mínimo y foco visible de 3 px como criterios de U-Scan. Reflujo a 320 px CSS, etiquetas textuales, teclado y movimiento reducido. Seguir la [orientación W3C sobre alternativas al arrastre](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements). Registrar solo cambios conocidos que modifiquen la presentación. No detectar automáticamente el uso de tecnología asistiva ni comparar directamente modalidades distintas.
- **Interpretación.** El servidor registra la coincidencia de la respuesta y la revisión del ejercicio. Esta información no se usará para bloquear, puntuar, clasificar ni producir diagnósticos. Una omisión carece de coincidencia evaluable. Las ayudas y los tiempos no constituyen evidencia automática de dificultad.

## Implementación y persistencia

La ruta protegida `/recorrido/cognitiva` se carga bajo demanda desde «Mi recorrido». La carpeta `apps/pwa/src/features/screening/cognitive/` contiene los doce estímulos en `exercises.ts`, la presentación de la estación y la interacción por fases. Se reutilizan `StationPage`, `GuideNote`, `ActivityMeter`, `ActivityControls`, `useActivitySession`, `useInterruption` y `useResponseTimer`. El selector compartido `OrderedPicker` permite elegir, quitar y reordenar con teclado o toque. Los botones conservan su identificación al moverse.

La API expone `GET` y `POST /api/v1/journey/sessions/:sessionId/cognitive`. El módulo `apps/api/src/modules/screening/cognitive/` valida el comando y el plan con Zod. Exige una cuenta autorizada y consentimiento vigente. Las respuestas usan `Cache-Control: no-store`. Ante un fallo de confirmación se vuelve a consultar el plan. No se guardan respuestas pendientes en el dispositivo.

### Cambios SQL aplicados en Supabase

La migración se aplicó en una transacción después de `20261212000500_auditory_v1.sql`. Conserva las tablas, los índices y las políticas RLS. El backend utiliza la firma de la RPC generada a partir de Supabase.

- `activities` recibe cuatro filas con `version = 1`, tres estímulos y referencias `cognitive/v1/instructions`, `memory`, `target` y `steps`. Cualquier cambio del contenido, el orden inicial o las reglas exige una revisión nueva.
- La RPC `public.uscan_cognitive_v1(uuid,jsonb)` pertenece a `uscan_workflow`. Solo `authenticated` recibe permiso de ejecución entre los roles de cliente. El motor compartido `uscan.station_plan_v1` verifica propiedad, sesión abierta y consentimiento bajo bloqueo. El comando nulo consulta el plan.
- Las funciones privadas `cognitive_shape_v1`, `cognitive_orders_v1` y `cognitive_event_v1` validan la estructura, conservan las alternativas válidas y gestionan los intentos. Se amplían la restricción `interaction_events_check` y las funciones de disparador `apply_interaction` y `check_code`. Las actividades visuales y auditivas conservan sus propios formatos.
- Cada presentación crea un evento `present` o `restart` en la misma ejecución de `activity_runs`. Su UUID identifica el intento. Las operaciones posteriores deben indicar el intento actual. Una pausa o interrupción impide confirmar esa presentación tras reanudar. Una nueva presentación requiere una acción explícita. Los eventos `receipt` guardan una huella del comando para distinguir reenvíos y conflictos de clave.
- Solo una presentación nueva de memoria entrega el modelo. Se descarta al ocultarlo, pausar, interrumpir o salir. El servidor registra `exposure` en milisegundos antes de admitir la respuesta. El tiempo de reconstrucción queda en `responses.duration_ms`. Si se abandona una exposición antes de ocultarla, su duración queda desconocida. Los relojes se reinician por intento.
- La versión, el número de ejercicio y el banco publicado permiten recuperar la distribución de fichas. En atención, B27 ocupa las posiciones 2, 5 y 4. El directorio muestra dos columnas por debajo de 600 px y tres a partir de 600 px, o una en modo lineal. Se registra el ancho por categoría, la disposición, la ampliación y el contraste en la presentación y en eventos `presentation_mode`, incluidos cambios intermedios. Se conservan también las adaptaciones activas al responder.
- `responses.answer_code` contiene las posiciones iniciales elegidas desde 1 y separadas por puntos. La reserva admite `3.4.1.2` y `3.1.4.2`. Una repetición o una ficha fuera del banco se rechaza. Una respuesta posible que difiere de la consigna se guarda. `edits` conserva la cantidad de selecciones, eliminaciones y movimientos. `comparison` guarda únicamente la coincidencia interna. `last_event_no` delimita los eventos hasta confirmar. El plan devuelto omite la comparación y las respuestas.

## Verificaciones locales del 12 de diciembre de 2026

| Entorno                | Resultado observado                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL 17 temporal | Se instalaron las migraciones previas y la migración cognitiva. Se verificaron permisos de funciones, RLS e índices. Se rechazaron acceso ajeno, consentimiento retirado, cierre prematuro, respuesta anterior al fin de exposición, orden inválido, intento antiguo y reutilización de una clave con otro contenido. Dos envíos concurrentes idénticos conservaron una respuesta.                                           |
| Persistencia           | Las tres ejecuciones de prueba conservaron 12, 8 y 0 respuestas respectivamente. Se verificaron las dos secuencias de reserva y la persistencia de una respuesta diferente de la consigna. El cierre repetido devolvió el mismo plan. Ni la lectura del plan ni repetir la operación de presentación devolvieron de nuevo el modelo.                                                                                         |
| API y PWA móvil local  | Edge con emulación Pixel 5, Service Worker, Express, SDK y PostgreSQL real temporal. Se simularon Auth y el transporte PostgREST con identidad de ensayo. El acceso sin token devolvió 401 y la secuencia duplicada devolvió 400. Tras autenticación y consentimiento, se confirmaron 36 respuestas entre Visual, Auditiva y Cognitiva. Se recuperó el avance de 3 de 4 tras recargar, sin solicitudes API en Cache Storage. |
| Reloj controlado       | El primer intento registró 500 ms de exposición. Tras reiniciar se midieron 1000 ms de exposición y 250 ms de reconstrucción. Los 4000 ms con la ayuda abierta quedaron fuera de esta medición. Son valores sintéticos para verificar el reloj.                                                                                                                                                                              |
| Navegador              | 35 pruebas satisfactorias en Edge, incluidas 7 de Cognitiva. Se probaron teclado, foco, reordenación, contraste, ampliación, interrupción, reanudación, desconexión y consulta tras envío fallido. Axe no detectó infracciones en los estados analizados. Se comprobó el reflujo de Cognitiva a 320, 768 y 1280 px.                                                                                                          |
| Pruebas automatizadas  | Pasaron 15 pruebas de API y 32 de Vitest. Pasaron también las 4 pruebas de instalación, caché, arranque sin conexión y actualización de la PWA. `npm run check` completó formato, lint, tipos y compilación. El módulo diferido de Cognitiva ocupó 10,33 kB (4,16 kB con gzip).                                                                                                                                              |

### Reproducción

Desde la raíz, ejecutar `npm run check`, `npm test --workspace=@u-scan/api`, `npm test --workspace=@u-scan/pwa`, `npm run test:e2e --workspace=@u-scan/pwa` y `npm run test:pwa --workspace=@u-scan/pwa`. En Windows se utilizó `PLAYWRIGHT_CHANNEL=msedge`.

El siguiente ensayo utiliza PowerShell y requiere que `PG_BIN` indique el directorio de binarios de PostgreSQL 17. Se compila una copia con configuración de ensayo. El ejecutor inicia un clúster temporal local y no necesita credenciales de Supabase.

```powershell
$env:VITE_SUPABASE_URL='https://uscan-test.example.invalid'
$env:VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test_only'
$env:VITE_API_BASE_URL='/api'
npm exec --workspace=@u-scan/pwa -- vite build --outDir test-results/mobile-dist
node apps/api/tests/consent-concurrency.mjs $env:PG_BIN --activity-runs --auditory --cognitive --mobile
```

### Despliegue verificado en Supabase

El historial inicial de ocho versiones y el inventario del esquema coincidían con los archivos locales. Se guardó una copia lógica de U-Scan en `.backups/uscan-pre-20261212000600.sql`, fuera de Git. Incluye los datos de las 18 tablas y el historial. Excluye los servicios gestionados de Auth y Storage. Se comprobó el SHA-256 `2ce4b5de080b3f0f981b59f318de8cc06d33e14af287e40869bb1d063a9235fe` y se restauró la copia en PostgreSQL 17. Con esa copia y su manifiesto locales, añadir `--cognitive-snapshot` al comando de prueba permite repetir la restauración.

El ensayo transaccional remoto alcanzó nueve versiones y volvió a ocho tras la reversión. Luego se confirmó únicamente `20261212000600_cognitive_v1.sql` junto con su entrada de historial. El inventario posterior coincidió con la restauración ensayada. Se verificaron las nueve versiones, 18 tablas protegidas, 26 claves foráneas, 49 índices, 83 restricciones, 35 políticas, 22 disparadores de aplicación y 56 funciones. Las cuatro estaciones y las ocho actividades previas conservaron sus datos. El catálogo quedó con doce actividades.

El SDK rechazó el acceso anónimo a las tres estaciones y confirmó que el esquema privado sigue fuera de la API de datos. Para probar una identidad sin vinculación, la primera comprobación se detuvo con `25006` porque `my_student()` usa `FOR UPDATE`. Se repitió esa consulta en una transacción con reversión y se obtuvo la denegación esperada `42501`. El verificador de esquema incluye ahora Cognitiva. Los tipos regenerados describen 18 tablas, 26 relaciones y 29 RPC.

### Límites y próximos controles

En la comprobación remota había cero estudiantes vinculados, versiones de consentimiento efectivas, programas y periodos publicados. La prueba integral con una cuenta vinculada queda pendiente de disponer de esas condiciones. No se crearon cuentas ni se publicaron consentimientos. Durante la prueba con API simulada, Vite registró una conexión rechazada al puerto local 3000 al salir de una vista. La verificación con Express en ejecución y PostgreSQL temporal sí completó las tres estaciones. Una salida abrupta puede impedir el envío del evento de interrupción. Al volver, se comprueba el estado persistido y se exige reiniciar el intento pendiente u omitirlo.

Las pruebas automáticas no certifican conformidad WCAG. Quedan por realizar la revisión con lectores de pantalla, el ensayo en dispositivos físicos y el pilotaje con estudiantes. En el pilotaje se revisarán el vocabulario, las interpretaciones alternativas de las consignas, las modalidades de interacción, las tres condiciones por actividad y las longitudes 2, 3 y 4. No se calculan puntuaciones, diagnósticos, clasificaciones ni umbrales de riesgo.
