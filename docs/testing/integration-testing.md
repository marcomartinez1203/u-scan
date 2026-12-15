# U-Scan · Pruebas integrales de la subfase 10.2

## R01 · Ensayo transitorio sobre PostgreSQL alojado

**15 de diciembre de 2026, Bogotá.** [Registro depurado](evidence/supabase-rollback.json). Se confirmó que la PWA y la API apuntan al mismo proyecto, con 15 migraciones y 21 tablas protegidas por RLS. El servicio Auth requiere confirmación de correo. Dos llamadas anónimas a PostgREST para consultar permisos y el panel devolvieron 401.

**Aprobada la integración con la base alojada dentro de la transacción.** Se ejecutaron la PWA y Express locales con Edge 159.0.4402.55 en Windows, emulación móvil para el estudiante y escritorio para Bienestar. El adaptador de ensayo simuló Auth y transportó las RPC a la misma transacción PostgreSQL con identidades sintéticas y rol autenticado. Los catálogos, roles y consentimientos de ensayo fueron transitorios. Se verificó que la declaración del perfil no otorgara matrícula. Tras vincular al titular de prueba se aceptó el tamizaje, se completaron las cuatro estaciones con 12 respuestas cada una y se releyó el historial. La prueba de desconexión ocultó la participación. Con autorización independiente se solicitó apoyo, se asignó responsable y se verificaron revisión, inicio, cierre e historial. Un profesional ajeno recibió 404. Las 259 respuestas de la API incluyeron `no-store`. Se comprobó el cierre de sesión.

**Reversión comprobada.** Antes de revertir se contaron 48 respuestas, cuatro estaciones cerradas, un recorrido completado y una solicitud finalizada. Una consulta posterior al `ROLLBACK` confirmó cero cuentas, vínculos, roles, programas, periodos, opciones, documentos, respuestas y solicitudes de ensayo.

R01 sigue bloqueada para el circuito íntegramente alojado. Sin buzón de ensayo ni identidades aprovisionadas, quedaron fuera el correo y la sesión reales de Auth, el acceso autenticado por PostgREST y la persistencia entre transacciones confirmadas. No se ejecutó el procesador privado de indicadores en el proyecto alojado. R02 conserva el bloqueo del catálogo de actuaciones. Este ensayo amplía la evidencia de R01 sin duplicar casos del corte original.

**Seguimiento del 15 de diciembre.** X06 pasó en la [regresión de ambas estaciones](evidence/regresion/README.md). El cuadro y las fichas siguientes conservan la ejecución inicial. Tras la corrección quedan 30 comprobaciones aprobadas en el alcance local, dos bloqueadas y nueve pendientes, sin sumar la repetición como caso nuevo.

**14 de diciembre de 2026 · America/Bogota · revisión 35e34c395e4410f161aab1c8d73086e6caf7b51b**

El recorrido local llegó desde el alta de ensayo hasta el historial de acompañamiento. Se confirmaron 48 respuestas y 16 cálculos privados. Al cerrar la pestaña en mitad de dos ejercicios, el servidor conservó la presentación sin un evento explícito de interrupción. La reapertura exigió reiniciar el ejercicio. Sigue pendiente demostrar el recorrido en el servicio alojado y con equipos físicos.

| Alcance | Aprobada | Fallida | Bloqueada | Pendiente de ejecución |
| --- | ---: | ---: | ---: | ---: |
| Entorno, recorrido, Bienestar y alternativas · T, E, B, X, R | 22 | 1 | 2 | 0 |
| [Accesibilidad](manual-accessibility.md) · A, M | 5 | 0 | 0 | 4 |
| [Dispositivos y PWA](device-testing.md) · P, D | 2 | 0 | 0 | 5 |
| **Total de comprobaciones de 10.2** | **29** | **1** | **2** | **9** |

