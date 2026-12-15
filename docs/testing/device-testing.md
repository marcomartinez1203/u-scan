# Dispositivos y PWA · U-Scan 10.2

**Corte del 14 de diciembre de 2026, America/Bogota.** Los [entornos de integración](integration-testing.md) utilizaron Windows NT 10.0.26300 y Edge 159.0.4402.55 sin interfaz gráfica. M emuló el perfil táctil Pixel 5 a 393 × 727. D usó ventanas de escritorio y anchos de 320, 640 y 1280 píxeles CSS. No se abrió la aplicación en un teléfono físico, en Safari ni desde una instalación del sistema.

## Resultados observados

Se complementaron las cuatro pruebas PWA de [10.1](test-inventory.md) con una sesión que llegó hasta Bienestar y una actualización durante la pérdida de red. Se usó el Service Worker de la compilación y orígenes locales de ensayo.

| ID y objetivo | Entorno, precondiciones y procedimiento | Esperado | Obtenido y evidencia | Estado |
| --- | --- | --- | --- | --- |
| P01 · Proteger la caché | M, trabajador activo. Tras completar E01–B04 revisar claves y rutas de Cache Storage. Durante E07 cortar la red y abrir la orientación. | Solo archivos públicos, sin API ni participación disponible fuera de línea. | [Registro](evidence/recorrido/registro.json). 48 entradas, cero rutas de API y cero fuera de archivos estáticos previstos. Desaparecieron los conteos y se abrió la orientación pública. | Aprobada |
| P02 · Instalabilidad técnica y actualización | D, perfil privado y perfil normal temporal. Consultar manifiesto, decodificar iconos e inspeccionar diagnóstico de instalación. En la sesión privada variar en memoria un comentario del SW, solicitar actualización, desconectar, reconectar y aceptar. | Perfil normal sin impedimentos detectados. La versión espera consentimiento y se activa al confirmarla. | [Mediciones](evidence/escritorio/registro.json). Cero errores en perfil normal. En privado solo apareció in-incognito. El trabajador controlaba la página, permaneció [en espera sin red](evidence/escritorio/P02-espera.png) y tras aceptar recargó Bienvenida sin versión pendiente. | Aprobada |

- Manifest observado con nombre U-Scan, inicio en `/` y modo `standalone`. Se decodificaron cuatro iconos, convencionales y maskable, con dimensiones reales 192 × 192 y 512 × 512. El diagnóstico de Chromium no prueba instalación ni apariencia del icono recortado.
- El [archivo de configuración](../../apps/pwa/vite.config.ts) limita la navegación de respaldo a inicio, verificación y pantalla sin conexión. En P01 se inspeccionaron las rutas de caché. En paralelo se verificó `no-store` en las respuestas de Express. La persistencia de sesión del SDK es independiente de Cache Storage.
- X02, X03 y X06 distinguen simulación de visibilidad, dos contextos aislados y cierre real de pestaña en escritorio. Falta la suspensión efectiva por el sistema móvil. El sonido se reprodujo mediante el motor del navegador sin comprobación humana de volumen o inteligibilidad.

## Matriz manual pendiente

Cada fila es una prueba con los pasos comunes y la variante de apertura indicada. La fecha corresponde al corte de planificación. La versión exacta del dispositivo, sistema, navegador y fecha de ejecución se anotarán en la [ficha manual](evidence/ficha-manual.md). Sin evidencia física adjunta.

| ID y objetivo | Dispositivo, sistema y navegador | Variante y resultado esperado | Resultado obtenido y observaciones | Estado |
| --- | --- | --- | --- | --- |
| D01 · Navegación táctil | Teléfono Android, Chrome normal | Abrir URL HTTPS en pestaña. Comprobar que la ruta es usable sin instalar, que se ofrece instalación cuando corresponda y que el audio responde al toque. | Sin Android físico. | Pendiente de ejecución |
| D02 · Apertura instalada | Mismo Android y Chrome | Desde el menú elegir instalar, confirmar, cerrar Chrome y abrir el icono. Verificar ventana independiente, icono, retorno desde recientes y botón Atrás. | Instalación no observada. | Pendiente de ejecución |
| D03 · Safari | iPhone, iOS y Safari | Abrir HTTPS en pestaña normal. Validar barras dinámicas, áreas seguras, teclado, rotación y reproducción iniciada por el usuario. | Sin iPhone físico. | Pendiente de ejecución |
| D04 · Acceso de inicio | Mismo iPhone y Safari | Compartir, añadir a pantalla de inicio y abrir desde el icono como aplicación web. Comprobar arranque, sesión propia, suspensión y reapertura. | Apertura en iOS no observada. | Pendiente de ejecución |
| D05 · Escritorio | Computador con Windows, Chrome o Edge en perfil normal | Verificar pestaña y opción de instalación. Con perfil de ensayo permitido, instalar, abrir desde el sistema y repetir el flujo con teclado y ratón. | P02 aporta diagnóstico. Falta instalación y uso manual. | Pendiente de ejecución |

