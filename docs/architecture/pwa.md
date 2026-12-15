# Infraestructura PWA — fase 4

## Alcance

Se configura exclusivamente la infraestructura web de instalación y funcionamiento
offline sobre el frontend existente. No hay datos de estudiantes, credenciales,
resultados, servicios de backend ni base de datos. Los iconos son provisionales;
no utilizan a Tuki ni reemplazan su ilustración original.

## Manifest y Service Worker

La única fuente de configuración es `apps/pwa/vite.config.ts`, mediante
`vite-plugin-pwa` 2.0.0 y la estrategia `generateSW` de Workbox. No se mantiene un
manifest manual ni un segundo Service Worker. En `dist/` se generan
`manifest.webmanifest`, `sw.js` y el módulo auxiliar de Workbox.

| Propiedad                   | Valor        |
| --------------------------- | ------------ |
| `name` y `short_name`       | `U-Scan`     |
| `id`, `scope` y `start_url` | `/`          |
| `display`                   | `standalone` |
| `lang`                      | `es`         |
| Color de tema               | `#087B43`    |
| Fondo inicial               | `#ffffff`    |

La aplicación está preparada para publicarse en la raíz de un origen dedicado.
Un despliegue bajo un subdirectorio requiere revisar base, scope, rutas, iconos y
pruebas; no basta con cambiar la URL del hosting.

El registro se realiza una sola vez mediante `PwaProvider`, que permanece montado
al cambiar de ruta. El plugin no inyecta un segundo registrador. El Service Worker
se habilita solo en producción para evitar interferencias con HMR y pruebas de desarrollo.

## Política de caché

Se usa precarga versionada por revisión de contenido, con limpieza de revisiones
antiguas al activar una nueva versión. La lista de archivos permitidos es:

- `index.html` público generado durante la compilación.
- JavaScript, CSS y fuentes de `assets/` producidos por Vite.
- PNG y SVG de `icons/`.
- El manifest generado por el plugin.

No hay reglas de caché runtime. Las solicitudes ajenas a la precarga siguen el
comportamiento de red del navegador. La navegación a `/`, `/verification` y `/offline`
recibe el HTML estático de la aplicación desde la precarga. Las demás rutas, incluidas
API, autenticación y futuros resultados, no reciben ese fallback.

Las peticiones con parámetros no se equiparan indiscriminadamente a recursos de
precarga (`ignoreURLParametersMatching: []`). Las respuestas de API, cookies,
credenciales y resultados no se escriben en Cache Storage. El cliente HTTP existente
mantiene `credentials: 'omit'` y `cache: 'no-store'`. Los encabezados y reglas de caché
HTTP de una futura API deberán definirse aparte, en su fase correspondiente.

No se utiliza IndexedDB, almacenamiento de datos personales, sincronización en segundo
plano ni colas de solicitudes. No añadir reglas amplias de CacheFirst o NetworkFirst
para todas las URL: cada nuevo recurso deberá evaluarse explícitamente.

La precarga final tiene 15 entradas y alrededor de 1.4 MiB sin comprimir. Solo se debe
mostrar disponibilidad offline cuando la instalación del SW haya finalizado. El
navegador puede borrar sus cachés; la primera visita siempre requiere conexión.

## Conectividad y pantalla offline

`useOnlineStatus` utiliza `navigator.onLine` y los eventos `online`/`offline`, con
limpieza de suscripciones. Es un indicador del navegador, no una prueba de que
internet o una API concreta respondan. No se ejecutan pings ni llamadas al backend.

Al perder conexión en `/`, se muestra `OfflinePage`. La ruta `/offline` también
permite abrir esa pantalla explícitamente. Desde ella se puede navegar a la pantalla
pública `/verification`, incluso tras recargar sin conexión. El estado de conexión
y la preparación offline se anuncian sin desplazar el foco del usuario.

Se conservan `viewport-fit=cover` y los cuatro `safe-area-inset-*` en el contenedor
principal. Los avisos están en el flujo del documento, no flotan sobre los controles.
La pantalla utiliza el layout y los estilos accesibles de la fase anterior.

## Actualizaciones

Se usa `registerType: 'prompt'`, `skipWaiting: false` y `clientsClaim: true`.
El usuario recibe un aviso cuando existe un SW esperando. Puede elegir:

- **Actualizar ahora:** envía `SKIP_WAITING`, espera el cambio de controlador y recarga.
- **Más tarde:** oculta el aviso y conserva la sesión; la versión sigue esperando.

