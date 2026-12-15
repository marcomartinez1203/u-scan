# U-Scan

Aplicación web progresiva (PWA) para la identificación temprana de posibles barreras
de accesibilidad y necesidades de apoyo en estudiantes de primer ingreso de la
Universidad Popular del Cesar – Seccional Aguachica.

## Estado actual

Desde **Mi recorrido** puedes explorar las cuatro estaciones, iniciar una sesión con consentimiento vigente y recuperarla desde otro dispositivo. [Gestión del recorrido](docs/architecture/journey.md)

La [estación visual](docs/architecture/visual.md) incluye una práctica opcional y cuatro actividades de tres ejercicios. La operación `uscan_visual_v1` está desplegada en Supabase. Permite pausar, reanudar y cerrar con participación completa, parcial u omisión íntegra. Para usarla con estudiantes se requiere vinculación y consentimiento vigente. El ensayo técnico empleó datos temporales.

La [estación auditiva](docs/architecture/auditory.md) incluye comprobación de sonido, práctica opcional y doce ejercicios. La [migración auditiva](supabase/migrations/20261212000500_auditory_v1.sql) está desplegada en Supabase. Visual y Auditiva comparten el control de progreso, la verificación de consentimiento y el registro de respuestas. Para participar se requiere una cuenta vinculada y consentimiento vigente.

La [estación cognitiva](docs/architecture/cognitive.md) incorpora práctica opcional y doce ejercicios de comprensión, memoria, atención y organización. La [migración cognitiva](supabase/migrations/20261212000600_cognitive_v1.sql) está desplegada en Supabase. La práctica es local. El registro del avance requiere vinculación estudiantil y consentimiento vigente.

La [estación tecnológica](docs/architecture/technological.md) ofrece doce ejercicios de navegación, formularios, archivos virtuales y configuración en un campus de práctica. El recorrido completo de las cuatro estaciones se verificó en local. La [migración tecnológica](supabase/migrations/20261212000700_technological_v1.sql) está aplicada y verificada en Supabase.

En **Mi perfil estudiantil → Mis autorizaciones** se consultan por separado el tamizaje y el acompañamiento institucional. La aplicación permite decidir sobre las versiones vigentes y consultar o retirar las autorizaciones propias. Cuando falta un documento publicado, muestra una propuesta de lectura. [Consentimiento informado, endpoints y pruebas](docs/architecture/consents.md)

La subfase 9.2 incorpora el perfil estudiantil en **Mi cuenta → Mi perfil estudiantil**.
Cada cuenta confirmada puede declarar su programa y periodo de ingreso cuando la
Universidad publique los catálogos. La declaración permanece pendiente hasta que exista
una vinculación institucional. [Perfil, endpoints y pruebas](docs/architecture/student-profile.md)

Al finalizar un recorrido puedes consultar **Mi participación** y volver a abrirlo desde **Mi recorrido → Consultar sesiones anteriores**. El detalle distingue ejercicios respondidos, omisiones explícitas e información incompleta. **Opciones de apoyo** está disponible desde Bienvenida sin iniciar sesión. [Participación, privacidad y pruebas de la subfase 9.10](docs/architecture/results.md)

La [subfase 9.11 de acompañamiento institucional](docs/architecture/support.md) incorpora **Apoyo institucional** en Bienvenida y Mi cuenta. La migración de solicitudes está desplegada en Supabase. Para habilitar envíos reales se necesitan opciones confirmadas por la seccional y un documento vigente de acompañamiento. La orientación pública sigue disponible sin completar el tamizaje.

La [subfase 9.12 del Panel de Bienestar](docs/architecture/institutional.md) integra la bandeja, la asignación y el seguimiento en **Mi cuenta → Panel de Bienestar** para profesionales y coordinación. Las dos migraciones del panel se aplicaron y verificaron en Supabase el 14 de diciembre de 2026. El acceso requiere roles institucionales y la asignación requiere etiquetas de trabajo autorizadas. El catálogo de actuaciones, los resultados y los reportes académicos permanecen restringidos.

