# Estación visual · subfase 9.5

## Alcance operativo

El 12 de diciembre de 2026 se desplegó primero `20261212000200_activity_runs.sql`. Las cuatro versiones anteriores coincidían con el historial y no había respuestas que requirieran mapeo. Se restauró la copia lógica de U-Scan en PostgreSQL 17 aislado. Se ensayó el despliegue con reversión y se comparó el inventario antes y después de confirmar los cambios.

| Objeto                     | Antes | Después |
| -------------------------- | ----: | ------: |
| Tablas con RLS             |    16 |      18 |
| Claves foráneas válidas    |    22 |      26 |
| Índices válidos            |    42 |      49 |
| Restricciones del esquema  |    66 |      83 |
| Políticas                  |    31 |      35 |
| Disparadores de aplicación |    16 |      22 |
| Estaciones                 |     4 |       4 |

La copia local `.backups/uscan-pre-20261212000200.sql` se excluye de Git. Su SHA-256 es `104c01e47b582939c45f2687947d0ecb960e5807e1dfb0c7b8fdc6683ca41971`. Solo se debe restaurar en una base vacía preparada con los roles y funciones básicas de Supabase. Ver [modelo de ejecución](../database/activity-runs.md).

### Despliegue de la estación visual y corrección de identidad

La [migración visual](../../supabase/migrations/20261212000300_visual_v1.sql) incorporó las cuatro revisiones, la validación de opciones y la función transaccional `public.uscan_visual_v1`. La primera verificación de consentimiento falló con `42501` al intentar acceder a `auth` desde el rol interno. El despliegue se detuvo hasta recibir autorización para corregirlo.

La [migración correctiva](../../supabase/migrations/20261212000400_workflow_identity.sql) lee el identificador de la solicitud que PostgREST establece tras validar el JWT. La función privada `uscan.request_user_id()` admite ambos formatos de claims y carece de parámetros. El rol `uscan_workflow` conserva sus restricciones sobre `auth`. Se actualizaron cinco funciones y la política `manage_activity`. Se comprobó la restauración previa, la simulación con reversión y el estado confirmado. Las siete versiones del historial remoto coinciden con el SQL local. El inventario final mantiene los recuentos de la columna «Después» y tiene 27 funciones públicas de la aplicación.

Las copias lógicas en `.backups/` contienen el esquema, los datos y el historial de U-Scan. Excluyen los servicios gestionados de Auth y Storage y quedan fuera de Git.

| Copia                          | SHA-256                                                            |
| ------------------------------ | ------------------------------------------------------------------ |
| `uscan-pre-20261212000300.sql` | `84f6ae64c4d5f29618d966610be06bc8eb89e6e4ae444b4ed960276d3b7d2ef6` |
| `uscan-pre-20261212000400.sql` | `443561a831f26b0b5c5cbbd9c3cca70a41f88c7d72541cbfd965600245223e2e` |

### Evidencia de integración

En Supabase, [la prueba transaccional](../../apps/api/tests/visual-rollback.mjs) ejecutó tres conexiones simultáneas con sujetos de ensayo distintos y rol `authenticated`. Se asignaron los claims dentro de cada transacción. La prueba incluyó decisión de consentimiento, inicio, planificación de cuatro actividades, lectura de progreso y cierre.

| Participación   | Respuestas | Eventos de adaptación | Avance al cerrar |
| --------------- | ---------: | --------------------: | ---------------: |
| Completa        |         12 |                    24 |              1/4 |
| Parcial         |          8 |                    16 |              1/4 |
| Omisión íntegra |          0 |                     0 |              1/4 |

Se verificaron reintentos idempotentes, rechazo de cambios incompatibles, pausas, interrupciones, reanudación, ayudas, consentimiento inválido y aislamiento entre titulares. Las transacciones se revirtieron y se comprobó que quedaron cero cuentas, perfiles y documentos de ensayo. La persistencia entre transacciones confirmadas y la competencia por la misma sesión se probaron en PostgreSQL 17 local, con ocho inicios simultáneos y una carrera entre pausa e interrupción.

La [prueba móvil integrada](../../apps/api/tests/visual-mobile.mjs) usó Edge con emulación táctil Pixel 5, la PWA compilada, el SDK, Express y PostgreSQL temporal. Un proveedor Auth simulado y un adaptador HTTP local sustituyeron los servicios remotos. Se confirmó el acceso, la aceptación de un texto de prueba, la práctica, la pausa con recarga, la ampliación, las doce respuestas y el avance 1/4 tras recargar. El Service Worker controlaba la página y su caché no contenía rutas de la API.

