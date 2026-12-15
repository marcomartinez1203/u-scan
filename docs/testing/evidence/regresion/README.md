# Subfase 10.2 · Regresión del 15 de diciembre de 2026

[Informe inicial](../../integration-testing.md) · [Registro de incidencias](../../issues-register.md) · [Comprobaciones de navegador y dependencias](verificaciones.txt)

**Entorno.** Windows NT 10.0.26300, Edge 159.0.4402.55 automatizado, Node.js 24.14.0, npm 11.9.0. Hora de Bogotá. Datos sintéticos. Se usó la compilación local de la PWA, la API Express y las RPC sobre PostgreSQL 17 temporal. Las 21 tablas tenían RLS activa y el clúster comenzó sin usuarios. Auth y la interfaz HTTP de PostgREST se simularon. Las pruebas con dispositivos físicos y el servicio alojado siguen en los planes originales.

## INC-01 · X06, X02 y X03

**Estado de la regresión local de X06 · Aprobada.** El envío de la interrupción comienza dentro del evento del navegador. Se usa `fetch` con `keepalive` para que el desmontaje de React no cancele ese aviso. El control de la sesión evita repetirlo si llegan a la vez `visibilitychange` y `pagehide`.

En la primera comprobación tras incorporar el envío inmediato se confirmó el cierre, pero una recarga de Cognitiva todavía podía adelantarse a la petición. Se incorporó una recuperación para esa carrera. Mientras falta confirmación, la pestaña conserva en `sessionStorage` el UUID de intento, la clave de operación y el modo de presentación. Al releer el plan, solo se reenvía sobre el mismo intento activo y autorizado. Se conserva la clave para que la RPC pueda reconocer un duplicado. Los datos transitorios se limpian al confirmar o salir de la cuenta. El marcador no contiene respuestas, estímulos, nombre, correo ni credenciales y queda fuera de Cache Storage.

**Procedimiento.** Con consentimiento sintético vigente, presentar «Recuerda la secuencia» y «Configura tu entorno». Reiniciar explícitamente entre variantes. En cada punto esperar «Retomar», consultar los eventos en PostgreSQL y verificar que se puede volver sin revelar el modelo. En el cierre se contó la interrupción antes de abrir una nueva pestaña. Los recuentos son acumulados por estación.

| Variante | Acción | Cognitiva, eventos / intentos | Tecnológica, eventos / intentos |
| --- | --- | ---: | ---: |
| Recarga | Recargar durante la presentación | 1/1 | 1/1 |
| Aviso perdido | Cancelar el primer POST antes del servidor, comprobar el aviso y recargar | 2/2 | 2/2 |
| Confirmación perdida | Dejar llegar el POST, descartar la respuesta y recuperar el estado | 3/3 | 3/3 |
| Avisos consecutivos | Simular ocultamiento y salida durante el mismo intento | 4/4 | 4/4 |
| Cierre | Cerrar la pestaña, consultar y reabrir | 5/5 | 5/5 |

[Registro de PostgreSQL y HTTP](interrupciones.json). Diez presentaciones, diez interrupciones, cero respuestas y cero omisiones de ejercicio. Las 85 respuestas API observadas llevaron `no-store`. Tras la retirada del consentimiento la estación anterior devolvió 403. El [caso automatizado de recuperación](../../../../apps/pwa/tests/interruption.spec.ts) comprueba el envío inmediato, la misma clave al reintentar, el aislamiento de otro intento y la limpieza al salir.

**Límite.** Si el sistema termina el proceso sin emitir eventos y sin posibilidad de transmitir, no se puede asegurar el registro de la salida. Un intento abierto en el servidor se identifica al retomarlo y exige reinicio. No se deducen la hora de interrupción, la duración de la exposición ni la intención del estudiante. Repetir D02 y D04 en equipos reales.

## INC-02 · A03

**Estado · Aprobada en las dimensiones ensayadas.** En Bienvenida se probaron 393 px al 100 % y 320 y 640 px con la fuente raíz al 200 %. La cabecera redistribuye los controles según el ancho disponible. En formato compacto el botón de accesibilidad conserva su nombre accesible y muestra el icono. Se ajustó el espacio del título sin reducir el tamaño solicitado.

El [caso de reflujo](../../../../apps/pwa/tests/frontend.spec.ts) comprueba los límites de los controles y que ninguna palabra del título ni de la navegación se divida entre líneas. Se revisaron las capturas a [320 px](A03-320-doble.png) y [640 px](A03-doble.png). Falta M01 con zoom real y teclado físico.

## INC-03 · T01, P01 y P02

**Estado · Aprobada.** La auditoría inicial con la caché local omitió los cuatro avisos. Se comprobó la cadena real y se consultó el registro en línea. Se fijó Workbox Build 7.4.1 como dependencia de desarrollo raíz para que npm aplique la excepción de glob solo a esa versión de Workbox en el monorepositorio. No se añadió un segundo Workbox al paquete de ejecución.

La nueva cadena resuelve glob 14.0.9 y minimatch 11.0.12. Se verificaron la [corrección de glob](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) y la [de minimatch](https://github.com/advisories/GHSA-c859-jr93-m5j4). Las dos consultas de auditoría en línea informaron cero vulnerabilidades. La simulación de instalación con el archivo de bloqueo, la generación del SW y las cuatro pruebas PWA pasaron. Se mantuvieron las 48 entradas de precaché.

## Alcance de la regresión

Se conservaron los resultados XP del corte inicial. La compilación del monorepositorio, TypeScript, ESLint y las 32 pruebas de Vitest pasaron. La ejecución dirigida de Playwright pasó 27 casos de autenticación, interfaz, interrupciones, Cognitiva y Tecnológica, incluidos UI-13, UI-16, UI-17 y UI-49. X05 se cubrió en la parte afectada mediante pérdida de envío y de confirmación, junto a la prueba de reconciliación de respuesta de Cognitiva. No se repitió el recorrido completo de Visual. Se desactivó el proxy a la API de desarrollo solo en el modo de pruebas e2e. La última ejecución no registró errores de reenvío al cerrar Playwright.

Para reproducir las suites de navegador usar Edge instalado y la configuración de ensayo, desde la raíz.

```powershell
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm.cmd run test:e2e -w @u-scan/pwa -- interruption.spec.ts cognitive.spec.ts technological.spec.ts frontend.spec.ts auth.spec.ts
npm.cmd run test:pwa -w @u-scan/pwa
```

La serie PostgreSQL se ejecutó por separado con el ejecutor temporal de 10.2. Los dos comandos anteriores ejecutan pruebas de navegador. El registro conserva el resultado SQL de la serie local.
