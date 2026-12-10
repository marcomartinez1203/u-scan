# Base del frontend — fase 3

Este documento describe la fase 3. La infraestructura posterior de instalación,
Service Worker y funcionamiento offline está en [la guía de la fase 4](pwa.md).

Se conserva el monorepositorio y la arquitectura por funcionalidades. Los módulos
de negocio dentro de `features/`, el backend, shared y Supabase mantienen el estado
de la etapa anterior. Esta fase prepara exclusivamente el cliente web.

## Composición y navegación

`main.tsx` inicializa Ionic, carga sus estilos y los estilos del proyecto y monta
React con StrictMode. `App.tsx` contiene `IonApp`, BrowserRouter, las rutas y la
gestión de foco. `PageLayout` combina `IonPage`, `IonContent`, encabezado, navegación,
un único `main` semántico y pie de página. Se anula el rol principal automático de
IonContent para evitar dos regiones principales anidadas.

| Ruta            | Propósito provisional                                               |
| --------------- | ------------------------------------------------------------------- |
| `/`             | Comprobar renderizado e interacción mediante estado local de React. |
| `/verification` | Comprobar navegación, recarga directa e historial.                  |
| Cualquier otra  | Informar que la página no existe y permitir volver al inicio.       |

React Router DOM 7.18.7 se usa directamente. El adaptador Ionic React Router 9.0.15
exige React Router 6, cuya rama disponible reportaba vulnerabilidades al verificarla.
La configuración final mantiene Ionic 9.0.15 y usa el router web actualizado, sin
forzar dependencias pares ni introducir librerías nativas. Las futuras páginas
deben seguir usando PageLayout. El historial es el del navegador y no hay caché de
pantallas ni pila de navegación Ionic.

Un servidor de despliegue futuro deberá servir `index.html` para las rutas del
frontend que no correspondan a archivos. Las rutas API deben excluirse de esa
reescritura. Vite ya permite recargar directamente `/verification` durante desarrollo.

## Estilos y accesibilidad

La pantalla es deliberadamente provisional, con tipografía del sistema y variables
CSS semánticas, sin identidad visual definitiva. El diseño parte de una columna y
adapta la cabecera desde 48rem, con ancho máximo de contenido de 64rem. Respeta las
áreas seguras, las preferencias de color y movimiento, y el modo de colores forzados.

- Documento en español, títulos de página y encabezados descriptivos.
- Navegación con enlaces reales, indicación `aria-current` y enlace para saltar al contenido.
- Foco visible de 3 px; al cambiar de ruta se mueve al encabezado principal.
- Controles de al menos 44 × 44 px con el tamaño de texto predeterminado.
- Estado de interacción anunciado mediante una región `aria-live="polite"`.
- Texto en rem, zoom habilitado, sin alturas fijas para el contenido.
- Transiciones Ionic desactivadas y estilos que respetan `prefers-reduced-motion`.

Contrastes calculados a partir de los colores CSS, sobre su fondo correspondiente:

| Elemento         | Claro   | Oscuro  |
| ---------------- | ------- | ------- |
| Texto principal  | 16.03:1 | 16.19:1 |
| Texto secundario | 7.69:1  | 11.15:1 |
| Enlaces y foco   | 7.85:1  | 10.38:1 |
| Texto del botón  | 7.85:1  | 10.38:1 |

