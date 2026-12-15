# Inventario de regresión de U-Scan

**10.1 · 14 de diciembre de 2026 · Revisión `35e34c395e4410f161aab1c8d73086e6caf7b51b`.** [Informe](final-audit.md) · [Trazabilidad por funcionalidad](traceability-matrix.md) · [Plan pendiente](validation-plan.md)

Se conciliaron los títulos emitidos por los cuatro ejecutores con las declaraciones de los archivos fuente. Cada fila representa un caso aprobado en esta ejecución. El enlace lleva a la declaración del caso, aunque genere varias entradas. El número de fila del ejecutor puede cambiar con el paralelismo. Los identificadores de este inventario siguen el archivo y la línea, con variantes ordenadas dentro del grupo.

| Suite                                  | Archivos | Declaraciones | Casos aprobados | Variantes adicionales | Fallidos | Omitidos |
| -------------------------------------- | -------: | ------------: | --------------: | --------------------: | -------: | -------: |
| API · Node.js                          |        6 |            21 |              27 |                     6 |        0 |        0 |
| UT · Vitest                            |        2 |            14 |              32 |                    18 |        0 |        0 |
| UI · Playwright con Vite               |       12 |            44 |              53 |                     9 |        0 |        0 |
| SW · Playwright sobre producción local |        1 |             4 |               4 |                     0 |        0 |        0 |
| **Total**                              |   **21** |        **83** |         **116** |                **33** |    **0** |    **0** |

## Cómo se evitó el doble conteo

La clave de conciliación es archivo, línea de declaración y título completo con parámetro. Se obtuvieron **116 claves únicas y 116 títulos únicos**. También se agruparon por archivo y línea para distinguir las 83 declaraciones de sus variantes. El número de casos no mide requisitos independientes ni porcentaje de cobertura de código.

- **API** agrupa siete respuestas de error en una declaración, con seis variantes adicionales. Los servidores de ensayo del SDK sustituyen los servicios externos.
- **UT** incluye cinco grupos parametrizados de 8, 6, 2, 2 y 5 entradas. Aportan 18 variantes adicionales. Los ejemplos de URL se describen por su condición para evitar copiar cadenas con apariencia de credencial.
- **UI** añade ocho variantes de ancho en cuatro grupos de tres y una por las dos formas de cierre. Los bucles internos que comprueban varios anchos o ejercicios dentro de un mismo caso cuentan una vez.
- **SW** comprueba el artefacto compilado. [La configuración general](../../apps/pwa/playwright.config.ts) excluye `pwa.spec.ts` y [la configuración de producción](../../apps/pwa/playwright.pwa.config.ts) solo incluye ese archivo.
- Las comprobaciones SQL, la compilación, las aserciones de axe, los pasos internos y la repetición diagnóstica de cuatro casos no suman filas. Los cruces de un caso con otros módulos en la matriz tampoco aumentan el total.

El módulo indica el objetivo principal. Se asignan las pruebas de reconstrucción y consolidación al motor 9.9 aunque empleen datos de una estación. En conjunto hay **63 casos de los doce módulos y 53 transversales**. Los prefijos de las pruebas son distintos de los códigos de los indicadores.

## API · Node.js

