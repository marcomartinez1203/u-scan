# U-Scan · Auditoría final de la subfase 10.1

**14 de diciembre de 2026 · Seccional Aguachica · Código auditado `35e34c395e4410f161aab1c8d73086e6caf7b51b`**

**Resultado técnico.** Pasaron los 116 casos de las cuatro suites. Compilaron los tres paquetes y el esquema de Supabase coincide con el repositorio. Quedan dos observaciones de la ejecución técnica, una de aislamiento de pruebas y otra de dependencias de desarrollo. La disponibilidad para un pilotaje con usuarios sigue condicionada a la configuración institucional, la revisión de accesos y las verificaciones manuales y metodológicas.

- [Inventario de 116 casos con enlaces a las declaraciones](test-inventory.md)
- [Doce módulos y cinco objetivos específicos](traceability-matrix.md)
- [Plan acotado para 10.2, 10.3 y 10.4](validation-plan.md)

El alcance de 10.1 comprende regresión, revisión de configuración y consolidación de evidencia XP. Se usaron datos sintéticos en las pruebas y consultas de solo lectura a metadatos, historial y conteos de configuración del proyecto alojado. No se consultaron expedientes de estudiantes. No se publicaron aplicaciones, documentos ni catálogos, ni se efectuaron cambios en Supabase.

## Regresión actual

| Ejecución                               |   Resultado | Qué permite afirmar                                                                                                                            |
| --------------------------------------- | ----------: | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js · API                           |       27/27 | Reglas unitarias, contratos HTTP y SDK con proveedores locales de ensayo.                                                                      |
| Vitest · PWA                            |       32/32 | 17 casos del entorno público y 15 del cliente HTTP.                                                                                            |
| Playwright · Edge con Vite              |       53/53 | Flujos de interfaz, roles, teclado, axe, reflujo, desconexión y recuperación con respuestas controladas. Se observó tráfico residual al proxy. |
| Playwright · Edge con compilación local |         4/4 | Manifest, criterios de instalación de Chromium, caché estática, desconexión y actualización del Service Worker.                                |
| **Total**                               | **116/116** | **0 fallos y 0 omisiones. 83 declaraciones en 21 archivos y 33 variantes adicionales.**                                                        |

El recuento se concilió por versión del código, archivo, línea y título expandido. No se hallaron duplicados. Una variante de dispositivo o entrada es una ejecución diferenciada del mismo comportamiento. Los ensayos de SQL, las verificaciones de compilación y las repeticiones diagnósticas quedan fuera del denominador. La matriz distingue las funcionalidades con verificaciones automáticas de las que aún exigen observación de usuarios.

### Ejecución reproducible

Desde la raíz, con las dependencias instaladas y Edge disponible en Windows. Los comandos de prueba de la API y de producción de la PWA ya incluyen sus compilaciones. La suite de interfaz inicia el servidor local con la configuración sintética de Playwright. La suite de producción utiliza la vista previa local.

```powershell
npm.cmd run build -w @u-scan/shared
npm.cmd test -w @u-scan/api
npm.cmd test -w @u-scan/pwa -- --reporter=verbose
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm.cmd run test:e2e -w @u-scan/pwa
npm.cmd run test:pwa -w @u-scan/pwa
npm.cmd run typecheck
npm.cmd run lint
npm.cmd ls --depth=0 --workspaces --include-workspace-root
npm.cmd audit --json
npm.cmd audit --omit=dev --json
```

## Hallazgos y límites

### 1. Aislamiento incompleto de las pruebas de interrupción

Durante los 53 casos de navegador, Vite registró cuatro errores `ECONNREFUSED` al reenviar peticiones a `127.0.0.1:3000`. Tres pertenecían a Cognitiva y uno a Tecnológica. La [configuración del navegador](../../apps/pwa/playwright.config.ts) inicia Vite y las [pruebas de estaciones](../../apps/pwa/tests/station-fixture.ts) interceptan las rutas de la sesión sintética.

