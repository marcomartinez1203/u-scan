# Backend de U-Scan · Fase 5

Desde la raíz, `npm run dev:api` inicia Express en `127.0.0.1:3000` con recarga.
Node carga el archivo opcional `apps/api/.env`. Para personalizarlo, copia
`apps/api/.env.example` a esa ruta. Las variables del proceso tienen prioridad.
Zod valida la configuración antes de abrir el puerto. Un error de configuración
identifica el nombre de la variable afectada.

| Variable       | Uso                                                                                                                                                                                           |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HOST`         | Interfaz de escucha. Por defecto, `127.0.0.1`.                                                                                                                                                |
| `PORT`         | Entero entre 1 y 65535. Por defecto, 3000.                                                                                                                                                    |
| `NODE_ENV`     | `development` por defecto. También admite `test` y `production`.                                                                                                                              |
| `CORS_ORIGINS` | Orígenes HTTP(S) exactos separados por comas, con puerto cuando corresponda. En desarrollo se admiten localhost y 127.0.0.1 en 5173 y 4173. En producción la lista predeterminada está vacía. |

Para producción, compila e inicia desde PowerShell. Define los orígenes reales
del frontend en el entorno de despliegue cuando los clientes envíen `Origin`.

```powershell
npm run build --workspace=@u-scan/api
$env:NODE_ENV = 'production'
npm run start --workspace=@u-scan/api
```

## Contrato HTTP

`GET /api/v1/health` comprueba que el proceso acepta y responde solicitudes.
Devuelve 200 con `{"data":{"status":"ok"},"requestId":"…"}`. El identificador
aparece también en `X-Request-Id` y en el registro JSON de la solicitud.
Las respuestas llevan `Cache-Control: no-store` y cabeceras de Helmet.

Los errores usan `{"error":{"code":"…","message":"…"},"requestId":"…"}`.
Se distinguen validación o JSON inválido (400), origen rechazado (403), ruta
desconocida (404), JSON mayor de 16 KiB (413), tipo o codificación no admitidos
(415) y error interno (500). El preflight autorizado responde 204 sin cuerpo.
El endpoint de salud admite una consulta vacía. Para peticiones con cuerpo
la API acepta JSON sin compresión. Los consumidores pueden correlacionar un
error con los logs usando el identificador generado por el servidor.

## Capas

`src/app.ts` valida el entorno, ensambla Express con sus rutas y exporta la aplicación
por defecto. `src/server.ts` abre y cierra el puerto para la ejecución local.
Para Vercel, `build:vercel` comprueba los tipos sin emitir JavaScript de TypeScript.
Empaqueta la API y `@u-scan/shared` en CommonJS y genera un único punto de entrada
en `dist/vercel/app.cjs`. La compilación local ESM de `dist/app.js` queda fuera de
esa carpeta. Si la carga falla en producción devuelve 503 y registra `startup_failed` sin
imprimir valores de entorno. La comprobación de producción espera 200 en
`/api/v1/health` y 401 en `/api/v1/auth/access` sin sesión.

En `src/modules/health/`, la ruta aplica el esquema Zod, el controlador prepara la
respuesta y el servicio proporciona el estado. `middlewares/validate-request.ts`
entrega la entrada validada en `res.locals.input`. Los módulos que requieran
persistencia podrán definir sus repositorios bajo su propia carpeta.

`src/errors/` define errores públicos y `src/types/` el contrato de respuesta.
El middleware de registro escribe tiempo, método, operación conocida, estado,
duración, identificador y código de error. Solicitudes correctas van a stdout y
errores a stderr. Se omiten URL, consulta, cuerpo, IP, origen, encabezados y
mensajes de excepciones. CORS controla los orígenes del navegador. Los clientes
HTTP sin cabecera Origin pueden consultar el endpoint. [Middleware CORS de Express](https://expressjs.com/en/resources/middleware/cors/)

## Comunicación con la PWA y pruebas

En desarrollo y preview, Vite reenvía `/api/v1` al backend local en el puerto 3000. Para otro host o puerto, se puede configurar `VITE_API_BASE_URL` en
`apps/pwa/.env.local` (por ejemplo, `http://127.0.0.1:3100/api`) y autorizar
el origen del frontend en Express. En despliegue estático, enruta `/api/v1`
hacia Express antes de la reescritura SPA, o compila con la URL HTTPS de la API.

```powershell
npm run test --workspace=@u-scan/api
npm run build
$env:PLAYWRIGHT_CHANNEL = 'msedge'
node apps/pwa/scripts/check-api.mjs
```

La primera orden compila y ejecuta las pruebas HTTP con el corredor de Node.
La comprobación en navegador inicia el backend compilado, Vite y preview
con los puertos 3000, 5173 y 4173 libres. Comprueba el cliente de la PWA,
una petición directa con CORS, el estado de salud con el Service Worker activo,
la ausencia de la respuesta en Cache Storage, el fallo esperado al desconectar
la red y la omisión de valores sensibles en los logs. Cierra los procesos al terminar.

## Integración relacional de la fase 7

El módulo `screening` expone `GET /api/v1/stations`. Crea un cliente por solicitud, pasa el token Bearer a Supabase para su validación y lee el catálogo mediante un RPC tipado. Express mantiene los errores saneados y la cabecera `Cache-Control: no-store`. [Modelo y comprobaciones](../database/phase-7.md)