Se cuentan 30 comprobaciones ejecutadas en los entornos disponibles. Cada ID agrupa pasos de un escenario. Las 116 pruebas del [inventario XP](test-inventory.md) conservan sus resultados en [10.1](final-audit.md) y quedan fuera de este conteo. Las observaciones y los bloqueos se priorizan en el [registro de incidencias](issues-register.md).

## Cómo leer las fichas

La fecha del corte, este entorno común, el código de dispositivo, el registro de la sección y cada fila forman una ficha. En cada fila se indican el objetivo, la precondición, el procedimiento, lo esperado, el resultado, las observaciones y el estado. Para los casos pendientes y bloqueados la fecha corresponde a la planificación. Completar la [ficha manual](evidence/ficha-manual.md) al ejecutarlos.

- **H**. Host Windows NT 10.0.26300, Node.js 24.14.0 y npm 11.9.0. Navegador no aplicable en comprobaciones de terminal.
- **M**. Mismo host, Edge 159.0.4402.55 sin interfaz gráfica, perfil táctil Pixel 5 emulado, 393 × 727 píxeles CSS. El sistema anfitrión sigue siendo Windows.
- **D**. Mismo Edge y host, escritorio automatizado de 1280 × 880 salvo tamaño indicado. Playwright condujo el navegador. Los perfiles de cada rol se aislaron salvo el cambio intencionado de cuenta en X07.

**Integración local.** Se sirvió en loopback la compilación de producción con configuración de ensayo, Express y SDK de Supabase reales. Un adaptador local simuló Auth y la capa HTTP de PostgREST. Las RPC se ejecutaron sobre PostgreSQL 17 temporal con identidad de ensayo y rol `authenticated`. Se aplicaron las 15 migraciones a clústeres nuevos. Cada serie comenzó con cero usuarios y 21 de 21 tablas con RLS activa. La preparación y los recuentos usaron una conexión local de control. El procesador usó su rol privado. La comprobación de firmas, correo y permisos en la infraestructura alojada queda en R01.

Se prepararon identidades sintéticas para titular, segundo estudiante, coordinación, profesional y otro profesional. Solo en el clúster temporal se habilitaron programa, periodo, documentos separados de ensayo y una opción de apoyo QA102. Se creó el vínculo desde la preparación institucional de prueba, fuera del formulario. Los clústeres se retiraron al terminar. No se copiaron datos de producción ni se escribieron registros en Supabase.

| ID y objetivo | Precondición y procedimiento | Esperado | Obtenido y evidencia | Estado |
| --- | --- | --- | --- | --- |
| T01 · H · Compilar | Desde la raíz, compilar shared y API con npm y la PWA con configuración sintética y salida aislada. | TypeScript, paquetes y SW generados sin error. | [Compilación](evidence/entorno/compilacion.txt) con Vite 8.4.2, 361 módulos y 48 entradas de precaché. | Aprobada |
| T02 · H · Comprobar conectividad alojada | Con la configuración existente ejecutar `npm run check:supabase -w @u-scan/api`. Consultar ajustes públicos de Auth y `SELECT 1` por TLS. | Ambos servicios contestan. | [Auth y PostgreSQL OK](evidence/entorno/conexion.txt). Alcance de solo lectura. | Aprobada |

Para repetir T01, usar el origen de Auth reservado para el adaptador de ensayo, una clave pública de prueba y API relativa. Los comandos de compilación fueron los siguientes.

```powershell
npm.cmd run build -w @u-scan/shared
npm.cmd run build -w @u-scan/api
npm.cmd run build -w @u-scan/pwa -- --outDir test-results/phase102-dist
```

## Recorrido del estudiante

[Registro de E01–E09, B01–B04, X01 y P01](evidence/recorrido/registro.json). La prueba encadenó las pantallas del estudiante y Bienestar. E09 ocurre después de B04. Se adaptaron temporalmente las rutinas locales de [recorrido móvil](../../apps/api/tests/visual-mobile.mjs), [motor](../../apps/api/tests/indicator-integration.mjs) y [panel](../../apps/api/tests/institutional-integration.mjs). Los registros recogen la ejecución de 10.2. Ejecutar las suites originales por separado no reproduce toda la secuencia.