Se comprueban actualizaciones al volver a la ventana, recuperar conexión, cambiar
a una pestaña visible y cada hora mientras la página está visible y conectada.
Los fallos de estas comprobaciones no bloquean la aplicación offline. Un límite de
15 segundos protege la espera de activación y muestra un mensaje si falla.

Se observa también el ciclo `updatefound`/`statechange` del navegador para detectar
actualizaciones muy próximas entre sí, sin depender de las heurísticas temporales
de Workbox Window. El callback `onNeedReload` evita recargas automáticas de otras
ventanas. La recarga de la ventana actual se produce al aceptar el aviso. Si se
cierran todas las ventanas, el navegador puede activar normalmente la versión
pendiente para la siguiente apertura.

## Iconos provisionales

`public/icons/u-scan.svg` adapta la brújula de la cabecera sobre el verde de U-Scan.
El navegador usa el SVG como favicon. Los iconos maskable y de Apple conservan el fondo opaco
hasta los bordes para que cada sistema aplique su recorte.
El símbolo queda dentro de la zona segura circular de los iconos maskable. Se incluyen:

- `icon-192.png` y `icon-512.png`, propósito `any`.
- `maskable-192.png` y `maskable-512.png`, propósito `maskable`.
- `apple-touch-icon.png`, 180 × 180 px, para instalación desde Safari.

El HTML incorpora el icono Apple, el título U-Scan y los metadatos de aplicación web.
El manifest define standalone; no se crean proyectos ni paquetes nativos.

Los PNG están versionados y no requieren generación durante una compilación normal.
Para regenerarlos desde el SVG con Edge en Windows:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm run icons:generate --workspace=@u-scan/pwa
```

## Preparación para HTTPS

Publicar únicamente `apps/pwa/dist/` en un alojamiento estático HTTPS con certificado
válido. No publicar el repositorio, archivos de entorno, caché npm ni dependencias.
No hay proveedor elegido, certificado emitido ni despliegue remoto en esta fase.

Requisitos para el alojamiento:

| Recurso                                           | Respuesta esperada                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------- |
| HTTP público                                      | Redirección permanente a HTTPS                                      |
| `sw.js`                                           | JavaScript, sin redirección; `Cache-Control: no-cache` o `no-store` |
| `index.html`, manifest e iconos de nombre estable | Revalidar con `Cache-Control: no-cache`                             |
| `assets/` con nombre hash                         | `Cache-Control: public, max-age=31536000, immutable`                |
| `manifest.webmanifest`                            | `Content-Type: application/manifest+json`                           |
| `/verification` y `/offline`                      | Reescritura al HTML público, sin alterar las URL                    |
| Rutas API y archivos privados                     | Excluir de la reescritura SPA y de las cachés públicas              |

Servir también el módulo `workbox-*.js` generado. Desplegar el directorio completo de
forma atómica; no mezclar SW, HTML y recursos de compilaciones distintas. El SW tiene
alcance raíz por su ubicación y no necesita ampliar alcance con encabezados especiales.
Toda futura URL API pública deberá usar HTTPS para evitar contenido mixto.

`vite preview` sirve para validación local, no es un servidor de producción. Loopback
(`localhost`/`127.0.0.1`) se considera seguro para desarrollo. `http://192.168.x.x` en
un teléfono no es equivalente; usar un entorno HTTPS válido para la prueba física.

## Cómo probar la instalación y el modo offline

1. Ejecutar `npm run build --workspace=@u-scan/pwa` y
   `npm run preview --workspace=@u-scan/pwa` desde la raíz.
2. Abrir `http://127.0.0.1:4173` en una ventana normal de Chrome o Edge. Esperar el
   aviso de preparación offline. En DevTools → Application, comprobar manifest,
   Service Worker activado y Cache Storage.
3. En escritorio, utilizar el icono u opción de instalación del navegador.
   En Android, abrir una URL HTTPS en Chrome y elegir instalar aplicación.
4. En iPhone/iPad, abrir la URL HTTPS en Safari → Compartir → Añadir a pantalla de
   inicio; mantener activada la opción de abrir como aplicación web si se ofrece.
5. Abrir U-Scan desde el icono instalado y comprobar la ventana standalone. La
   disponibilidad y los nombres de los controles varían entre navegadores/versiones.
6. Después de una visita completa online, activar Offline en DevTools o desconectar
   la red. Recargar `/`, abrir `/verification` y `/offline`. Reconectar y volver al inicio.
