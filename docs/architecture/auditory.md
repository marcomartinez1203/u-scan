# Estación auditiva · Subfase 9.6

## Alcance y método

El documento académico _Proyecto de Grado, Formato II_ de Marco Martínez y Camilo Reyes describe la comprensión auditiva y usa como ejemplo seguir una instrucción en un entorno ruidoso. No fija una batería de ejercicios. Esta primera versión explora situaciones cotidianas con sonido limpio. Se deja la incorporación de ruido de fondo para una revisión metodológica que contemple el entorno y los equipos disponibles.

Desde **Mi recorrido → Auditiva**, el estudiante puede ajustar el volumen, comprobar si se siente cómodo, practicar o entrar en cualquiera de las cuatro actividades. Puede omitir sin reproducir y volver al recorrido. No hay límite de tiempo, diagnóstico, puntuación ni clasificación. El contenido y la cantidad de ejercicios se proponen para pilotaje.

| Actividad             | Revisión   | Ejercicios                                                                | Opciones por ejercicio |
| --------------------- | ---------- | ------------------------------------------------------------------------- | ---------------------: |
| Identifica el sonido  | `everyday` | Tres escenas sonoras sintetizadas de la vida diaria                       |                      3 |
| Distingue los sonidos | `pairs`    | Tres pares con pausa para comparar si suenan igual o diferente            |                      2 |
| Escucha el mensaje    | `messages` | Avisos sobre el aula, el acceso al laboratorio y el horario de biblioteca |                      3 |
| Sigue la secuencia    | `sequence` | Tres órdenes de golpes y campanas                                         |                      3 |

La práctica «Conoce la dinámica» tiene su propio audio y una variante de lectura para familiarizarse con los controles sin escuchar. Solo la práctica ofrece retroalimentación y queda fuera del registro. Los textos explican cómo participar sin dar la solución del ejercicio. La alternativa de lectura no se interpreta como una medición de escucha. Se admite la omisión voluntaria por ejercicio o actividad.

## Recursos y accesibilidad

Los 14 archivos WAV mono de 22.050 Hz y 16 bits incluyen comprobación, práctica y 12 estímulos. El [generador](../../apps/pwa/scripts/generate-auditory.mjs) sintetiza las señales y los tres avisos escritos para U-Scan. La voz `es-419` procede de eSpeak NG mediante `@echogarden/espeak-ng-emscripten@0.3.5` (GPL-3.0), utilizado como herramienta local. La aplicación distribuye los WAV y no necesita instalar el motor de síntesis. Los identificadores y el orden de opciones de [exercises.ts](../../apps/pwa/src/features/screening/auditory/exercises.ts) son parte del contrato de la revisión 1. Cambiar los estímulos publicados requiere otra versión.

El reproductor solicita la precarga del estímulo actual y solo reproduce tras una acción explícita. Comienza al 30 %, permite ajustar el nivel, pausa al ocultarse la página y detiene el audio anterior al desmontarse o activar otro reproductor. El volumen del dispositivo puede prevalecer. La amplitud digital se limita al generar los archivos, sin calibración acústica ni equivalencia entre dispositivos. No se solicita acceso al micrófono ni se guardan grabaciones.

Los controles tienen objetivos de al menos 44 × 44 px, foco de 3 px y etiquetas de texto. La tira de progreso decorativa no codifica el contenido. Se reutilizan Tuki, la guía, las preferencias de presentación lineal y los controles de ayuda, pausa y omisión. La ampliación y el contraste se registran al confirmar la respuesta. Las instrucciones de audio pueden competir con la voz de un lector de pantalla. Se permite repetir a voluntad.

## Integración y datos