Referencias: [WCAG 2.2](https://www.w3.org/TR/WCAG22/),
[foco no oculto](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum)
y [tamaño mínimo de objetivos](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum).
La guía apple-design se aplicó solo a fundamentos de accesibilidad, tipografía,
color y adaptación web, sin imponer convenciones de aplicaciones nativas.

## Variables de entorno y HTTP

`config/environment.ts` valida la URL base y el tiempo de espera tanto al iniciar
Vite/compilar como al cargar el cliente. `config/env.ts` obtiene los valores de
`import.meta.env`. `types/vite-env.d.ts` declara los nombres públicos admitidos.
`.env.example` documenta los valores predeterminados; `.env.local` queda excluido de Git.
Como indica [Vite](https://vite.dev/guide/env-and-mode), las variables `VITE_*` forman
parte del código público compilado y no deben contener secretos.

`services/api.ts` expone un cliente para uso futuro. No se importa desde las pantallas
ni se ejecuta ninguna solicitud al iniciar la aplicación. El cliente usa fetch y:

- Mantiene las rutas relativas dentro de la URL base configurada.
- Serializa cuerpos JSON, omite credenciales y desactiva caché y redirecciones.
- Permite cancelación y un tiempo de espera que incluye la lectura del cuerpo.
- Distingue errores HTTP, red, tiempo de espera y respuesta JSON inválida.
- Devuelve `unknown`; cada funcionalidad deberá validar su contrato antes de usarlo.
- No incorpora tokens, persistencia, reintentos, endpoints ni autenticación.

El valor `/api` es únicamente una base reservada. No implica que exista un servidor
ni se configura un proxy. La autenticación y CORS se definirán en su etapa correspondiente.

## Archivos creados y modificados

Rutas relativas a `apps/pwa/`, salvo indicación contraria:

| Estado                           | Archivos                                                                                                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Creados: composición             | `src/App.tsx`, `src/layouts/PageLayout.tsx`, `src/routes/AppRoutes.tsx`                                                                                               |
| Creados: pantallas provisionales | `src/app/StarterPage.tsx`, `src/app/NavigationCheckPage.tsx`, `src/app/NotFoundPage.tsx`                                                                              |
| Creados: componentes             | `src/components/ui/Button.tsx`, `src/components/common/StatusMessage.tsx`, `src/components/accessibility/SkipLink.tsx`, `src/components/accessibility/RouteFocus.tsx` |
| Creados: estilos                 | `src/theme/variables.css`, `src/theme/global.css`                                                                                                                     |
| Creados: entorno y HTTP          | `.env.example`, `src/types/vite-env.d.ts`, `src/config/environment.ts`, `src/config/env.ts`, `src/services/http-client.ts`, `src/services/api.ts`                     |
| Creados: pruebas                 | `vitest.config.ts`, `playwright.config.ts`, `tsconfig.tests.json`, `tests/environment.test.ts`, `tests/http-client.test.ts`, `tests/frontend.spec.ts`                 |
| Modificados: frontend            | `src/main.tsx`, `index.html`, `vite.config.ts`, `package.json`                                                                                                        |
| Modificados: raíz                | `package-lock.json`, `README.md`                                                                                                                                      |
| Creado: documentación            | `docs/architecture/frontend.md` desde la raíz                                                                                                                         |

Las nuevas dependencias son React Router DOM 7.18.7 y, para desarrollo, Vitest 5.1.2,
Playwright Test 1.65.2 y axe-core/playwright 4.14.1. Se conserva el resto del stack.

## Verificación y límites

Se ejecutaron 31 pruebas con Vitest y 7 escenarios con Playwright usando Edge instalado,
con motor Chromium. Cubren errores y cancelación HTTP, validación de entorno, navegación,
historial, recarga de rutas, foco, interacción por teclado, ausencia de solicitudes API,
320 px de ancho, texto al 200 %, escritorio a 1440 px, modos claro/oscuro y colores forzados.
Se inspeccionaron capturas de escritorio, móvil y texto ampliado. Axe no detectó
infracciones en las etiquetas `wcag2a`, `wcag2aa`, `wcag21aa` y `wcag22aa` seleccionadas.

No se han verificado todavía Safari/WebKit, Firefox, dispositivos físicos ni lectores
de pantalla reales. El análisis automático y los contrastes medidos son una base de
accesibilidad, no una certificación WCAG. No hay manifest, Service Worker ni modo
offline en esta fase. Tampoco hay lógica de negocio, base de datos o conexión real.

La compilación es correcta, con advertencia de Vite por el bloque JavaScript principal
de aproximadamente 1.4 MB antes de compresión (319 kB gzip). La optimización de carga
permanece pendiente antes de publicar en producción; no se ocultó esa advertencia.

Las pruebas guardan capturas y trazas en `apps/pwa/test-results/`, excluido de Git.
Los comandos de ejecución y prueba están en el [README](../../README.md).