Se repitieron únicamente UI-13, UI-16, UI-17 y UI-49 con un trabajador y un receptor HTTP temporal local que respondía 503. Los cuatro pasaron. Se observó una petición POST de Cognitiva con acción `interrupt` fuera del simulador. La repetición no permite atribuir las otras tres peticiones originales a esa misma acción. El manejador de [interrupción](../../apps/pwa/src/features/screening/shared/useActivitySession.ts) y el cierre de la vista son puntos a revisar.

**Impacto.** La suite puede pasar sin comprobar la entrega de la última interrupción. No se confirmó pérdida de respuestas. Para I3, comparar la última revisión persistida con el estado recuperado y distinguir el cierre de la página de un fallo del entorno de pruebas. Mantener el proxy de ensayo aislado de cualquier API con datos reales. No se modificaron los casos ni la aplicación.

### 2. Avisos moderados de npm

El informe completo de `npm audit` terminó con código 1 y señaló cuatro paquetes de severidad moderada en la cadena de construcción `vite-plugin-pwa@2.0.0 → workbox-build@7.4.1 → glob@11.1.0 → minimatch@10.2.6`. Informó cero entradas altas o críticas. El informe con `--omit=dev` terminó con código 0 y cero avisos. Los hallazgos de los dos paquetes superiores se propagan desde sus dependencias.