- La ruta protegida `/recorrido/auditiva` se carga bajo demanda. `StationPage` comparte con Visual la comprobación de cuenta, consentimiento y recorrido, el menú, la recuperación y el cierre. También se reutilizan `useActivitySession`, `useInterruption`, `useResponseTimer`, `activity-api`, `ActivityControls` y `ActivityMeter`.
- `GET /api/v1/journey/sessions/:sessionId/auditory` devuelve el plan y el avance confirmado. `POST` en la misma ruta recibe una operación con UUID. El módulo [auditory](../../apps/api/src/modules/screening/auditory/) usa el control de acceso y la validación Zod comunes. El servicio exige consentimiento vigente. Los errores de servicio presentan una opción de reconsulta. Se conserva la política de caché de la PWA y se excluyen los datos de la API.
- La primera reproducción **completa** por estímulo envía `listen` al recibir `ended`. El servidor clasifica las siguientes como `replay`. Reintentar el mismo UUID no suma reproducciones. Recuperar un audio pausado antes de su final no cuenta como repetición. Son eventos comunicados por el cliente y no demuestran que una persona haya oído el sonido.
- La medición comienza al habilitar las opciones tras el final del audio y la confirmación de la escucha. Se acumulan los milisegundos activos hasta pulsar **Confirmar respuesta**. El tiempo de reproducción, las repeticiones, las esperas de red, los diálogos y la ocultación quedan fuera. Pausar la actividad o recargar abre un nuevo intervalo al retomar. La última posición confirmada permanece en el servidor. Un cierre abrupto puede impedir que llegue el evento de interrupción.
- El cierre exige las cuatro actividades resueltas u omitidas. Se distingue participación completa, parcial y omisión íntegra a partir del número de respuestas guardadas. Cada cierre suma una estación al avance, independientemente de la participación.

### Despliegue en Supabase

El 12 de diciembre de 2026 se aplicó únicamente la [migración auditiva v1](../../supabase/migrations/20261212000500_auditory_v1.sql). Se compararon las siete versiones previas con los archivos locales y el inventario de Visual. Se preservaron los identificadores originales de las cuatro estaciones y de las cuatro actividades visuales.

La copia lógica `.backups/uscan-pre-20261212000500.sql`, excluida de Git, conserva el esquema de U-Scan, los datos y el historial. Excluye los servicios gestionados de Auth y Storage. Se verificó su SHA-256 `7ec5410213d0cf300b6ca44883fe79ba371cb8b4f783659c5d0b7848f105cc19` y se restauró en PostgreSQL 17 local. El ensayo remoto se revirtió antes del despliegue. Se verificó la coincidencia del inventario con el ensayo local antes y después de confirmar la transacción. Las ocho versiones del historial coinciden con los scripts del repositorio.

1. Registra cuatro filas en `activities` con `spec_ref = auditory/v1/<código>` y tres estímulos. Reutiliza `activity_runs`, `interaction_events` y `responses`, con sus índices, claves y políticas RLS.
2. Sustituye la restricción de eventos por otra que mantiene las reglas anteriores y admite `listen` y `replay` con índice de estímulo. Actualiza `apply_interaction` y `check_code` para limitar el uso de los eventos y opciones a la revisión correspondiente.
3. Extrae la lógica de la operación visual en la función privada `uscan.station_plan_v1`. La RPC visual conserva firma, propietario y permisos. La nueva `public.uscan_auditory_v1(uuid,jsonb)` usa el mismo motor. Cada RPC fija su estación. Solo `authenticated` recibe ejecución pública y el rol interno conserva la comprobación de titularidad, consentimiento, sesión abierta y bloqueo. Se exige una escucha registrada antes de responder. Las omisiones permanecen disponibles.
4. Los tipos de la API se regeneraron desde el catálogo remoto y el repositorio usa directamente el contrato de `uscan_auditory_v1`. Hay 28 RPC públicas de U-Scan, ocho actividades, 18 tablas con RLS, 26 claves foráneas, 49 índices, 83 restricciones, 35 políticas y 22 disparadores de aplicación.

### Verificación remota

Se probaron tres transacciones simultáneas por estación en PostgreSQL de Supabase con el rol `authenticated`, identidades sintéticas y claims de ensayo. Se confirmó la decisión de consentimiento en cada transacción, se comprobó el cierre y se volvió a consultar el avance. Al finalizar se revirtieron todas las transacciones. Se verificó que no quedaron cuentas, estudiantes ni documentos de ensayo.

| Participación   | Respuestas en Auditiva | Repeticiones en Auditiva | Respuestas en Visual |
| --------------- | ---------------------: | -----------------------: | -------------------: |
| Completa        |                     12 |                        4 |                   12 |
| Parcial         |                      8 |                        3 |                    8 |
| Omisión íntegra |                      0 |                        0 |                    0 |

Los ensayos verificaron idempotencia, solicitud de ayuda, pausa, interrupción, reanudación, adaptaciones, aislamiento y retirada de autorización. Cada escenario cerró una estación. Las pruebas de solicitudes simultáneas sobre el mismo estímulo se hicieron en el clúster local. El SDK real rechazó la llamada anónima a ambas operaciones. El proyecto sigue sin estudiantes vinculados ni consentimientos publicados. La prueba integral con inicio de sesión utilizó Auth simulado en el entorno local.

