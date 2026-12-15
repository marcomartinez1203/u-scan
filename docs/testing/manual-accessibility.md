# Accesibilidad de U-Scan · Subfase 10.2

**Seguimiento del 15 de diciembre.** La [regresión de INC-02](evidence/regresion/README.md) documenta la corrección de los cortes de palabras detectados en A03. Las observaciones y capturas del corte inicial se conservan para comparar.

**Corte del 14 de diciembre de 2026, Bogotá.** Se usaron los [entornos D y M](integration-testing.md) en Windows y Edge 159.0.4402.55, la compilación local y datos QA102. Se inspeccionaron capturas, estructura accesible y medidas del navegador. El teclado, los eventos de red y las preferencias se controlaron mediante Playwright. La evaluación por una persona con teclado físico y lectores de pantalla sigue pendiente. **Sin dictamen de conformidad WCAG.**

Como referencia se emplearon [WCAG 2.2 del W3C](https://www.w3.org/TR/WCAG22/) y la [explicación del criterio 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). El objetivo es AA. Se aprovechó la cobertura previa de UI-07, UI-13, UI-19–22, UI-48–50 y los análisis automatizados del [inventario](test-inventory.md).

## Comprobaciones realizadas

Los IDs A corresponden a verificaciones técnicas acotadas. Las [mediciones de escritorio](evidence/escritorio/registro.json), el [registro del recorrido](evidence/recorrido/registro.json) y los [eventos de las estaciones](evidence/interrupciones/registro.json) forman parte de las fichas.

| ID y objetivo | Precondición y procedimiento | Esperado | Obtenido y límites | Estado |
| --- | --- | --- | --- | --- |
| A01 · D · Foco y teclado | Bienvenida a 1280 × 820. Recorrer con Tab, Enter, Shift+Tab y Escape. En perfil limpio activar el salto. Repetir Escape al asignar en B02. | Salto al contenido, orden previsible, activación y vuelta al control de origen. | Salto a main-content. [Foco de 3 px](evidence/escritorio/A01-foco.png), [diálogo](evidence/escritorio/A01-dialogo.png) con cierre y enlace operables. Escape devolvió el foco en ambos flujos. Ver observación del límite del diálogo. | Aprobada |
| A02 · D + M · Etiquetas y validación | Ingreso a 640 × 820 e identificación del estudiante sin datos. Enviar vacíos y revisar árbol y foco. | Nombres de campos y foco en el primero inválido. | [Ingreso](evidence/escritorio/A02-ingreso.png) con encabezado, correo, contraseña y botón identificables. Foco en correo y, en identificación, en Programa académico. Falta oír el anuncio. | Aprobada |
| A03 · D · Reflujo, tamaño y movimiento | Sobre bienvenida medir a 320 × 760 y 640 × 820 con raíz de 16 y 32 px según captura. Emular movimiento reducido. | Sin desplazamiento horizontal general, controles utilizables y transición reducida. | [320](evidence/escritorio/A03-320.png), [320 con texto doble](evidence/escritorio/A03-320-doble.png) y [640 con texto doble](evidence/escritorio/A03-doble.png). Desbordamiento exterior 0. Transición del enlace principal de 0,16 s a 0 s. Persisten cortes de palabras, INC-02. | Aprobada |
| A04 · D · Controles comunes | Con tamizaje vigente, abrir un ejercicio por estación. Activar ayuda, volver, pausar, recargar, reanudar, ampliar, omitir y recargar de nuevo. | Mantener progreso sin producir una respuesta. | Una ayuda, pausa y omisión de ejercicio en cada estación. Las cuatro recuperaron 1/3. Una sesión y cero respuestas. Ayuda, regreso, pausa y omisión activados con Enter tras habilitarse. | Aprobada |
| A05 · D + M · Contraste y redundancia | Obtener estilos efectivos de bienvenida y revisar etiquetas de participación, avance y estado institucional. | Texto de muestra con contraste de al menos 4,5 a 1 y estados comprensibles sin depender del color. | Las cuatro parejas medidas superaron 4,5. El [avance](evidence/interrupciones/A04-cognitive.png), la [participación](evidence/recorrido/E07-participacion.png) y la [tabla institucional](evidence/recorrido/B01-resumen.png) incorporaron texto o cantidades. | Aprobada |

**Orden registrado en A01.** Salto al contenido → marca U-Scan → Bienvenida → Mi recorrido → Ingresar → Accesibilidad → Explorar mi recorrido → Cómo funciona. Al abrir se enfocó Cerrar y luego Ver mi recorrido. Un Tab adicional dejó el documento sin un control activo identificado. Shift+Tab volvió al enlace y después al cierre. No se observó activación del contenido de fondo. M01 debe distinguir el paso por la interfaz del navegador de una fuga de foco y comprobar que ninguna barra o aviso oculte el foco.

**Alcance de A03.** En los 14 elementos medidos de bienvenida no se observaron cajas menores de 24 × 24 píxeles CSS. La revisión abarcó enlaces, botones, entradas, selectores y resúmenes visibles. Falta comprobar separación, gestos y excepciones en los demás estados. En el contenedor ilustrado hubo excedente interno de 84 px a 320 y de 486 px a 320 con texto doble. El documento, main, la envoltura y las acciones dieron 0. Con perfil normal, los textos y controles muestreados quedaron dentro del ancho disponible. Duplicar la fuente raíz es una prueba de estrés. M01 incluye el zoom real del navegador.

| Texto sobre fondo | Relación de luminancia |
| --- | ---: |
| Principal #172E27 sobre #EDF5E5 | 12,90 a 1 |
| Secundario #52645B sobre #EDF5E5 | 5,64 a 1 |
| Verde #087B43 sobre #EDF5E5 | 4,79 a 1 |
| Blanco #FFFFFF sobre botón #087B43 | 5,35 a 1 |

Se usó la luminancia relativa sRGB de los colores computados, con (L mayor + 0,05) / (L menor + 0,05). La muestra excluye gradientes, imágenes, estados deshabilitados y estímulos de evaluación.

## Estaciones y condiciones metodológicas

| Captura tras recuperación | Alcance observado | Por comprobar presencialmente |
| --- | --- | --- |
| [Visual](evidence/interrupciones/A04-visual.png) | Lee el aviso, ampliación, omisión y relectura. E03 incluye respuestas con ampliación. | Distinguir legibilidad de controles de la percepción del estímulo. Revisar foco al cambiar escala. |
| [Auditiva](evidence/interrupciones/A04-auditory.png) | Identifica el sonido. E04 registró adaptación, ayuda y repeticiones independientes. | Comprobar mezcla del lector con el audio, auriculares y recuperación de salida. No inferir audibilidad de un evento de reproducción. |
| [Cognitiva](evidence/interrupciones/A04-cognitive.png) | Recuerda la secuencia, reinicios y cambio de presentación. | Confirmar que el lector deja de exponer el modelo oculto y que anuncia posiciones y orden. |
| [Tecnológica](evidence/interrupciones/A04-technological.png) | Configura tu entorno, cambio de presentación y reinicio del campus. | Probar teclado, selectores, radio, adjuntos simulados y retorno de foco sin depender de arrastre. |

En A04 la omisión no demuestra que una adaptación se haya guardado en una respuesta. Los eventos de presentación y la evidencia de E04 se informan por separado. Si una ayuda revela la respuesta, altera el tiempo de exposición o cambia el canal sensorial, documentar la condición y detener ese ejercicio de prueba. No cambiar reglas ni afirmar equivalencia metodológica.

## Protocolo manual pendiente

Cada fila comparte el corte, las precondiciones, los pasos y resultados esperados siguientes. No hubo operador humano, lector activo ni evidencia de ejecución física. Registrar la versión exacta, equipo y fecha efectiva en una [ficha por combinación](evidence/ficha-manual.md).

| ID y objetivo | Equipo, sistema y navegador previstos | Operación específica | Resultado obtenido y evidencia | Estado |
| --- | --- | --- | --- | --- |
| M01 · Teclado, zoom y foco | PC Windows, Edge o Chrome, teclado físico | Sin ratón, usar Tab, Shift+Tab, Enter, espacio, flechas y Escape. Probar 100 %, 200 % y ancho de 320 CSS px. Activar reducción de movimiento del sistema. | Sin sesión manual. A01–A05 sirven como referencia. | Pendiente de ejecución |
| M02 · NVDA | PC Windows, NVDA en español y Edge o Chrome | Pasar entre navegación y foco. Recorrer encabezados con H, formularios con F y tablas con T. Leer celdas con Ctrl+Alt y flechas. | Sin lectura de voz comprobada. | Pendiente de ejecución |
| M03 · TalkBack | Android físico, Chrome y PWA | Recorrer por deslizamientos y exploración táctil, activar con doble toque, seleccionar navegación por encabezados y volver con gesto del sistema. | Sin equipo ni anuncio registrado. | Pendiente de ejecución |
| M04 · VoiceOver | iPhone físico, Safari y acceso de inicio | Recorrer con deslizamientos y doble toque. Usar rotor para encabezados, enlaces y controles de formulario. Probar cierre y regreso desde segundo plano. | Sin equipo ni anuncio registrado. | Pendiente de ejecución |

### Secuencia común de M01–M04

1. Usar la compilación de ensayo y perfiles separados de estudiante, coordinación y profesional. Desactivar el relleno automático. Registrar idioma, tamaño, orientación, modo de apertura y lector. Conservar solo anotaciones desidentificadas.
2. Antes del ingreso, saltar a contenido y recorrer por títulos y controles. Abrir Accesibilidad y Cómo funciona. Verificar título del diálogo, orden en ambos sentidos, foco visible y sin obstrucción, fondo inoperable, salida y retorno al disparador. Comprobar el efecto de movimiento reducido y reflujo sin pérdida.
3. Enviar ingreso e identificación incompletos. Localizar etiqueta, obligatoriedad, error, asociación al campo y foco de corrección. Corregir y confirmar una decisión de prueba. Verificar anuncio de carga, confirmación y error sin repetición. Cancelar un diálogo sin cambiar la decisión.
4. Alternar mapa y lista. Identificar nombre y estado de cada nodo sin color. Ejecutar A04 en cada estación, incluyendo las comprobaciones específicas de la tabla. Verificar instrucciones antes de responder, selección, posiciones, avance de 0/3 a 1/3, regreso tras ayuda, pausa y desconexión. Reanudar desde la última operación confirmada.
5. Consultar participación y apoyo. Confirmar que se identifica el estado de la solicitud, el historial y el aviso al fallar una actualización. En coordinación abrir tabla y comparar encabezados y cantidades con el resumen. En el perfil profesional navegar filtros, detalle, confirmación y vuelta a bandeja.
6. Registrar el texto anunciado o el foco observado y su diferencia frente al esperado en cada paso. Marcar por separado contenido inaccesible y estímulo cuya alternativa exigiría revisión metodológica. Cerrar sesión, comprobar que no se conserva información en pantalla y adjuntar evidencias depuradas.