### Secuencia para cada combinación

**Preparación.** Usar una URL HTTPS de ensayo autorizada y separada del sitio operativo. Registrar revisión, modelo, versiones, orientación, idioma, escala, red y modo. Usar cuentas sintéticas exclusivas con catálogos y permisos de prueba. Si falta el entorno de R01, completar primero la parte pública y marcar los pasos dependientes como bloqueados. Usar un perfil limpio de prueba. No borrar datos de otras aplicaciones o perfiles.

1. **Apertura.** Ejecutar la variante D01–D05. Guardar una captura recortada de bienvenida y del icono si corresponde. Comprobar nombre, colores, encuadre, área segura y ausencia de barras ficticias. Registrar el mensaje literal si no se ofrece instalar. La sesión del navegador y la de una aplicación instalada se evalúan por separado.
2. **Ingreso y persistencia.** Iniciar sesión, cerrar la vista y reabrir en el mismo modo. Verificar identidad y estado tras la revalidación. Cerrar sesión y comprobar que Atrás no recupera datos privados. Cambiar de cuenta y verificar aislamiento. Reingresar con el titular de ensayo.
3. **Controles y pantallas.** Revisar perfil, consentimientos y mapa/lista. Girar y cambiar tamaño de texto. Con teclado virtual abierto, comprobar que los campos, mensajes y confirmaciones siguen alcanzables. Verificar objetivos táctiles adyacentes, foco visible y pie de navegación sin tapar acciones. Usar el [protocolo de accesibilidad](manual-accessibility.md) si corresponde.
4. **Estaciones.** Con consentimiento de prueba vigente abrir una actividad de cada estación. Repetir A04, escoger una respuesta sintética y cotejar el progreso después de recargar. En Auditiva iniciar con volumen cómodo, probar altavoz y auriculares, repetir e interrumpir el sonido. Registrar si se oye, si se corta al salir y si el retorno exige una nueva acción. No guardar la respuesta.
5. **Segundo plano y segundo dispositivo.** En memoria y campus cambiar de aplicación, bloquear pantalla, volver y, en otra prueba, cerrar la aplicación. Cotejar presentación, interrupción, reinicio y avance antes y después, según X06. Abrir la misma cuenta en otro equipo, revalidar consentimiento y verificar el último progreso confirmado. Retirar la autorización de ensayo y comprobar denegación en el otro equipo al releer.
6. **Pérdida de red.** Con el SW activo, desconectar después de consultar participación. Verificar aviso, ocultamiento de información privada y acceso a contenido público previamente disponible. Intentar una acción que necesite servidor. No debe anunciar éxito. Reconectar, consultar de nuevo y contrastar con el último estado confirmado, sin duplicados.
7. **Actualización.** En un origen de ensayo con dos compilaciones autorizadas, dejar abierta la primera y poner a disposición la segunda. Comprobar que se puede aplazar, volver y aceptar al terminar una operación. Verificar recarga, versión activa y persistencia. Si no se dispone de dos versiones, registrar ese paso como bloqueado. No desplegar en producción.
8. **Caché y cierre.** En herramientas de aplicación de Chromium o inspector web de Safari conectado al equipo de ensayo, revisar solo nombres y clases de recursos de Cache Storage y el estado del SW. Confirmar ausencia de API, Auth, participación, solicitudes, respuestas y datos personales. Revisar la directiva de caché sin copiar cabeceras privadas. Si no hay inspector, dejar esa verificación pendiente. Cerrar sesión, verificar rutas protegidas y retirar exclusivamente la instalación de prueba cuando corresponda.

Para cada paso registrar **esperado, observado, estado y evidencia**. Conservar capturas depuradas y conteos por tipo de recurso. Evitar exportaciones HAR, volcados de almacenamiento y grabaciones de credenciales. Si aparece información ajena o sensible, parar la prueba y registrar el incidente sin reproducir esos datos.
