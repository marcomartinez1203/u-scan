# U-Scan

Aplicación web progresiva (PWA) para la identificación temprana de posibles barreras
de accesibilidad y necesidades de apoyo en estudiantes de primer ingreso de la
Universidad Popular del Cesar – Seccional Aguachica.

## Estado actual

Fase 3: configuración base del frontend. Se conserva la arquitectura aprobada,
con React, Ionic, TypeScript y Vite, navegación web, estilos globales, componentes
reutilizables, variables de entorno y cliente HTTP preparado.

El frontend muestra una pantalla provisional en `/`, una verificación de navegación
en `/verification` y una página para direcciones desconocidas. La prueba de interacción
solo modifica estado local de React; no guarda datos ni consulta el backend.
Las entradas de API y shared siguen vacías y no se inicia un servidor HTTP de backend.

El manifest, el Service Worker, la instalación de la PWA y el funcionamiento sin
conexión quedan pendientes de una etapa autorizada posteriormente, al igual que
las interfaces definitivas, funcionalidades de negocio, autenticación y bases de datos.
El proyecto está destinado a la web multiplataforma; no incluye tecnologías nativas.

Consulta [la arquitectura del frontend](docs/architecture/frontend.md) para ver los
archivos de esta fase, las decisiones, las pruebas y sus límites.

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
| `supabase/migrations` | Carpeta reservada; no hay configuración ni conexión.               |
| `docs`                | Arquitectura, requisitos, base de datos, API y pruebas.            |

Los archivos `.gitkeep` conservan las carpetas vacías en Git. Pueden retirarse cuando
la carpeta correspondiente tenga contenido real.

## Comandos

Ejecutar desde la raíz:

| Comando                                   | Resultado                                                                  |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| `npm run dev` o `npm run dev:pwa`         | Inicia el frontend provisional en `http://127.0.0.1:5173`.                 |
| `npm run dev:api`                         | Observa la entrada TypeScript de la API; todavía no abre un puerto HTTP.   |
| `npm run dev:shared`                      | Compila el paquete compartido y observa sus cambios.                       |
| `npm run build`                           | Compila primero shared, luego API y finalmente PWA.                        |
| `npm run typecheck`                       | Comprueba los tipos de los tres workspaces y la configuración de Vite.     |
| `npm run lint`                            | Ejecuta ESLint sin permitir advertencias.                                  |
| `npm run format`                          | Aplica Prettier.                                                           |
| `npm run format:check`                    | Comprueba el formato sin modificar archivos.                               |
| `npm run check`                           | Comprueba formato, lint, tipos y compilación.                              |
| `npm run preview --workspace=@u-scan/pwa` | Sirve la compilación web en `http://127.0.0.1:4173`.                       |
| `npm run start --workspace=@u-scan/api`   | Ejecuta la entrada compilada; actualmente termina sin iniciar un servidor. |
| `npm ls --all`                            | Comprueba el árbol de dependencias y sus relaciones.                       |
| `npm audit`                               | Consulta las vulnerabilidades conocidas del árbol instalado.               |

Los procesos de desarrollo se ejecutan en terminales separadas y se detienen con
`Ctrl+C`. Antes de consumir contratos de `@u-scan/shared`, ejecutar `npm run build`
y mantener `npm run dev:shared` en otra terminal durante su edición.

## Entorno y pruebas del frontend

La configuración predeterminada permite iniciar el frontend sin un archivo `.env`.
Para personalizarla, copiar `apps/pwa/.env.example` a `apps/pwa/.env.local` y reiniciar
Vite. `VITE_API_BASE_URL` vale `/api` por defecto y `VITE_HTTP_TIMEOUT_MS`, `10000`.
Las variables `VITE_*` son públicas: no deben contener secretos. No hay proxy ni
conexión al backend en esta fase.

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