| ID     | Módulo | Tipo       | Funcionalidad comprobada                                                                                | Fuente                                                                  |
| ------ | ------ | ---------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| API-01 | API    | Unidad     | valida la configuración antes de escuchar                                                               | [api.test.mjs L19](../../apps/api/tests/api.test.mjs#L19)               |
| API-02 | API    | HTTP       | health devuelve el contrato, un identificador propio y las cabeceras                                    | [api.test.mjs L32](../../apps/api/tests/api.test.mjs#L32)               |
| API-03 | API    | HTTP       | acepta el preflight del frontend                                                                        | [api.test.mjs L45](../../apps/api/tests/api.test.mjs#L45)               |
| API-04 | 9.1    | HTTP + SDK | el catálogo propaga el token de cada solicitud al RPC de Supabase                                       | [api.test.mjs L55](../../apps/api/tests/api.test.mjs#L55)               |
| API-05 | API    | HTTP       | origen rechazado                                                                                        | [api.test.mjs L157](../../apps/api/tests/api.test.mjs#L157)             |
| API-06 | API    | HTTP       | ruta sin versión                                                                                        | [api.test.mjs L157](../../apps/api/tests/api.test.mjs#L157)             |
| API-07 | 9.1    | HTTP       | catálogo sin sesión                                                                                     | [api.test.mjs L157](../../apps/api/tests/api.test.mjs#L157)             |
| API-08 | API    | HTTP       | consulta inválida                                                                                       | [api.test.mjs L157](../../apps/api/tests/api.test.mjs#L157)             |
| API-09 | API    | HTTP       | JSON mal formado                                                                                        | [api.test.mjs L157](../../apps/api/tests/api.test.mjs#L157)             |
| API-10 | API    | HTTP       | límite JSON                                                                                             | [api.test.mjs L157](../../apps/api/tests/api.test.mjs#L157)             |
| API-11 | API    | HTTP       | formato no admitido                                                                                     | [api.test.mjs L157](../../apps/api/tests/api.test.mjs#L157)             |
| API-12 | API    | Unidad     | un error inesperado produce 500 con mensaje público                                                     | [api.test.mjs L168](../../apps/api/tests/api.test.mjs#L168)             |
| API-13 | 9.3    | HTTP + SDK | decisiones por finalidad, historial y acceso con el JWT del titular                                     | [consents.mjs L11](../../apps/api/tests/consents.mjs#L11)               |
| API-14 | 9.9    | Unidad     | Vista completa, cero ms observado, orden independiente de entrega y revisión cerrada                    | [indicators.mjs L42](../../apps/api/tests/indicators.mjs#L42)           |
| API-15 | 9.9    | Unidad     | Una ayuda, la adaptación y la omisión afectan solo al estímulo y corte correspondientes                 | [indicators.mjs L67](../../apps/api/tests/indicators.mjs#L67)           |
| API-16 | 9.9    | Unidad     | Omisión total, interrupción sin respuesta y falta de datos conservan causas distintas                   | [indicators.mjs L87](../../apps/api/tests/indicators.mjs#L87)           |
| API-17 | 9.9    | Unidad     | Corte imposible, respuesta duplicada y contradicción con omisión se distinguen de una opción válida     | [indicators.mjs L102](../../apps/api/tests/indicators.mjs#L102)         |
| API-18 | 9.9    | Unidad     | La duración auditiva excluye la reproducción y las escuchas repetidas quedan separadas                  | [indicators.mjs L117](../../apps/api/tests/indicators.mjs#L117)         |
| API-19 | 9.9    | Unidad     | Memoria exige una exposición del intento vigente y distingue reexposición de reconstrucción             | [indicators.mjs L130](../../apps/api/tests/indicators.mjs#L130)         |
| API-20 | 9.9    | Unidad     | Ambos órdenes de la reserva se conservan como respuestas sin emitir coincidencia                        | [indicators.mjs L151](../../apps/api/tests/indicators.mjs#L151)         |
| API-21 | 9.9    | Unidad     | El campus admite rutas alternativas, detecta transiciones imposibles y evita sumar tiempos superpuestos | [indicators.mjs L164](../../apps/api/tests/indicators.mjs#L164)         |
| API-22 | 9.9    | Unidad     | Un corte durante una pausa es inconsistente y una duración sin elección queda sin respuesta             | [indicators.mjs L183](../../apps/api/tests/indicators.mjs#L183)         |
| API-23 | 9.9    | Unidad     | Consolidación de 12 posiciones en orden canónico y rechazo de mezcla de recorridos                      | [indicators.mjs L195](../../apps/api/tests/indicators.mjs#L195)         |
| API-24 | 9.4    | HTTP + SDK | Recorrido · consentimiento, sesiones, progreso y transiciones                                           | [journey.mjs L11](../../apps/api/tests/journey.mjs#L11)                 |
| API-25 | 9.10   | Unidad     | El resumen descarta conteos desconocidos y rechaza conflictos y versiones fuera del catálogo            | [results.mjs L21](../../apps/api/tests/results.mjs#L21)                 |
| API-26 | 9.10   | HTTP + SDK | La API comprueba titular y recibo al entregar el historial y limita el detalle a una estación           | [results.mjs L31](../../apps/api/tests/results.mjs#L31)                 |
| API-27 | 9.2    | HTTP + SDK | contrato HTTP del perfil propio con el SDK y un proveedor local                                         | [student-profile.mjs L10](../../apps/api/tests/student-profile.mjs#L10) |

## Entorno y transporte · Vitest

| ID    | Módulo       | Tipo   | Funcionalidad comprobada                                                    | Fuente                                                                    |
| ----- | ------------ | ------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| UT-01 | Entorno      | Unidad | rechaza material privado o una configuración parcial antes de compilar      | [environment.test.ts L5](../../apps/pwa/tests/environment.test.ts#L5)     |
| UT-02 | Entorno      | Unidad | permite iniciar sin archivos privados de entorno                            | [environment.test.ts L17](../../apps/pwa/tests/environment.test.ts#L17)   |
| UT-03 | Entorno      | Unidad | normaliza una URL HTTP y convierte el tiempo de espera                      | [environment.test.ts L21](../../apps/pwa/tests/environment.test.ts#L21)   |
| UT-04 | Entorno      | Unidad | Rechazo de URL base · esquema no HTTP                                       | [environment.test.ts L30](../../apps/pwa/tests/environment.test.ts#L30)   |
| UT-05 | Entorno      | Unidad | Rechazo de URL base · origen relativo al protocolo                          | [environment.test.ts L30](../../apps/pwa/tests/environment.test.ts#L30)   |
| UT-06 | Entorno      | Unidad | Rechazo de URL base · barra invertida inicial                               | [environment.test.ts L30](../../apps/pwa/tests/environment.test.ts#L30)   |
| UT-07 | Entorno      | Unidad | Rechazo de URL base · credenciales incrustadas                              | [environment.test.ts L30](../../apps/pwa/tests/environment.test.ts#L30)   |
| UT-08 | Entorno      | Unidad | Rechazo de URL base · consulta en la URL                                    | [environment.test.ts L30](../../apps/pwa/tests/environment.test.ts#L30)   |
| UT-09 | Entorno      | Unidad | Rechazo de URL base · fragmento                                             | [environment.test.ts L30](../../apps/pwa/tests/environment.test.ts#L30)   |
| UT-10 | Entorno      | Unidad | Rechazo de URL base · texto sin formato de URL                              | [environment.test.ts L30](../../apps/pwa/tests/environment.test.ts#L30)   |
| UT-11 | Entorno      | Unidad | Rechazo de URL base · espacio en la ruta                                    | [environment.test.ts L30](../../apps/pwa/tests/environment.test.ts#L30)   |
| UT-12 | Entorno      | Unidad | rechaza el timeout 0                                                        | [environment.test.ts L43](../../apps/pwa/tests/environment.test.ts#L43)   |
| UT-13 | Entorno      | Unidad | rechaza el timeout -1                                                       | [environment.test.ts L43](../../apps/pwa/tests/environment.test.ts#L43)   |
| UT-14 | Entorno      | Unidad | rechaza el timeout Infinity                                                 | [environment.test.ts L43](../../apps/pwa/tests/environment.test.ts#L43)   |
| UT-15 | Entorno      | Unidad | rechaza el timeout NaN                                                      | [environment.test.ts L43](../../apps/pwa/tests/environment.test.ts#L43)   |
| UT-16 | Entorno      | Unidad | rechaza el timeout 1.5                                                      | [environment.test.ts L43](../../apps/pwa/tests/environment.test.ts#L43)   |
| UT-17 | Entorno      | Unidad | rechaza el timeout 120001                                                   | [environment.test.ts L43](../../apps/pwa/tests/environment.test.ts#L43)   |
| UT-18 | Cliente HTTP | Unidad | envía JSON sin credenciales ni caché y devuelve datos sin asumir un esquema | [http-client.test.ts L9](../../apps/pwa/tests/http-client.test.ts#L9)     |
| UT-19 | Cliente HTTP | Unidad | acepta una respuesta vacía con estado 204                                   | [http-client.test.ts L29](../../apps/pwa/tests/http-client.test.ts#L29)   |
| UT-20 | Cliente HTTP | Unidad | acepta una respuesta vacía con estado 200                                   | [http-client.test.ts L29](../../apps/pwa/tests/http-client.test.ts#L29)   |
| UT-21 | Cliente HTTP | Unidad | distingue errores HTTP sin exponer mensajes del servidor                    | [http-client.test.ts L34](../../apps/pwa/tests/http-client.test.ts#L34)   |
| UT-22 | Cliente HTTP | Unidad | detecta una respuesta inválida text/html                                    | [http-client.test.ts L46](../../apps/pwa/tests/http-client.test.ts#L46)   |
| UT-23 | Cliente HTTP | Unidad | detecta una respuesta inválida application/json                             | [http-client.test.ts L46](../../apps/pwa/tests/http-client.test.ts#L46)   |
| UT-24 | Cliente HTTP | Unidad | distingue fallos de red                                                     | [http-client.test.ts L57](../../apps/pwa/tests/http-client.test.ts#L57)   |
| UT-25 | Cliente HTTP | Unidad | cancela al superar el tiempo de espera                                      | [http-client.test.ts L62](../../apps/pwa/tests/http-client.test.ts#L62)   |
| UT-26 | Cliente HTTP | Unidad | propaga una cancelación solicitada por quien llama                          | [http-client.test.ts L79](../../apps/pwa/tests/http-client.test.ts#L79)   |
| UT-27 | Cliente HTTP | Unidad | Ruta fuera de la base · directorio superior                                 | [http-client.test.ts L95](../../apps/pwa/tests/http-client.test.ts#L95)   |
| UT-28 | Cliente HTTP | Unidad | Ruta fuera de la base · directorio superior codificado                      | [http-client.test.ts L95](../../apps/pwa/tests/http-client.test.ts#L95)   |
| UT-29 | Cliente HTTP | Unidad | Ruta fuera de la base · origen relativo al protocolo                        | [http-client.test.ts L95](../../apps/pwa/tests/http-client.test.ts#L95)   |
| UT-30 | Cliente HTTP | Unidad | Ruta fuera de la base · URL absoluta                                        | [http-client.test.ts L95](../../apps/pwa/tests/http-client.test.ts#L95)   |
| UT-31 | Cliente HTTP | Unidad | Ruta fuera de la base · ruta absoluta                                       | [http-client.test.ts L95](../../apps/pwa/tests/http-client.test.ts#L95)   |
| UT-32 | Cliente HTTP | Unidad | rechaza cuerpos GET antes de llamar a la red                                | [http-client.test.ts L108](../../apps/pwa/tests/http-client.test.ts#L108) |

## Interfaz · Playwright en Edge

| ID    | Módulo   | Tipo      | Funcionalidad comprobada                                                                    | Fuente                                                                          |
| ----- | -------- | --------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| UI-01 | 9.6      | Navegador | audio real, teclado, repetición y tiempo activo desde el final                              | [auditory.spec.ts L10](../../apps/pwa/tests/auditory.spec.ts#L10)               |
| UI-02 | 9.6      | Navegador | fallo de reproducción y omisión íntegra sin sonido                                          | [auditory.spec.ts L78](../../apps/pwa/tests/auditory.spec.ts#L78)               |
| UI-03 | 9.6      | Navegador | práctica privada cuando falta la RPC, sin escrituras                                        | [auditory.spec.ts L97](../../apps/pwa/tests/auditory.spec.ts#L97)               |
| UI-04 | 9.1      | Navegador | acceso protegido, ingreso, restauración y salida                                            | [auth.spec.ts L10](../../apps/pwa/tests/auth.spec.ts#L10)                       |
| UI-05 | 9.1      | Navegador | registro y confirmación PKCE sin matrícula automática                                       | [auth.spec.ts L31](../../apps/pwa/tests/auth.spec.ts#L31)                       |
| UI-06 | 9.1      | Navegador | recuperación, cambio de contraseña y enlace inválido                                        | [auth.spec.ts L48](../../apps/pwa/tests/auth.spec.ts#L48)                       |
| UI-07 | 9.1      | Navegador | renueva una sesión vencida y deniega el acceso si falla la renovación                       | [auth.spec.ts L73](../../apps/pwa/tests/auth.spec.ts#L73)                       |
| UI-08 | 9.1      | Navegador | una cuenta de Bienestar recibe sus permisos, sin acceso al recorrido estudiantil            | [auth.spec.ts L88](../../apps/pwa/tests/auth.spec.ts#L88)                       |
| UI-09 | 9.1      | Navegador | suspende el recorrido sin conexión y revalida el acceso al reconectar                       | [auth.spec.ts L102](../../apps/pwa/tests/auth.spec.ts#L102)                     |
| UI-10 | 9.1      | Navegador | los formularios públicos mantienen accesibilidad y se recuperan al volver la conexión       | [auth.spec.ts L116](../../apps/pwa/tests/auth.spec.ts#L116)                     |
| UI-11 | 9.7      | Navegador | Práctica opcional por teclado, correcciones y foco sin persistencia                         | [cognitive.spec.ts L10](../../apps/pwa/tests/cognitive.spec.ts#L10)             |
| UI-12 | 9.7      | Navegador | Memoria separa exposición y reconstrucción, excluye la ayuda y registra el reinicio         | [cognitive.spec.ts L31](../../apps/pwa/tests/cognitive.spec.ts#L31)             |
| UI-13 | 9.7      | Navegador | Salir, pausar y recargar no recuperan la secuencia sin otro intento                         | [cognitive.spec.ts L90](../../apps/pwa/tests/cognitive.spec.ts#L90)             |
| UI-14 | 9.7      | Navegador | Instrucciones visibles, directorio versionado y omisión parcial                             | [cognitive.spec.ts L118](../../apps/pwa/tests/cognitive.spec.ts#L118)           |
| UI-15 | 9.7      | Navegador | Sin plan confirmado se permite practicar y no se envían respuestas                          | [cognitive.spec.ts L149](../../apps/pwa/tests/cognitive.spec.ts#L149)           |
| UI-16 | 9.7      | Navegador | Al desconectar se retira el modelo y se recupera el intento sin omitir ni responder         | [cognitive.spec.ts L157](../../apps/pwa/tests/cognitive.spec.ts#L157)           |
| UI-17 | 9.7      | Navegador | Una respuesta cuya confirmación se pierde se reconcilia antes de continuar                  | [cognitive.spec.ts L174](../../apps/pwa/tests/cognitive.spec.ts#L174)           |
| UI-18 | 9.3      | Navegador | dos decisiones independientes, confirmación, historial y retirada                           | [consents.spec.ts L6](../../apps/pwa/tests/consents.spec.ts#L6)                 |
| UI-19 | 9.3      | Navegador | borradores de solo lectura, reflujo y accesibilidad de la decisión                          | [consents.spec.ts L85](../../apps/pwa/tests/consents.spec.ts#L85)               |
| UI-20 | Interfaz | Navegador | bienvenida, teclado, diálogo de instrucciones e historial                                   | [frontend.spec.ts L18](../../apps/pwa/tests/frontend.spec.ts#L18)               |
| UI-21 | Interfaz | Navegador | mapa y lista comparten cuatro nodos libres y accesibles                                     | [frontend.spec.ts L51](../../apps/pwa/tests/frontend.spec.ts#L51)               |
| UI-22 | Interfaz | Navegador | accesibilidad y disposición a 320 px                                                        | [frontend.spec.ts L79](../../apps/pwa/tests/frontend.spec.ts#L79)               |
| UI-23 | Interfaz | Navegador | accesibilidad y disposición a 768 px                                                        | [frontend.spec.ts L79](../../apps/pwa/tests/frontend.spec.ts#L79)               |
| UI-24 | Interfaz | Navegador | accesibilidad y disposición a 1440 px                                                       | [frontend.spec.ts L79](../../apps/pwa/tests/frontend.spec.ts#L79)               |
| UI-25 | Interfaz | Navegador | movimiento reducido, modo oscuro y colores forzados                                         | [frontend.spec.ts L104](../../apps/pwa/tests/frontend.spec.ts#L104)             |
| UI-26 | Interfaz | Navegador | las rutas auxiliares y el retorno a bienvenida siguen disponibles                           | [frontend.spec.ts L121](../../apps/pwa/tests/frontend.spec.ts#L121)             |
| UI-27 | 9.12     | Navegador | Sin rol institucional la ruta directa vuelve a la cuenta                                    | [institutional.spec.ts L68](../../apps/pwa/tests/institutional.spec.ts#L68)     |
| UI-28 | 9.12     | Navegador | Coordinación, filtros y asignación a 320 px                                                 | [institutional.spec.ts L75](../../apps/pwa/tests/institutional.spec.ts#L75)     |
| UI-29 | 9.12     | Navegador | Coordinación, filtros y asignación a 768 px                                                 | [institutional.spec.ts L75](../../apps/pwa/tests/institutional.spec.ts#L75)     |
| UI-30 | 9.12     | Navegador | Coordinación, filtros y asignación a 1280 px                                                | [institutional.spec.ts L75](../../apps/pwa/tests/institutional.spec.ts#L75)     |
| UI-31 | 9.12     | Navegador | Doble rol, cambio de ámbito, retorno y texto al 200 %                                       | [institutional.spec.ts L110](../../apps/pwa/tests/institutional.spec.ts#L110)   |
| UI-32 | 9.12     | Navegador | Profesional, ficha vinculada, actuación y cierre                                            | [institutional.spec.ts L140](../../apps/pwa/tests/institutional.spec.ts#L140)   |
| UI-33 | 9.12     | Navegador | Se oculta la ficha al perder permisos o conexión                                            | [institutional.spec.ts L158](../../apps/pwa/tests/institutional.spec.ts#L158)   |
| UI-34 | 9.4      | Navegador | recorrido confirmado por el servidor, pausa, segundo dispositivo y retirada                 | [journey.spec.ts L7](../../apps/pwa/tests/journey.spec.ts#L7)                   |
| UI-35 | 9.4      | Navegador | avance y cierre confirmado por el servidor · finish                                         | [journey.spec.ts L105](../../apps/pwa/tests/journey.spec.ts#L105)               |
| UI-36 | 9.4      | Navegador | avance y cierre confirmado por el servidor · stop                                           | [journey.spec.ts L105](../../apps/pwa/tests/journey.spec.ts#L105)               |
| UI-37 | 9.10     | Navegador | La orientación es pública y no consulta datos del recorrido                                 | [results.spec.ts L31](../../apps/pwa/tests/results.spec.ts#L31)                 |
| UI-38 | 9.10     | Navegador | Cierre, consulta, navegación accesible y retirada a 320 px                                  | [results.spec.ts L44](../../apps/pwa/tests/results.spec.ts#L44)                 |
| UI-39 | 9.10     | Navegador | Cierre, consulta, navegación accesible y retirada a 768 px                                  | [results.spec.ts L44](../../apps/pwa/tests/results.spec.ts#L44)                 |
| UI-40 | 9.10     | Navegador | Cierre, consulta, navegación accesible y retirada a 1280 px                                 | [results.spec.ts L44](../../apps/pwa/tests/results.spec.ts#L44)                 |
| UI-41 | 9.2      | Navegador | identificación, actualización y privacidad al perder conexión                               | [student-profile.spec.ts L6](../../apps/pwa/tests/student-profile.spec.ts#L6)   |
| UI-42 | 9.2      | Navegador | catálogos vacíos, reintento y perfil institucional de solo lectura                          | [student-profile.spec.ts L81](../../apps/pwa/tests/student-profile.spec.ts#L81) |
| UI-43 | 9.11     | Navegador | Apoyo público y retorno al catálogo tras ingresar                                           | [support.spec.ts L26](../../apps/pwa/tests/support.spec.ts#L26)                 |
| UI-44 | 9.11     | Navegador | Catálogo vacío y desconexión                                                                | [support.spec.ts L35](../../apps/pwa/tests/support.spec.ts#L35)                 |
| UI-45 | 9.11     | Navegador | Apoyo voluntario, historial y cancelación a 320 px                                          | [support.spec.ts L46](../../apps/pwa/tests/support.spec.ts#L46)                 |
| UI-46 | 9.11     | Navegador | Apoyo voluntario, historial y cancelación a 768 px                                          | [support.spec.ts L46](../../apps/pwa/tests/support.spec.ts#L46)                 |
| UI-47 | 9.11     | Navegador | Apoyo voluntario, historial y cancelación a 1280 px                                         | [support.spec.ts L46](../../apps/pwa/tests/support.spec.ts#L46)                 |
| UI-48 | 9.8      | Navegador | Campus de práctica accesible a 320 px, rutas alternativas y campos privados                 | [technological.spec.ts L5](../../apps/pwa/tests/technological.spec.ts#L5)       |
| UI-49 | 9.8      | Navegador | La pérdida de red conserva el ejercicio pendiente y las preferencias del campus son locales | [technological.spec.ts L44](../../apps/pwa/tests/technological.spec.ts#L44)     |
| UI-50 | 9.5      | Navegador | pérdida de confirmación, relectura y participación parcial                                  | [visual.spec.ts L6](../../apps/pwa/tests/visual.spec.ts#L6)                     |
| UI-51 | 9.5      | Navegador | práctica local sin enviar respuestas cuando el servidor no está disponible                  | [visual.spec.ts L34](../../apps/pwa/tests/visual.spec.ts#L34)                   |
| UI-52 | 9.5      | Navegador | doce ejercicios visuales, teclado, ayuda, pausas, adaptaciones y recuperación               | [visual.spec.ts L47](../../apps/pwa/tests/visual.spec.ts#L47)                   |
| UI-53 | 9.5      | Navegador | omitir todas las actividades requiere confirmación y conserva la participación diferenciada | [visual.spec.ts L99](../../apps/pwa/tests/visual.spec.ts#L99)                   |

## Instalación y Service Worker · Playwright en Edge

| ID    | Módulo | Tipo          | Funcionalidad comprobada                                                       | Fuente                                                    |
| ----- | ------ | ------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------- |
| SW-01 | PWA    | PWA compilada | manifest, iconos y criterios de instalación de Chromium                        | [pwa.spec.ts L21](../../apps/pwa/tests/pwa.spec.ts#L21)   |
| SW-02 | PWA    | PWA compilada | precarga solo recursos estáticos y no guarda solicitudes API ni rutas privadas | [pwa.spec.ts L76](../../apps/pwa/tests/pwa.spec.ts#L76)   |
| SW-03 | PWA    | PWA compilada | arranca offline, cambia de ruta y recupera la conexión sin errores             | [pwa.spec.ts L169](../../apps/pwa/tests/pwa.spec.ts#L169) |
| SW-04 | PWA    | PWA compilada | una versión nueva espera autorización y se activa al aceptar la actualización  | [pwa.spec.ts L214](../../apps/pwa/tests/pwa.spec.ts#L214) |