| ID y objetivo | Precondición y procedimiento | Esperado | Obtenido y observaciones | Estado |
| --- | --- | --- | --- | --- |
| E01 · M · Alta y perfil | Sin vínculo, registrarse, confirmar por PKCE simulado, declarar programa y periodo, recargar, salir, vincular externamente y volver a entrar. | La declaración persiste sin acreditar matrícula. Solo el vínculo habilita el recorrido. | Alta sin permiso estudiantil. POST de perfil 201, una declaración y cero vínculos antes de la intervención local. Tras el nuevo ingreso se abrió Autorizaciones. | Aprobada |
| E02 · M · Tamizaje | Con E01, aceptar y confirmar solo tamizaje. Abrir Mi recorrido e iniciar. | Se inicia una sesión por decisión confirmada. | Decisión e inicio 200. El mapa mostró sesión en curso. Apoyo siguió separado. | Aprobada |
| E03 · M · Visual | Con E02, abrir práctica, contestar las cuatro actividades, pausar en la segunda, recargar, ampliar y terminar. | Recuperar y conservar 12 respuestas y avance 1/4. | 12 confirmaciones y nodo completado al recargar. [Vista](evidence/recorrido/E03-visual.png). | Aprobada |
| E04 · M · Auditiva | Con sesión activa, hacer prueba de sonido, pausar, recargar, pedir ayuda, ampliar, reproducir, repetir y completar. | Eventos diferenciados y avance 2/4. | 12 reproducciones de ejercicio, 4 repeticiones, 1 ayuda, 1 adaptación y 12 respuestas. [Vista](evidence/recorrido/E04-auditiva.png). Audición física pendiente. | Aprobada |
| E05 · M · Cognitiva | Completar las cuatro actividades, ocultar el modelo y solicitar un reinicio de memoria. | Reconstrucción sin modelo y avance 3/4. | 12 confirmaciones, reinicio explícito y progreso recuperado. [Exposición](evidence/recorrido/E05-memoria.png). | Aprobada |
| E06 · M · Tecnológica | Completar navegación, formularios, archivos de práctica y preferencias simuladas. Cerrar estación y recorrido. | 12 respuestas más y recorrido finalizado. | 12 confirmaciones tecnológicas. Consulta SQL del titular con 48 respuestas en estaciones cerradas y sesión finalizada. | Aprobada |
| E07 · M + H · Participación y cálculo privado | Con sesión finalizada, abrir cada detalle y el histórico tras recarga. Desconectar y consultar orientación. Ejecutar el procesador privado por estación con metodología 0.1. | Cuatro detalles de 12, orientación pública accesible sin red y 16 registros privados distintos. | [Resumen](evidence/recorrido/E07-participacion.png) con cuatro actividades por estación y tres respuestas por actividad. Se ocultaron los conteos sin conexión. El motor confirmó 16 filas disponibles. Se consultó participación antes del procesamiento, que es independiente. | Aprobada |
| E08 · M · Apoyo | Con red de nuevo, explorar opciones, elegir QA102, aceptar acompañamiento, confirmar envío y consultar estado. | Solo mostrar la solicitud tras confirmación. | POST 201, lectura 200 y opción de cancelación visible. El mismo caso pasó a B01. | Aprobada |
| E09 · M · Salida | Tras B04 cerrar sesión y reabrir la ruta protegida. | Se elimina la sesión local y se exige ingreso. | Sin clave de sesión del SDK en almacenamiento local y redirección al ingreso. | Aprobada |

Los recuentos de E07 describen participación. Las fichas experimentales quedaron en la base de ensayo. No se activaron interpretaciones, puntuaciones ni remisiones.

