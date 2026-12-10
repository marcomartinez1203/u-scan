# Integración de Supabase

La API inicializa el SDK en `app.locals.supabase` cuando recibe la URL y la clave publicable. Este cliente usa permisos anónimos y sirve a operaciones públicas del servidor. Cuando se implemente Auth, cada solicitud autenticada necesitará su propio contexto de usuario. La PWA dispone de `getPublicSupabase()` para los futuros módulos de Auth. Su cliente se crea al primer uso y mantiene la sesión en memoria. Ambos clientes tienen desactivadas la detección de sesión en URL, la renovación automática y la persistencia.

| Archivo local         | Variables                                            | Origen                                                                      |
| --------------------- | ---------------------------------------------------- | --------------------------------------------------------------------------- |
| `apps/api/.env`       | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`           | URL HTTPS del proyecto y clave publicable de API Keys                       |
| `apps/api/.env`       | `DATABASE_URL`                                       | URI PostgreSQL privada de Connect, directa o del pooler de sesión para IPv4 |
| `apps/pwa/.env.local` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Los mismos dos valores públicos                                             |

En una copia nueva, parte de los respectivos `.env.example`. Los archivos locales están excluidos de Git. Utiliza la clave moderna con prefijo `sb_publishable_`. La contraseña de PostgreSQL debe estar codificada como componente de URI cuando contiene caracteres especiales. En `apps/api/.env`, `DATABASE_CA_FILE=certs/supabase-prod-ca-2021.crt` indica el certificado raíz público con el que el diagnóstico verifica el pooler de este proyecto. La ruta se resuelve desde el directorio de la API al ejecutar el script con npm. [Claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys) · [Conexiones PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres)

Desde la raíz, ejecuta `npm run check:supabase --workspace=@u-scan/api`. El diagnóstico realiza dos comprobaciones independientes. Primero consulta por HTTPS los ajustes públicos de Auth con la clave del proyecto. Después abre PostgreSQL con TLS y verificación de certificado y ejecuta `SELECT 1` en una sesión de solo lectura. Emite una línea por servicio y termina con código 1 si falla alguna comprobación. El endpoint de salud de Express continúa midiendo la disponibilidad del proceso.

La PWA valida las variables públicas antes de compilar. Reinicia Vite o recompila después de editarlas. La URI de PostgreSQL pertenece exclusivamente a la API. El inventario comprueba la activación de RLS en `public` y `uscan`. La fase 7 incorpora las pruebas de propiedad, consentimiento y asignación. [Migraciones](../../supabase/migrations/README.md) · [Inventario](check-rls.sql) · [Validación del modelo](phase-7.md)