7. Para comprobar una actualización manual, mantener una ventana abierta, cambiar
   una etiqueta provisional, recompilar y volver a enfocar la ventana. Confirmar que
   no se recarga antes de pulsar Actualizar ahora. Restaurar la etiqueta al terminar.

No es posible abrir por primera vez sin conexión una PWA que aún no se ha descargado.
No hay un botón de instalación propio: se usa la opción nativa del navegador, incluida
la instalación manual de Safari. El modo incógnito limita o impide instalar aplicaciones.

## Pruebas automatizadas

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm run test:pwa --workspace=@u-scan/pwa
npm run test:e2e --workspace=@u-scan/pwa
npm run test --workspace=@u-scan/pwa
npm run check
```

`test:pwa` compila producción y arranca preview en 4173. Comprueba el manifest y
las dimensiones reales de los iconos; evalúa `Page.getInstallabilityErrors` mediante
Chromium con perfil temporal persistente, sin instalar nada en el sistema operativo;
comprueba el registro único, Cache Storage, exclusión de API/rutas privadas, arranque
offline, navegación, accesibilidad automática y recuperación de conexión.

La prueba de actualización modifica temporalmente los bytes del SW compilado, verifica
el estado waiting, aplazamiento y activación por el usuario, y restaura `dist/sw.js`
en un bloque finally. No sustituye el SW por un mock. Los contextos y servidores se
cierran al terminar. Resultados PWA y frontend usan subdirectorios separados dentro
de `apps/pwa/test-results/`, excluido de Git.

Límites: la evaluación automática usa Edge/Chromium. No se ha realizado instalación
física en Android/iOS ni probado VoiceOver o TalkBack. Los metadatos y recursos están
preparados para esos navegadores, pero la validación física queda pendiente. Las
comprobaciones de axe no son una certificación WCAG.

## Dependencias y observaciones

Se añaden `vite-plugin-pwa@2.0.0` y `workbox-window@7.4.1` como herramientas del frontend.
Workbox Build 7.4.1 llega transitivamente. El árbol de dependencias resuelve sin
conflictos y las compilaciones generan el SW y su precarga correctamente.

La auditoría completa informa cuatro alertas moderadas en `glob` y `minimatch`,
propagadas a Workbox Build y al plugin PWA. Afectan a herramientas de compilación;
`npm audit --omit=dev` informa cero vulnerabilidades. No se fuerza un downgrade del
plugin incompatible con el stack ni se deja un override sin efecto. Revisar la
actualización de Workbox cuando corrija esta cadena. No procesar patrones de archivos
aportados por usuarios en el proceso de compilación.

Vite mantiene la advertencia de bloque principal superior a 500 kB: alrededor de
1.4 MB (321 kB gzip). No se ocultó ni se elevó el límite; la optimización de carga
sigue pendiente antes de una publicación definitiva.

## Inventario de cambios

Rutas relativas a `apps/pwa/`, salvo indicación contraria:

| Estado                     | Archivos                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Creados: estado y UI PWA   | `src/pwa/PwaProvider.tsx`, `context.ts`, `PwaStatus.tsx`, `useOnlineStatus.ts`, `OfflinePage.tsx` en esa misma carpeta    |
| Creados: iconos            | `public/icons/u-scan.svg`, `icon-192.png`, `icon-512.png`, `maskable-192.png`, `maskable-512.png`, `apple-touch-icon.png` |
| Creado: herramienta        | `scripts/generate-icons.mjs`                                                                                              |
| Creados: verificación      | `playwright.pwa.config.ts`, `tests/pwa.spec.ts`                                                                           |
| Modificados: configuración | `vite.config.ts`, `package.json`, `index.html`, `tsconfig.json`, `tsconfig.tests.json`, `playwright.config.ts`            |
| Modificados: integración   | `src/App.tsx`, `src/layouts/PageLayout.tsx`, `src/routes/AppRoutes.tsx`, `src/theme/global.css`                           |
| Modificados: raíz          | `eslint.config.js`, `package-lock.json`, `README.md`                                                                      |
| Documentación              | Nuevo `docs/architecture/pwa.md`; enlace añadido a `docs/architecture/frontend.md`                                        |

Referencias: [registro React](https://vite-pwa-org.netlify.app/frameworks/react.html),
[actualizaciones con confirmación](https://vite-pwa-org.netlify.app/guide/prompt-for-update.html),
[Workbox generateSW](https://vite-pwa-org.netlify.app/workbox/generate-sw),
[instalación PWA](https://web.dev/learn/pwa/installation).