## Bienestar Universitario

| ID y objetivo | Precondición y procedimiento | Esperado | Obtenido y observaciones | Estado |
| --- | --- | --- | --- | --- |
| B01 · D · Recepción | Con E08, ingresar como coordinación, desplegar la tabla de estadísticas y abrir bandeja. | Un pendiente sin asignar, sin indicadores del estudiante. | [Resumen](evidence/recorrido/B01-resumen.png) con una abierta, una sin asignar, cero en revisión y cero en acompañamiento. | Aprobada |
| B02 · D · Asignación | Seleccionar profesional, abrir confirmación, cancelar con Escape, reabrir y confirmar. Consultar desde un tercero. | Foco restaurado, una asignación y caso inaccesible al tercero. | El botón recuperó foco. Bandeja ajena vacía y detalle 404. Un evento de asignación en B04. | Aprobada |
| B03 · D + M · Seguimiento y límite del catálogo | Con B02, ingresar como responsable, iniciar revisión y acompañamiento, inspeccionar actuaciones y consultar como titular. | Coincidencia de estado y bloqueo sin códigos aprobados. | Estado en acompañamiento para ambos. [Catálogo pendiente](evidence/recorrido/B03-catalogo.png). La escritura se evalúa por separado en R02. | Aprobada |
| B04 · D + M · Cierre y auditoría | Finalizar, consultar historial del estudiante y cruzar eventos con auditoría por revisión. | Finalizada, cinco revisiones ordenadas y una auditoría por cambio institucional. | Creación, asignación, revisión, inicio y fin. Cuatro asientos institucionales, uno por cada revisión 2–5. | Aprobada |
| B05 · D · Reasignación y retirada | En un caso independiente, asignar a A y después a B. Retirar apoyo desde otra sesión. Intentar revisar desde el detalle ya abierto. | Solo el responsable vigente accede. Sin autorización no se escribe. | [Registro](evidence/alternativas/registro.json) con lecturas A/B 200/404, 404/200 y 404/404. [Revisión rechazada](evidence/alternativas/B05-retirada.png) con 409. Persistieron creación y dos asignaciones. | Aprobada |

## Escenarios alternativos

| ID y objetivo | Precondición y procedimiento | Esperado | Obtenido y observaciones | Estado |
| --- | --- | --- | --- | --- |
| X01 · D · Apoyo independiente | Segundo estudiante vinculado, rechazar tamizaje, autorizar apoyo, solicitar y cancelar. | Sin sesión de tamizaje y con cancelación registrada. | [Recorrido](evidence/recorrido/registro.json) con cero sesiones de ese titular y una cancelación. | Aprobada |
| X02 · D · Ocultamiento y recuperación | En memoria y campus con ejercicio presentado, simular `visibilitychange` con documento oculto. Volver, retomar y reiniciar. | Registrar interrupción y evitar respuesta automática. | [Interrupciones](evidence/interrupciones/registro.json) con un POST 200 y un evento por estación. Cero respuestas al final de la serie. | Aprobada |
| X03 · D + M · Retirada entre sesiones | Con una sesión parcial, entrar en otro contexto con la misma identidad. Retirar tamizaje desde el primero y releer la estación anterior desde el segundo. | El segundo pierde acceso. | [Antes](evidence/interrupciones/X03-contexto.png) y [después](evidence/interrupciones/X03-retirada.png). GET auditivo 403 y mapa sin sesión activa. Cambio físico pendiente. | Aprobada |
| X04 · D · Omisión y participación parcial | Con tamizaje vigente omitir las cuatro actividades auditivas. En Visual confirmar una respuesta mediante X05 y omitir el resto. | Una estación omitida y otra parcial. | [Base](evidence/alternativas/registro.json) con ambas cerradas, [Auditiva](evidence/alternativas/X04-omitida.png) con cero respuestas y [Visual](evidence/alternativas/X04-parcial.png) con una. | Aprobada |
| X05 · D · Confirmación perdida | Al responder en Visual, dejar llegar el POST y cortar su respuesta en el navegador. Volver a consultar sin repetir el envío. | Evitar éxito prematuro y duplicación. | El servidor respondió 200. La pantalla pidió [volver a consultar](evidence/alternativas/X05-duda.png). Relectura 1/3 y un único registro final en X04. | Aprobada |
| X06 · D · Trazabilidad de salida | Durante una exposición cognitiva y una actividad tecnológica recargar directamente y, en otra serie, cerrar la pestaña, consultar eventos y reabrir la ruta. | Conservar evidencia explícita de la interrupción y exigir reinicio. | [Recarga](evidence/interrupciones/registro.json) sin POST de interrupción antes del reinicio. [Cierre](evidence/cierre/registro.json) con una presentación y cero interrupciones por estación. La recuperación sí exigió reiniciar. Alcance del fallo en INC-01. | Fallida |
| X07 · D · Aislamiento y expiración | Tras X06 salir y entrar con otro titular en el mismo navegador. Aceptar tamizaje, leer la estación del anterior, simular expiración y denegar renovación. | Inicio limpio, acceso ajeno denegado y vuelta al ingreso. | [Registro](evidence/cierre/registro.json) con recorrido nuevo, detalle 403, renovación simulada 400 e ingreso requerido. UI-07 de 10.1 cubre la renovación favorable simulada. | Aprobada |