Quedan pendientes las pruebas físicas en Android e iOS, la revisión con lectores de pantalla, el pilotaje y un flujo completo con inicio de sesión real en un proyecto de ensayo. En el proyecto consultado no existen alumnos vinculados ni consentimientos publicados.

## Método de pilotaje

La estación simula interacciones académicas de lectura, búsqueda y selección. Los parámetros iniciales se someten a evaluación de usabilidad. Los doce ejercicios carecen de límites temporales, puntuaciones y umbrales clínicos. Tuki conserva su SVG original. Solo «Conoce la dinámica» ofrece corrección inmediata. Es repetible, opcional y sus interacciones no se envían al servidor.

| Actividad               | Instrucción y estímulos de la revisión 1                                                      | Consideraciones                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Encuentra el símbolo    | Comparar un modelo visible con cuatro opciones de contorno. Tres modelos geométricos          | Influyen la familiaridad con figuras y el control motor                          |
| Lee el aviso            | Extraer un dato explícito de cada aviso. Texto de 1,5, 1,25 y 1 rem                           | La lectura también depende del lenguaje, la comprensión y el tamaño configurado  |
| Distingue el mensaje    | Identificar tres servicios del campus sobre blanco con grises #383838, #595959 y #767676      | La iluminación, los reflejos y los ajustes de pantalla cambian la experiencia    |
| Encuentra la diferencia | Elegir una figura distinta entre cuatro. Se varía dirección, posición o disposición de líneas | La atención, la fatiga y las descripciones alternativas influyen en la respuesta |

Cada actividad contiene tres posiciones estables. El contrato `visual/v1/<código>` corresponde al archivo `visual/exercises.ts`. Si cambia el contenido, el orden de opciones o las condiciones de un estímulo deberá publicarse otra revisión. No se infiere ninguna condición clínica de los tiempos, elecciones u omisiones.