Referencias devueltas por npm para [glob, cancelación](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [glob, exclusiones](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g), [minimatch, consumo de recursos](https://github.com/advisories/GHSA-g3hv-75wg-m249) y [minimatch, escape](https://github.com/advisories/GHSA-c859-jr93-m5j4). Antes de publicar, evaluar una resolución compatible y repetir la compilación y SW-01–04 si se cambia la cadena. npm propone un cambio mayor a una versión anterior del plugin. No se aplicó ninguna actualización automática.

### 3. Condiciones que limitan la verificación

- En el corte remoto se encontraron **0 programas, 0 periodos académicos, 0 versiones de consentimiento efectivas, 0 asignaciones de roles institucionales, 0 opciones de apoyo habilitadas y 0 códigos de actuación activos**. Estos valores describen la configuración de la instancia. No representan la oferta ni la población de la Universidad. Impiden completar allí el flujo previsto con perfiles habilitados.
- El registro de cuenta y la declaración de programa y periodo no acreditan matrícula. La vinculación y las etiquetas profesionales dependen de una fuente institucional. El panel cubre el ámbito operativo autorizado. Reportes académicos, exportaciones y resultados individuales siguen restringidos.
- El motor [0.1.0](../../apps/api/src/modules/screening/indicators/definitions.ts) usa una [metodología 0.1 experimental](../../apps/api/src/modules/screening/indicators/keys.v1.json) con revisión técnica, 16 definiciones y 48 posiciones. `comparisonAuthorized` sigue en `false` y la [publicación](../../apps/api/src/modules/results/results.service.ts) en `not_enabled`. Se presenta participación. No se ha probado la capacidad de identificar barreras en estudiantes ni se han establecido diagnósticos o umbrales.
- Como medida prioritaria de custodia, confirmar fuera del repositorio la rotación de la credencial de base de datos compartida previamente durante la configuración. Esta revisión no permite dar por acreditada su sustitución. No se incluyó su valor en las evidencias ni se cambió la credencial.

## Revisión técnica y privacidad

| Componente      | Comprobación de este corte                                                                                                                                                                                                                                                                                                                                                 |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entorno         | Node.js 24.14.0 y npm 11.9.0 dentro de los rangos de [la raíz](../../package.json). Los manifiestos coinciden con sus entradas del lockfile. `npm ls` finalizó sin errores.                                                                                                                                                                                                |
| Tipos y lint    | TypeScript 6.0.3 pasó en API, PWA y shared, incluidas las configuraciones de Vite y pruebas. ESLint 10.16.0 pasó con cero advertencias permitidas.                                                                                                                                                                                                                         |
| Compilación     | Shared y API compilaron con TypeScript. Vite 8.4.2 generó la PWA y el Service Worker con 48 entradas de precaché. El archivo JS de entrada midió 240,54 kB y 72,01 kB con gzip.                                                                                                                                                                                            |
| Identidad y API | [Autorización](../../apps/api/src/modules/auth/account-access.ts) verifica el token y consulta permisos efectivos. [Express](../../apps/api/src/app.ts) usa Helmet, orígenes explícitos y JSON limitado a 16 kB. [El registro](../../apps/api/src/middlewares/request-log.ts) omite cuerpo, URL y cabeceras de autorización. Las respuestas llevan `no-store`.             |
| Cliente y caché | [El entorno](../../apps/pwa/src/config/environment.ts) limita las variables públicas y acepta la clave publicable. El [Service Worker](../../apps/pwa/vite.config.ts) solo precarga recursos estáticos y carece de caché dinámica. SW-02 inspeccionó Cache Storage. La sesión del SDK utiliza almacenamiento local del navegador, distinto de la caché del Service Worker. |
| Artefactos      | Git solo contiene ejemplos entre los archivos de entorno revisados. En 42 archivos de texto compilados no se detectaron URI de PostgreSQL, claves privadas PEM ni claves de servidor con el prefijo buscado. El SDK contenía el prefijo literal sin valor. Es una comprobación por patrones, de alcance limitado.                                                          |

## PostgreSQL, Supabase y RLS

**Comprobación actual.** Se usó el [cliente PostgreSQL del proyecto](../../apps/api/scripts/schema-db.mjs) con verificación TLS y transacciones de solo lectura. La primera consulta confirmó `transaction_read_only = on` y PostgreSQL 17.12. Se compararon los archivos de [migraciones](../../supabase/migrations/) ordenados por versión con los nombres y sentencias de `supabase_migrations.schema_migrations`. Se comparó el SHA-256 de cada texto tras normalizar CRLF a LF. Coincidieron **15 de 15** hasta `20261214000300`.

El [inventario de esquema](../../apps/api/scripts/activity-schema.mjs) coincidió con la referencia guardada al [desplegar 9.12](../architecture/institutional.md). El manifiesto local de referencia permanece fuera de Git. No hubo índices rotos, restricciones sin validar ni disparadores deshabilitados.

| Control               | Resultado de solo lectura                                                                                                                                                                                                                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Estructura            | 21 tablas protegidas de 21, 34 claves foráneas incluidas entre 121 restricciones, 59 índices y 40 políticas RLS.                                                                                                                                                                                                     |
| Catálogos             | 4 estaciones, 16 actividades y 16 definiciones de indicadores.                                                                                                                                                                                                                                                       |
| Acceso anónimo        | Sin privilegios de lectura o escritura comprobados en tablas de aplicación y sin ejecución de las 36 funciones públicas `uscan_*`.                                                                                                                                                                                   |
| Rol autenticado       | Ejecución concedida en 29 funciones y revocada en las 7 anteriores. No se concede borrado directo de tablas. Ejecutar una función no da acceso automático a los casos.                                                                                                                                               |
| Escritura de clientes | La única concesión por columna para insertar o actualizar afecta a `student_declarations.program_id` y `entry_period_id`. La [política own_pending](../../supabase/migrations/20261211000100_student_identification.sql) exige titularidad y ausencia de vínculo institucional. No permite cambiar rol ni identidad. |
| Datos restringidos    | `indicator_calculations` e `institutional_audit` tienen RLS forzada y carecen de permisos de lectura y escritura directa para `authenticated`.                                                                                                                                                                       |

**Evidencia XP reutilizada.** Se conservaron los ensayos de aislamiento, concurrencia, reintentos, retirada del consentimiento y restauración ya referidos en la matriz. En 9.12 se validaron cinco rechazos SQL por falta de permisos y ambas RPC del panel devolvieron HTTP 401 al SDK sin sesión. Esas pruebas pertenecen al despliegue previo. La comprobación actual de metadatos no sustituye la operación completa con cuentas autorizadas.

## Cierre

10.1 queda documentada. No se detectaron regresiones bloqueantes en las suites ejecutadas. Las observaciones del proxy y de npm quedan abiertas. La verificación con cuentas, equipos físicos y ayudas técnicas sigue pendiente de autorización para 10.2. El pilotaje y el dictamen de objetivos corresponden a 10.3 y 10.4.
