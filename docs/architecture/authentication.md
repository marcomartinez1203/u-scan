# Autenticación y autorización de U-Scan

## Acceso

| Persona                                   | Rutas y permisos                                                                                                                    |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Visitante                                 | Bienvenida, ajustes de accesibilidad, ingreso, registro y recuperación.                                                             |
| Cuenta activa sin vinculación             | Cuenta propia y cierre de sesión. La Universidad gestiona la vinculación desde un proceso institucional independiente.              |
| Estudiante vinculado                      | Cuenta propia, recorrido y catálogo de estaciones a través de Express.                                                              |
| Personal de acompañamiento o coordinación | Cuenta propia con sus responsabilidades institucionales. El acceso estudiantil requiere además una vinculación en `uscan.students`. |

La aplicación envía el correo y la contraseña directamente a Supabase Auth. El registro recibe únicamente el correo y la contraseña. El registro inicia una sesión directamente. Para restablecer la contraseña, el usuario abre el enlace en el mismo navegador y origen donde inició la solicitud. La ruta `/auth/confirmar` intercambia el código de un solo uso mediante PKCE y limpia la URL. El SDK restaura la sesión desde el almacenamiento local del navegador y renueva los tokens. Cerrar sesión termina la sesión en ese navegador. [Contraseñas y correo](https://supabase.com/docs/guides/auth/passwords) · [Flujo PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow)

Express comprueba cada token con `auth.getUser`, rechaza las sesiones anónimas y llama a `uscan_my_access()` con el mismo token. El RPC calcula tres indicadores a partir de `auth.uid()`, las tablas existentes y sus políticas RLS. El formulario y los metadatos editables de Auth carecen de autoridad para asignar roles. El endpoint `GET /api/v1/auth/access` solo admite consultas sobre la cuenta actual. `GET /api/v1/stations` exige el permiso de estudiante. La política previa del catálogo descriptivo en PostgreSQL permite su lectura a cuentas autenticadas. Las políticas de datos individuales siguen exigiendo propiedad o autorización institucional según el modelo.

La pérdida de conexión suspende el acceso al recorrido abierto. La reconexión vuelve a consultar los permisos. El Service Worker solo guarda archivos estáticos. Las solicitudes a Supabase y a la API usan `no-store`. Los registros de Express contienen el identificador de solicitud, la operación, el código de estado y la duración.

## Registro directo y recuperación

La PWA comprueba que el registro esté abierto y que Supabase active las cuentas automáticamente antes de enviar el alta. El inicio de sesión requiere correo y contraseña. Una dirección declarada no demuestra su titularidad ni acredita matrícula, vinculación o permisos institucionales. Las cuentas pendientes de antes del cambio requieren revisión individual si el proveedor impide el acceso.

Solo la recuperación de contraseña solicitada por el usuario usa el enlace de correo. La página de recuperación distingue un enlace vencido, un código ausente y un verificador PKCE ausente o incompatible. Limpia la dirección y evita mostrar las descripciones de error recibidas en la URL.

## Configuración y ejecución

1. Configura la URL de Supabase y la clave publicable del mismo proyecto en la API y la PWA según la [guía del entorno](../database/supabase.md). Para un despliegue nuevo, aplica las migraciones versionadas en orden.
2. En Supabase Auth, mantén **Email** activo y desactiva **Confirm email** en [Sign In / Providers](https://supabase.com/docs/guides/auth/general-configuration). Comprueba que el ajuste público `mailer_autoconfirm` sea `true`. En **URL Configuration**, configura **Site URL** con el origen de la PWA y añade el callback exacto a **Redirect URLs**. En desarrollo es `http://127.0.0.1:5173/auth/confirmar`. Si usas localhost, registra también `http://localhost:5173/auth/confirmar`. En producción registra la misma ruta bajo el origen HTTPS de despliegue. Configura el remitente de correo que utilizará el proyecto.
3. En producción, dirige `/api/v1/*` a Express. Las navegaciones directas a `/auth/*`, `/cuenta` y `/recorrido` deben servir el punto de entrada de la PWA. Configura el proxy para omitir cadenas de consulta de confirmación y cabeceras de autorización en sus registros.
4. En dos terminales, desde la raíz, ejecuta `npm run dev:api` y `npm run dev:pwa`. Abre `http://127.0.0.1:5173`.

## Verificación

```powershell
npm run check
npm test --workspace=@u-scan/api
npm test --workspace=@u-scan/pwa
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm run test:e2e --workspace=@u-scan/pwa
npm run test:pwa --workspace=@u-scan/pwa
npm run check:schema --workspace=@u-scan/api
```

Las pruebas de navegador ejecutan el SDK real con respuestas de Auth y de Express controladas en el navegador. Las pruebas de API ejecutan Express y verifican el contrato con un servicio de prueba local. Las [pruebas SQL de integridad y RLS](../database/phase-7.md) utilizan un motor efímero y comprueban propiedad, denegación entre identidades y ausencia de autoasignación de roles. `check:schema` comprueba el proyecto configurado en modo de solo lectura, incluida la función de permisos. La entrega de enlaces por el proveedor de correo y su retorno al sitio desplegado requieren una prueba de aceptación con un buzón autorizado.

## Archivos de la subfase

| Área          | Archivos creados                                                                                                     | Archivos actualizados                                                                                                                                           |
| ------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PWA           | `src/features/auth/{AccountPage.tsx,AuthCallback.tsx,AuthForm.tsx,AuthProvider.tsx,context.ts,recovery.ts,auth.css}` | `src/App.tsx`, `src/routes/AppRoutes.tsx`, `src/services/supabase.ts`, `src/components/common/MainNavigation.tsx`, `src/components/ui/Dialog.tsx`, `index.html` |
| Express       | `src/modules/auth/{account-access.ts,auth.routes.ts}`                                                                | `src/app.ts`, `src/modules/screening/stations.routes.ts`, `src/types/database.generated.ts`                                                                     |
| Base de datos | `supabase/migrations/20261210000100_account_access.sql`                                                              | `apps/api/scripts/{migrate-schema.mjs,check-schema.mjs}`                                                                                                        |
| Pruebas       | `apps/pwa/tests/{auth-fixture.ts,auth.spec.ts}`                                                                      | `apps/pwa/playwright.config.ts`, `apps/pwa/tests/{frontend.spec.ts,pwa.spec.ts}`, `apps/api/tests/{api.test.mjs,relational-model.mjs}`                          |
| Documentación | `docs/architecture/authentication.md`                                                                                | `README.md`, `docs/database/supabase.md`                                                                                                                        |