La elección de tareas se apoya en los antecedentes sobre [diferenciación de iconos](https://pubmed.ncbi.nlm.nih.gov/11218339/), [tamaño tipográfico](https://pubmed.ncbi.nlm.nih.gov/21828237/), [contraste](https://pubmed.ncbi.nlm.nih.gov/3660667/) y [similitud visual](https://pubmed.ncbi.nlm.nih.gov/2756067/). El [piloto de Chan y colaboradores](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2025.1484536/full) aporta contexto universitario. Los ejercicios de U-Scan necesitan validación propia.

## Recorrido e implementación

Desde «Mi recorrido», abre Visual en una sesión activa y selecciona «Continuar en la estación visual». La ruta `/recorrido/visual` comprueba la cuenta vinculada, el consentimiento y la entrada guardada. Permite elegir actividades en cualquier orden. La confirmación final requiere las cuatro actividades cerradas. Participación completa, parcial u omisión íntegra corresponden respectivamente a todos, algunos o ningún ejercicio respondido en ese plan cerrado.

- `apps/pwa/src/features/screening/shared/` contiene el temporizador, la gestión de actividad, las solicitudes, los controles y la barra de avance.
- `apps/pwa/src/features/screening/visual/` contiene la pantalla, práctica, ejercicios, figuras SVG y estilos. Usa GuideNote, TukiMascot, PageLayout, Dialog y Button.
- `apps/api/src/modules/screening/visual/` distribuye la validación Zod, el controlador, el servicio y el repositorio. Las rutas se registran en `journey.routes.ts`. Los contratos compartidos viven en `packages/shared/src/index.ts`.
- `GET /api/v1/journey/sessions/:sessionId/visual` consulta las cuatro actividades, estado, ejercicios resueltos u omitidos, número de respuestas y confirmación de cierre.
- `POST` en la misma ruta recibe una orden con UUID. Admite `start`, `resume`, `pause`, `interrupt`, `help`, `skip_item`, `skip`, `answer` y `finish`. La API valida identidad, vinculación y consentimiento. La operación SQL comprueba de nuevo propiedad, consentimiento, actividad, posición y estado bajo bloqueo. Un reintento de la misma respuesta usa el mismo UUID. Una segunda escritura contra una posición ya resuelta se rechaza.

## Observaciones y accesibilidad

El temporizador utiliza `performance.now()` en milisegundos y se suspende durante los diálogos, las esperas de red y la ocultación de la página. La medición corresponde al intervalo de interacción actual. Recargar o reanudar abre otro intervalo. El servidor conserva el orden y la hora de recepción. Se guarda la opción elegida, sin registrar cambios previos de selección. Se registran ayudas, omisiones, pausas e interrupciones confirmadas. El tamaño de ventana se registra por categoría al iniciar o reanudar. La ampliación, el contraste reforzado y la presentación lineal se comunican al confirmar cada respuesta. Las condiciones modificadas deben analizarse separadamente.

Hay navegación por teclado, nombres accesibles en las figuras, texto ampliable, foco en el cambio de ejercicio y omisión voluntaria. Los nombres alternativos pueden cambiar la tarea perceptiva. El uso de un lector de pantalla no se detecta automáticamente. El brillo, la distancia y la iluminación ambiental no se miden. No se guarda una cola privada sin conexión. Un cierre abrupto podría impedir el envío de una interrupción. Al volver se consulta el estado confirmado. El Service Worker sigue limitado a recursos estáticos.

## Compilación y pruebas de regresión

Vite incluía módulos de controles Ionic sin uso. El ajuste de `moduleSideEffects` se limita a los módulos de controles `@ionic/core/components/ion-*.js` de la versión instalada. Ionic React registra los controles utilizados. Al actualizar Ionic conviene verificar de nuevo el registro y la navegación en la compilación de producción. React y Supabase se empaquetan por separado. El límite de advertencia de Vite sigue en 500 kB.

| Medición de producción                                             |        Antes |    Después |
| ------------------------------------------------------------------ | -----------: | ---------: |
| Archivo JS principal                                               |  1.692,48 kB |  259,25 kB |
| JS inicial declarado en el HTML, incluidos los módulos precargados |  1.692,48 kB |  734,89 kB |
| Precarga estática de Workbox                                       | 1.778,60 KiB | 860,75 KiB |

La medición del HTML suma los tamaños sin comprimir y excluye los recursos descargados por el Service Worker. La página solicita el módulo visual de 14,65 kB al entrar en la ruta protegida mediante `React.lazy`. Workbox puede descargarlo antes como recurso estático. La prueba móvil verificó la carga diferida desde la página.

El 12 de diciembre de 2026 pasaron `npm run check`, 15 pruebas de API, 32 unitarias de PWA, 25 pruebas de navegador, 4 de PWA compilada y 54 comprobaciones del esquema de actividades en PGlite. Las pruebas de navegador cubren teclado, comprobaciones automáticas con axe, recuperación del progreso y participación. Las de producción cubren criterios de instalación en Chromium, caché, arranque sin conexión y actualizaciones.

## Reproducción de las comprobaciones

Desde la raíz, instala los motores temporales indicados en la [guía de PostgreSQL local](../database/phase-7.md) y usa un navegador compatible con Playwright.

```powershell
npm run check
npm run check:schema --workspace=@u-scan/api
npm test --workspace=@u-scan/api
npm test --workspace=@u-scan/pwa
node apps/api/tests/activity-runs.mjs (Join-Path $env:TEMP 'uscan-phase7-engine/node_modules/@electric-sql/pglite/dist/index.js')
node apps/api/tests/consent-concurrency.mjs (Join-Path $env:TEMP 'uscan-phase7-postgres/node_modules/@embedded-postgres/windows-x64/native/bin') --activity-runs
$env:PLAYWRIGHT_CHANNEL='msedge'
npm run test:e2e --workspace=@u-scan/pwa
npm run test:pwa --workspace=@u-scan/pwa
```

Playwright usa datos de ensayo y axe para las comprobaciones automáticas. Para reproducir el flujo móvil, ejecuta lo siguiente desde la raíz en una sesión de PowerShell de prueba después de compilar la API. Los valores de ensayo quedan limitados a esa sesión.

```powershell
$env:VITE_SUPABASE_URL='https://uscan-test.example.invalid'
$env:VITE_SUPABASE_PUBLISHABLE_KEY='sb_publishable_test_only'
$env:VITE_API_BASE_URL='/api'
npm exec --workspace=@u-scan/pwa -- vite build --outDir test-results/mobile-dist
node apps/api/tests/consent-concurrency.mjs (Join-Path $env:TEMP 'uscan-phase7-postgres/node_modules/@embedded-postgres/windows-x64/native/bin') --activity-runs --mobile
```

La opción adicional `--workflow-snapshot` restaura la copia local previa a la corrección en un clúster desechable antes de repetir la prueba. Sin ella, se utilizan las migraciones locales. La prueba remota con reversión se mantiene fuera de los comandos de verificación rutinarios porque requiere acceso de escritura.
