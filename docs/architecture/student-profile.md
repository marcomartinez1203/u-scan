# Identificación y perfil del estudiante

Desde **Mi cuenta → Mi perfil estudiantil** se consultan el correo de la cuenta, el estado de vinculación y los datos de ingreso. Una cuenta confirmada puede elegir un programa y un periodo publicados por la Universidad y actualizar su declaración mientras la vinculación esté pendiente. Ambas selecciones son obligatorias para guardar. Si un catálogo está vacío, la pantalla indica cuál hace falta y permite volver a consultarlo.

## Datos y permisos

| Fuente                                      | Datos y responsabilidad                                                                                                                                                                                                           |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase Auth                               | Identifica al titular y mantiene su correo. La PWA muestra el correo de la sesión.                                                                                                                                                |
| `uscan.programs` y `uscan.academic_periods` | Proporcionan los identificadores y las etiquetas de las opciones institucionales.                                                                                                                                                 |
| `uscan.student_declarations`                | Guarda la declaración pendiente. La clave primaria `user_id` se obtiene de `auth.uid()` y referencia Auth. `program_id` y `entry_period_id` son claves foráneas obligatorias. La eliminación de la cuenta elimina su declaración. |
| `uscan.students`                            | Mantiene el vínculo que otorga el acceso estudiantil. Si existe, el perfil muestra los datos institucionales en modo lectura.                                                                                                     |

La tabla de declaraciones es la única tabla nueva. Una fila en `students` ya concedía acceso al recorrido en la subfase 9.1. Separar los dos registros permite recibir información autodeclarada sin conceder esa autorización. El estado se deriva de la existencia de la fila institucional. La Universidad conserva el aprovisionamiento del vínculo. Las APIs de esta subfase carecen de operaciones para aprobarlo o cambiar roles. La identificación tampoco recoge nombres, apellidos, código estudiantil ni resultados de tamizaje.

RLS limita la declaración a la cuenta titular mientras carezca de perfil institucional. Los permisos de columna permiten escribir únicamente programa y periodo. Las funciones públicas usan `SECURITY INVOKER` y el JWT de la solicitud. La clave primaria detecta altas duplicadas incluso entre solicitudes simultáneas. Las claves foráneas impiden guardar opciones inexistentes. [Migración](../../supabase/migrations/20261211000100_student_identification.sql) · [RLS en Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security)

## Contrato HTTP

Las cuatro operaciones requieren una cuenta autenticada con correo confirmado. La respuesta lleva `Cache-Control: no-store`. Las consultas de perfil usan siempre la identidad de la sesión.

| Método y ruta                          | Solicitud y respuesta                                                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /api/v1/student-profile/me`       | Devuelve `binding` (`pending` o `linked`) y `academic`. Devuelve `academic: null` antes de la primera declaración.                         |
| `POST /api/v1/student-profile/me`      | Recibe exactamente `programId` y `entryPeriodId` como UUID. Crea la declaración y responde 201. Una segunda alta devuelve 409.             |
| `PUT /api/v1/student-profile/me`       | Reemplaza esas dos selecciones de la declaración propia. Devuelve 200, 404 si falta la declaración y 403 si los datos son institucionales. |
| `GET /api/v1/student-profile/catalogs` | Devuelve los programas con identificador, código y nombre, y los periodos con identificador y código.                                      |

Un cuerpo inválido devuelve 400 y una referencia académica inexistente devuelve 422. Las respuestas de error y los registros de Express omiten los valores personales del cuerpo. En producción el servidor web debe servir la entrada de la PWA para las rutas de navegación `/perfil` y `/identificacion`. El formulario utiliza memoria de React y vuelve a consultar al recuperar la conexión.

## Verificación y archivos

Desde la raíz, ejecuta `npm test --workspace=@u-scan/api`, `npm run test:e2e --workspace=@u-scan/pwa`, `npm run test:pwa --workspace=@u-scan/pwa` y `npm run check`. En Windows puedes seleccionar Edge con `$env:PLAYWRIGHT_CHANNEL='msedge'`. El ensayo relacional reutiliza el [motor efímero y el comando de la fase 7](../database/phase-7.md). Para comprobar Supabase real en modo de lectura ejecuta `npm run check:schema --workspace=@u-scan/api`.

| Área          | Archivos creados o actualizados en esta subfase                                                                                                                                                                                                                                                                                                       |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API           | Nuevos módulos `profile.routes.ts`, `profile.controller.ts`, `profile.service.ts`, `profile.repository.ts` y `profile.schema.ts` en `apps/api/src/modules/student-profile/`. Actualizados `src/app.ts`, `src/types/database.generated.ts`, `package.json` y los scripts `migrate-schema.mjs`, `check-schema.mjs` y `generate-db-types.mjs` de la API. |
| Base de datos | Nueva migración `supabase/migrations/20261211000100_student_identification.sql`.                                                                                                                                                                                                                                                                      |
| Contratos     | Actualizados `packages/shared/src/index.ts` y `packages/shared/package.json` para que los dos clientes de tipos accedan al contrato desde una instalación limpia.                                                                                                                                                                                     |
| PWA           | Nuevos `StudentProfilePage.tsx`, `profile-api.ts` y `profile.css` en `apps/pwa/src/features/student-profile/`. Actualizados `AppRoutes.tsx`, `AccountPage.tsx` y `AuthForm.tsx`.                                                                                                                                                                      |
| Pruebas       | Nuevos `apps/api/tests/student-profile.mjs` y `apps/pwa/tests/student-profile.spec.ts`. Actualizados `apps/api/tests/relational-model.mjs` y `apps/pwa/tests/pwa.spec.ts`.                                                                                                                                                                            |
| Documentación | Nueva guía de perfil y enlaces en `README.md` y `docs/database/relational-model.md`.                                                                                                                                                                                                                                                                  |