El [motor experimental de indicadores](docs/architecture/indicators.md) procesa los 48 ejercicios en 16 fichas descriptivas. La [migración de cálculos](supabase/migrations/20261212000800_indicator_calculations.sql) está aplicada en Supabase. El procesamiento requiere un entorno privado de validación y permanece deshabilitado por defecto. La comparación de respuestas está pendiente de aprobación metodológica.

El esquema privado `uscan` cuenta con 19 tablas con RLS y 28 claves foráneas. Ejecuta `npm run check:schema --workspace=@u-scan/api` para verificarlo. [Modelo inicial](docs/database/relational-model.md) · [Ejecución de actividades](docs/database/activity-runs.md)

En la fase 5 la API Express expone `GET /api/v1/health`. Vite Plugin PWA genera
el manifest y el Service Worker de producción.
U-Scan usa modo standalone, iconos provisionales, caché limitada a recursos estáticos,
detección de conexión, una pantalla offline y actualizaciones con confirmación.

La bienvenida y los controles de accesibilidad son públicos. Supabase Auth gestiona
el ingreso, el registro por correo y la recuperación de contraseña. En `/cuenta`
cada persona puede consultar su vinculación y cerrar sesión. El acceso a
`/recorrido` requiere un perfil estudiantil vinculado por la Universidad.
La configuración de los enlaces de correo, los permisos y las pruebas se detallan
en la [guía de autenticación y autorización](docs/architecture/authentication.md).
Para probar la comunicación en desarrollo, ejecuta `npm run dev:api` y
`npm run dev:pwa` en terminales distintas. Abre
`http://127.0.0.1:5173/api/v1/health` para ver el JSON servido por Express a través de Vite.
La [guía del backend](docs/architecture/backend.md) describe el entorno, el contrato y las pruebas.

La fase 6 prepara los clientes Supabase de la API y la PWA. Los campos del proyecto
se completan en `apps/api/.env` y `apps/pwa/.env.local`. Con esos valores,
`npm run check:supabase --workspace=@u-scan/api` verifica Auth y PostgreSQL por
separado. En la prueba de integración, Auth respondió con los ajustes públicos del
proyecto y PostgreSQL devolvió `1` a través del pooler de sesión con TLS verificado.
Consulta la [guía de Supabase y RLS](docs/database/supabase.md).

Consulta [la arquitectura del frontend](docs/architecture/frontend.md) para ver los
archivos de esta fase, las decisiones, las pruebas y sus límites.

La [guía PWA](docs/architecture/pwa.md) detalla instalación en Android, iOS y escritorio,
despliegue HTTPS, caché, actualizaciones y el inventario de archivos de la fase 4.

## Probar la PWA

El Service Worker está desactivado con `npm run dev:pwa`. Para probarlo, usar producción:

```sh
npm run build --workspace=@u-scan/pwa
npm run preview --workspace=@u-scan/pwa
```

Abrir `http://127.0.0.1:4173` en una ventana normal de Chrome o Edge, esperar el registro
y usar la opción de instalar aplicación del navegador. Visitar al menos una vez con
conexión antes de probar el modo offline. Los navegadores permiten Service Workers
en loopback para desarrollo; en un teléfono se necesita una URL HTTPS con certificado
válido. Una dirección HTTP de la red local no sustituye ese requisito.

En Android, usar la opción de instalar de Chrome; en iPhone/iPad, abrir la URL HTTPS
en Safari y elegir Compartir → Añadir a pantalla de inicio. Los nombres de las opciones
pueden variar según la versión del navegador. No se ha publicado un sitio remoto.

