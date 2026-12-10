# Implementación del modelo relacional

La migración `20261209000000_relational_model.sql` crea las 15 tablas en `uscan` y registra su versión en el historial de Supabase. El catálogo inicial contiene únicamente las dimensiones visual, auditiva, cognitiva y tecnológica. Los programas, periodos, textos de consentimiento, actividades, indicadores y apoyos requieren contenido institucional aprobado. [Modelo, diagrama y diccionario](relational-model.md) · [Migración](../../supabase/migrations/20261209000000_relational_model.sql)

## Acceso desde el backend

`GET /api/v1/stations` recibe un token Bearer de Supabase Auth. El repositorio invoca `public.uscan_station_catalog()` con un cliente de la solicitud. PostgREST verifica el token y PostgreSQL aplica RLS. El recurso devuelve el código, identificador y nombre de las estaciones. Un intento sin sesión recibe HTTP 401. Los datos del tamizaje permanecen en el esquema privado.

Las operaciones de lectura personal se ejecutan con los derechos del solicitante. Las escrituras controladas obtienen la identidad de `auth.uid()`. El rol interno `uscan_workflow` carece de inicio de sesión y de `BYPASSRLS`. Solo las funciones autorizadas lo utilizan. El inventario de remisiones proyecta los campos de asignación y apoyo. La operación de contacto devuelve el identificador institucional vinculado a Auth exclusivamente al profesional asignado mientras hay consentimiento vigente.

El rol interno `uscan_results` queda sin miembros y solo puede invocar la emisión controlada. La validación de códigos discretos y de resultados permanece cerrada hasta incorporar una definición académica versionada mediante una nueva migración. La API de esta fase expone exclusivamente el catálogo de estaciones y el estado del proceso.

## Comprobaciones del despliegue

| Entorno                                   | Comprobación                                                                                                                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| PostgreSQL aislado                        | 43 aserciones sobre claves, unicidad, vigencia y revocación, cierre, reintentos, cruce de estaciones y de titulares, lecturas propias y ajenas, funciones institucionales, contacto y retirada de rol. Las pruebas usan identificadores de contexto y revierten sus registros. |
| PostgreSQL 17.12 local con dos conexiones | La apertura esperó el bloqueo de una revocación en curso y fue rechazada después de confirmarla. El conteo final fue de cero sesiones y cero cuentas Auth.                                                                                                                     |
| Supabase PostgreSQL 17.12                 | 15 tablas con RLS, 19 claves foráneas validadas, cuatro dimensiones, cero tablas de aplicación legibles por `anon` y cero tablas con escritura directa para `authenticated`.                                                                                                   |
| SDK del backend y Data API reales         | La llamada al catálogo sin sesión fue rechazada. La solicitud al esquema privado devolvió `PGRST106`. El catálogo completo se verificó mediante un contexto SQL autenticado transitorio. Queda pendiente la prueba HTTP positiva con una sesión real de estudiante.            |

## Repetición

Desde la raíz:

```sh
npm run check:schema --workspace=@u-scan/api
npm run db:types --workspace=@u-scan/api
npm test --workspace=@u-scan/api
```

La comprobación remota usa TLS y una transacción de solo lectura. El generador consulta el catálogo y produce las formas de fila, inserción y actualización, las relaciones y las firmas de los RPC de la API. [Tipos generados](../../apps/api/src/types/database.generated.ts)

Para repetir las pruebas aisladas en Windows con las mismas herramientas, desde la raíz:

```powershell
$pglite = Join-Path $env:TEMP 'uscan-phase7-engine'
npm install --prefix $pglite --no-save --no-package-lock --ignore-scripts @electric-sql/pglite@0.6.3
node apps/api/tests/relational-model.mjs (Join-Path $pglite 'node_modules/@electric-sql/pglite/dist/index.js')
$pgTools = Join-Path $env:TEMP 'uscan-phase7-postgres'
npm install --prefix $pgTools --no-save --no-package-lock --ignore-scripts @embedded-postgres/windows-x64@17.12.0-beta.19
node apps/api/tests/consent-concurrency.mjs (Join-Path $pgTools 'node_modules/@embedded-postgres/windows-x64/native/bin')
```

Para inspeccionar el estado de esta migración desde `apps/api`, ejecutar `node --env-file=.env scripts/migrate-schema.mjs`. En un proyecto nuevo, `--dry-run` ensaya el DDL en una transacción que se revierte. `--apply` verifica colisiones, aplica el archivo y registra la versión atómicamente. Si ya está registrada, verifica la coincidencia con el archivo. Los cambios posteriores requieren otra migración.