## Verificación alojada y actuaciones

| ID y objetivo | Entorno y precondición ausente | Procedimiento y resultado esperado | Obtenido y evidencia | Estado |
| --- | --- | --- | --- | --- |
| R01 · D + M · Integración con Supabase real | Proyecto aislado autorizado con Auth, correo de ensayo, PostgREST, catálogos, versiones de prueba y roles. | Repetir I1–I5 del [plan](validation-plan.md) solo en los puntos que cambian al utilizar el proveedor real. Comprobar entrega y recuperación de correo, renovación, vinculación, cambio de versión y revalidación entre equipos. Contrastar las escrituras confirmadas con el historial del titular y los accesos por rol. Verificar en canal privado que el reproceso no duplica fichas ni las expone. | Solo conectividad T02. El [corte de configuración](final-audit.md) y la ausencia de un entorno de escritura autorizado impiden atribuir E01–X07 al servicio alojado. | Bloqueada |
| R02 · D · Registrar actuación | Caso en acompañamiento y vocabulario aprobado para ensayo. | Elegir un código autorizado, confirmar, recargar y verificar un evento y su auditoría. Comprobar que otro profesional no puede registrarlo. | B03 mostró el [aviso de catálogo](evidence/recorrido/B03-catalogo.png). No se habilitaron códigos. | Bloqueada |

## Lectura de las evidencias

Las cuatro series finales registraron 272, 107, 81 y 39 respuestas HTTP de Express respectivamente. Las **499** incluyeron `Cache-Control: no-store`. Hubo 487 respuestas 2xx, dos 400 por cargas inválidas, dos 401 sin sesión, dos 403, cinco 404 de autorización y un 409 al operar sobre un caso desautorizado. La renovación simulada 400 pertenece al adaptador de Auth y queda fuera del total. Las rutas de Express pueden aparecer relativas a su router. Las pruebas de conectividad, los intentos de ajuste del adaptador y las consultas internas de control tampoco se suman.

Los primeros ensayos ajustaron la espera del servidor local, el total de paginación de los catálogos y la espera de controles habilitados. Esos intentos se excluyeron del conteo. Las capturas son auxiliares. La escritura se comprobó con HTTP, relectura o consulta en PostgreSQL. Los registros reducidos omiten secretos, identificadores personales y contenido de respuestas. No se realizó despliegue, pilotaje ni cambio de producto.