## Informe del ensayo local del 12 de diciembre de 2026

| Participación   | Respuestas persistidas | Primeras reproducciones completas | Repeticiones completas | Adaptaciones registradas |
| --------------- | ---------------------: | --------------------------------: | ---------------------: | -----------------------: |
| Completa        |                     12 |                                12 |                      4 |                       12 |
| Parcial         |                      8 |                                 8 |                      2 |                        8 |
| Omisión íntegra |                      0 |                                 0 |                      0 |                        0 |

Los números corresponden a casos sintéticos de [integración SQL](../../apps/api/tests/auditory-integration.mjs). Cada caso volvió a consultar el estado confirmado. Se comprobaron duplicados con igual UUID, escrituras rivales para el mismo estímulo, interrupción, reanudación, cierre repetido, rechazo de opciones ajenas, ausencia de escucha, acceso de otro titular y retirada de consentimiento. Las conexiones concurrentes simulan dos dispositivos.

La PWA compilada en Edge completó el flujo de ensayo desde ingreso y consentimiento hasta cerrar Visual y Auditiva. El recorrido conservó **2 de 4** al recargar, con 24 respuestas totales. En la segunda estación se confirmaron 12 escuchas, 4 repeticiones, una ayuda y una ampliación. El servidor rechazó solicitudes sin sesión y opciones inválidas. El Service Worker no almacenó rutas de API.

Las [pruebas en Chromium, Firefox y WebKit](../../apps/pwa/tests/auditory.spec.ts) pasaron en los tres motores. Se reprodujo audio real y se verificaron teclado, volumen, pausa, repetición, alternativa sin sonido, omisión, error de decodificación, reflujo a 320 px y comprobaciones automáticas con axe. Con reloj controlado, los intervalos de 135 y 215 ms produjeron 350 ms en la respuesta. Se excluyeron la reproducción inicial, la repetición y la ayuda. La simulación comprueba el cálculo de intervalos, no la latencia física del dispositivo.

Faltan el pilotaje académico, la revisión de inteligibilidad y reconocimiento de los sonidos, las pruebas en equipos Android e iOS físicos y con lectores de pantalla reales. Los tres motores de escritorio no acreditan conformidad completa con WCAG. Los WAV se cargan bajo demanda. El seguimiento de actividades requiere conexión, autenticación y consentimiento vigente.

## Reproducción de pruebas

Desde la raíz, con las dependencias del proyecto, Edge y el [PostgreSQL temporal](../database/phase-7.md) disponibles, ejecutar en una sesión PowerShell de ensayo. Los valores Vite son locales y se usan solo para esta compilación.

```powershell
npm run check
npm test --workspace=@u-scan/api
npm test --workspace=@u-scan/pwa
npm exec --workspace=@u-scan/pwa -- playwright install chromium firefox webkit
npm exec --workspace=@u-scan/pwa -- playwright test --config playwright.audio.config.ts
$env:PLAYWRIGHT_CHANNEL='msedge'
npm run test:e2e --workspace=@u-scan/pwa
npm run test:pwa --workspace=@u-scan/pwa
$env:VITE_SUPABASE_URL='https://uscan-test.example.invalid'
$env:VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test_only'
$env:VITE_API_BASE_URL='/api'
npm exec --workspace=@u-scan/pwa -- vite build --outDir test-results/mobile-dist
node apps/api/tests/consent-concurrency.mjs (Join-Path $env:TEMP 'uscan-phase7-postgres/node_modules/@embedded-postgres/windows-x64/native/bin') --activity-runs --auditory --mobile
```

La prueba SQL puede ejecutarse sin `--mobile`. Cuando se dispone de la copia local y del inventario anterior de Visual, añadir `--auditory-snapshot` prueba también la restauración en el clúster temporal. El script `apps/api/tests/visual-rollback.mjs` utiliza la base configurada y admite `--auditory` para probar la segunda estación. Sus transacciones con escritura temporal quedan fuera de la rutina local. El flujo móvil usa emulación de Pixel 5, el SDK, un proveedor Auth de ensayo, un adaptador HTTP local, Express y PostgreSQL 17. Los datos de prueba permanecen en el entorno temporal. El cierre de otras estaciones que usa la prueba histórica de recorrido es independiente del flujo móvil y no constituye una implementación de esas estaciones.