Para las pruebas automatizadas de producción en Windows con Edge instalado, detener
primero cualquier preview que ocupe el puerto 4173:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm run test:pwa --workspace=@u-scan/pwa
```

Este comando compila, inicia preview, ejecuta las pruebas y cierra el servidor.

## Requisitos

- Node.js 24.14.0 o posterior dentro de la versión principal 24.
- npm 11.9.0 o posterior dentro de la versión principal 11.
- Git.

La versión de referencia de Node está en `.nvmrc`. Node.js es el entorno de ejecución
del equipo, no una dependencia que se instale dentro del proyecto.

## Instalación

Desde la raíz del repositorio:

```sh
npm ci
```

Se utiliza un único `package-lock.json` y versiones directas exactas. `.npmrc`
exige compatibilidad del entorno y de las dependencias pares. La caché npm se guarda
en `.npm-cache/` dentro del proyecto y se excluye de Git.

## Organización

| Ruta                  | Responsabilidad                                                    |
| --------------------- | ------------------------------------------------------------------ |
| `apps/pwa`            | Cliente web React e Ionic, organizado por funcionalidades.         |
| `apps/api`            | Backend Node.js y Express, organizado por módulos y capas futuras. |
| `packages/shared`     | Tipos, constantes y esquemas compartidos, todavía sin implementar. |
| `supabase/migrations` | Migraciones SQL versionadas del esquema relacional.                |
| `docs`                | Arquitectura, requisitos, base de datos, API y pruebas.            |

Los archivos `.gitkeep` conservan las carpetas vacías en Git. Pueden retirarse cuando
la carpeta correspondiente tenga contenido real.

## Comandos

Ejecutar desde la raíz:

| Comando                                   | Resultado                                                              |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| `npm run dev` o `npm run dev:pwa`         | Inicia la PWA en `http://127.0.0.1:5173`.                              |
| `npm run dev:api`                         | Inicia Express con recarga al editar los fuentes.                      |
| `npm run dev:shared`                      | Compila el paquete compartido y observa sus cambios.                   |
| `npm run build`                           | Compila primero shared, luego API y finalmente PWA.                    |
| `npm run typecheck`                       | Comprueba los tipos de los tres workspaces y la configuración de Vite. |
| `npm run lint`                            | Ejecuta ESLint sin permitir advertencias.                              |
| `npm run format`                          | Aplica Prettier.                                                       |
| `npm run format:check`                    | Comprueba el formato sin modificar archivos.                           |
| `npm run check`                           | Comprueba formato, lint, tipos y compilación.                          |
| `npm run preview --workspace=@u-scan/pwa` | Sirve la compilación web en `http://127.0.0.1:4173`.                   |
| `npm run start --workspace=@u-scan/api`   | Inicia el servidor compilado.                                          |
| `npm ls --all`                            | Comprueba el árbol de dependencias y sus relaciones.                   |
| `npm audit`                               | Consulta las vulnerabilidades conocidas del árbol instalado.           |

Los procesos de desarrollo se ejecutan en terminales separadas y se detienen con
`Ctrl+C`. Antes de consumir contratos de `@u-scan/shared`, ejecutar `npm run build`
y mantener `npm run dev:shared` en otra terminal durante su edición.

## Entorno y pruebas del frontend

La configuración predeterminada permite iniciar el frontend sin un archivo `.env`.
Para personalizarla, copiar `apps/pwa/.env.example` a `apps/pwa/.env.local` y reiniciar
Vite. `VITE_API_BASE_URL` vale `/api` por defecto y `VITE_HTTP_TIMEOUT_MS`, `10000`.
Las variables `VITE_*` son públicas. El proxy local de Vite envía `/api/v1` al
puerto 3000. El cliente puede comprobar la conexión mediante `api.request('v1/health')`.

```sh
npm run build --workspace=@u-scan/pwa
npm run test --workspace=@u-scan/pwa
npm run test:e2e --workspace=@u-scan/pwa
```

Las pruebas de navegador inician y cierran su propio Vite; el puerto 5173 debe estar
libre. Para instalar el Chromium de Playwright en un equipo nuevo:

```sh
npm exec --workspace=@u-scan/pwa -- playwright install chromium
```

En Windows también se puede usar Edge ya instalado, sin descargar otro navegador:

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm run test:e2e --workspace=@u-scan/pwa
```

`npm run check` comprueba formato, lint, tipos y compilación. Las pruebas unitarias
y de navegador se ejecutan por separado con los comandos anteriores.

## Decisiones de configuración

- Tres workspaces privados y módulos ESM en todo el repositorio.
- TypeScript estricto; resolución Bundler en el navegador y NodeNext en API y shared.
- El código compartido no incorpora tipos globales del navegador ni de Node.
- TypeScript 6.0.3 se mantiene dentro del rango compatible con typescript-eslint 8.75.0
  (`>=4.8.4 <6.1.0`), en lugar de instalar TypeScript 7.
- React 19.3.1 satisface el rango de Ionic React 9.0.15 (`^18 || ^19`).
- Vite 8.4.2 y su plugin React 6.3.1 tienen versiones principales compatibles.
- React Router DOM 7.18.7 gestiona la navegación del navegador. Ionic proporciona
  `IonApp`, `IonPage` e `IonContent`; no se utiliza el adaptador `@ionic/react-router`
  que exige React Router 6. No se implementan pilas ni transiciones nativas.
- ESLint usa configuración plana, reglas recomendadas de TypeScript y React, y
  eslint-config-prettier para evitar conflictos con el formateador.
- Git excluye dependencias, compilaciones, cachés y archivos de entorno; normaliza
  los archivos de texto con finales de línea LF mediante `.gitattributes`.

Referencias: [Vite](https://vite.dev/guide/),
[Ionic React](https://ionicframework.com/docs/react/overview) y
[compatibilidad de typescript-eslint](https://typescript-eslint.io/users/dependency-versions/).
Las versiones exactas y sus dependencias transitivas quedan registradas en el lockfile.

## Verificación de la etapa 2

Comprobaciones realizadas con Node.js 24.14.0 y npm 11.9.0:

- Instalación: 268 paquetes añadidos, 272 paquetes auditados y 0 vulnerabilidades
  conocidas reportadas por npm en ese momento.
- `npm ls --all`: árbol completo válido, sin dependencias ausentes o incompatibles.
- `npm run check`: formato, ESLint sin advertencias, tipos y compilación correctos.
- Resolución de tipos de React, React DOM, Ionic y Express, y del workspace shared
  desde ambos clientes: correcta, mediante comprobaciones en memoria sin añadir
  funcionalidades ni archivos de prueba al proyecto.
- Vite en desarrollo: respuesta HTTP 200 y transformación de la entrada TypeScript.
- Vite preview: respuesta HTTP 200 sobre la compilación generada.
- `npm run start --workspace=@u-scan/api`: salida correcta; la entrada vacía termina
  sin iniciar un servidor HTTP.
- Reglas de Git para dependencias, compilaciones, caché y archivos `.env`: verificadas.

Estas comprobaciones validan el entorno tecnológico. Aún no hay una aplicación
funcional ni pruebas de interfaces, accesibilidad, instalación PWA o lógica de negocio.
Los servidores temporales usados para la verificación se cerraron al terminar.

## Verificación de la fase 3

- 31 pruebas de entorno y cliente HTTP correctas, con respuestas simuladas.
- 7 pruebas de navegador correctas en Edge/Chromium: teclado, foco, rutas, historial,
  recarga directa, pantalla desconocida, reflujo, colores y accesibilidad automática.
- Cero infracciones detectadas por axe en las reglas WCAG A/AA seleccionadas. Esta
  comprobación no equivale a una certificación de conformidad WCAG 2.2 AA.
- Árbol de dependencias válido y auditoría npm con cero vulnerabilidades conocidas.
- Compilación correcta. Vite advierte de un bloque JavaScript principal de alrededor
  de 1.4 MB (319 kB comprimidos con gzip); queda pendiente optimizar la carga antes
  de una publicación de producción.

Los detalles y límites están en [la documentación del frontend](docs/architecture/frontend.md).

## Verificación de la fase 4

- Manifest único, iconos PNG de 192/512 px y maskable, apple-touch-icon de 180 px.
- Registro del SW, instalación evaluada mediante Chromium fuera de incógnito,
  arranque y navegación offline, recuperación de conexión y actualización real.
- Inspección de Cache Storage: únicamente recursos estáticos permitidos; sondas de
  API y rutas privadas no almacenadas ni servidas offline.
- Sin regresiones en las 31 pruebas unitarias y 7 escenarios de frontend anteriores.
- La auditoría de producción (`npm audit --omit=dev`) reporta cero vulnerabilidades.
  La auditoría completa conserva cuatro alertas moderadas en la cadena de compilación
  `vite-plugin-pwa → workbox-build → glob → minimatch`. Se documentan en la guía PWA;
  no se aplicaron correcciones forzadas que rompieran compatibilidad.
- Se mantiene la advertencia de tamaño de Vite: bloque principal de aproximadamente
  1.4 MB (321 kB gzip). La precarga inicial requiere alrededor de 1.4 MiB sin comprimir.
