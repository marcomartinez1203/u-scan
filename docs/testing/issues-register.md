# Registro de incidencias · U-Scan 10.2

**Actualización del 15 de diciembre de 2026.** Las tres incidencias técnicas se corrigieron y se verificaron localmente. El [registro de regresión](evidence/regresion/README.md) distingue las comprobaciones posteriores de los hallazgos originales. R01 y R02 siguen bloqueadas. La instalación en equipos físicos y la evaluación humana siguen pendientes.

**Corte del 14 de diciembre de 2026, Bogotá.** Se registró una diferencia de trazabilidad reproducible, una observación de legibilidad y un aviso heredado de herramientas. Dos comprobaciones dependen de condiciones institucionales. No se detectó una exposición de datos ni pérdida de respuestas confirmadas en los casos ejecutados. Los límites de la prueba alojada impiden extrapolar esta conclusión.

| Prioridad | Criterio aplicado |
| --- | --- |
| Crítico | Acceso indebido confirmado, pérdida grave de información o bloqueo general sin recuperación. |
| Alto | Afectación de un flujo esencial, integridad o acceso sin alternativa suficiente. |
| Medio | Degradación reproducible con recuperación parcial o límite para interpretar los registros. |
| Bajo | Dificultad localizada con el control todavía disponible. |

## INC-01 · Medio · Interrupción sin registro al cerrar o recargar

**Corregida en el entorno local.** En el X06 original se interrumpió una exposición de memoria y una actividad de campus mediante cierre real de la pestaña. La nueva pestaña pidió reiniciar. Antes de reabrir, PostgreSQL registraba una presentación y cero eventos de interrupción en cada estación. En otra serie la recarga directa tampoco produjo un POST de interrupción observado antes de reiniciar. Con la página viva y el evento de visibilidad simulado se confirmó un POST 200 y un registro por estación.

- **Evidencia.** [Cierre X06](evidence/cierre/registro.json), [recarga y control X02](evidence/interrupciones/registro.json), [memoria](evidence/interrupciones/X02-cognitive.png) y [campus](evidence/interrupciones/X02-technological.png). Se amplía la observación del [proxy en 10.1](final-audit.md). Los errores anteriores de Vite no establecen por sí solos la causa de esta diferencia.
- **Causa probable.** Los manejadores de [Cognitiva](../../apps/pwa/src/features/screening/cognitive/CognitiveExercise.tsx) y [Tecnológica](../../apps/pwa/src/features/screening/technological/CampusExercise.tsx) actualizan estado en pagehide. Un efecto posterior intenta enviar la interrupción y la [sesión de actividad](../../apps/pwa/src/features/screening/shared/useActivitySession.ts) cancela operaciones pendientes al desmontarse. El cierre puede finalizar la página antes de la confirmación. No se aisló la instrucción exacta en la que se pierde la entrega.
- **Impacto.** La traza puede quedar con una presentación sin cierre explícito. No permite contar todas las interrupciones ni deducir una omisión, una respuesta incorrecta o el momento exacto de salida. La recuperación evitó reexponer el modelo directamente. No se observó pérdida de una respuesta confirmada.
- **Propuesta.** Acordar cómo representar un intento abierto al recuperar la sesión y reconciliarlo de forma idempotente con la última revisión del servidor. Distinguir interrupción confirmada de cierre sin confirmación. Mantener consentimiento, titularidad y restricciones de memoria. No inferir tiempos ni depender de que llegue una última petición.
- **Regresión tras autorización.** Repetir X02, X05, X06 y los casos UI-13, UI-16, UI-17 y UI-49. Comparar eventos antes de reabrir y tras reiniciar, incluyendo respuesta ya guardada, doble reintento y retirada. Verificar una sola resolución por intento, ausencia de reexposición y conservación del avance. Confirmar en D02 y D04.

## INC-02 · Bajo · Palabras partidas en la navegación

**Corregida en las dimensiones probadas.** Antes del ajuste, al duplicar la fuente raíz a 640 px, «Accesibilidad» dejaba una letra en otra línea y «Mi recorrido» se repartía en tres. A 320 px con texto doble se fragmentaban palabras del título. También se observó «Bienvenida» partida en la barra inferior de la emulación móvil.

- **Evidencia.** [640 al 200 %](evidence/escritorio/A03-doble.png), [320 al 200 %](evidence/escritorio/A03-320-doble.png), [estado móvil](evidence/interrupciones/X03-contexto.png) y [medidas A03](evidence/escritorio/registro.json).
- **Causa probable e impacto.** El espacio de las columnas y la [regla global de salto dentro de palabras](../../apps/pwa/src/theme/global.css) permiten esos cortes. Aumenta el esfuerzo de lectura. En la muestra se mantuvieron el texto y los controles dentro del ancho exterior. Falta verificar zoom real y legibilidad humana antes de emitir un dictamen sobre WCAG.
- **Propuesta y regresión.** Evaluar una redistribución de controles cuando no quepan palabras completas, sin reducir el texto elegido. Tras aprobación comprobar A01, A03, M01 y dispositivos pequeños con zoom real, foco visible y etiquetas completas.

## INC-03 · Medio · Herramientas de construcción

**Corregida.** Se revisaron los cuatro avisos moderados heredados de [10.1](final-audit.md). La resolución de Workbox ahora usa glob 14.0.9 con minimatch 11.0.12. Las auditorías en línea con y sin desarrollo informaron cero vulnerabilidades. Retirar la excepción de versión cuando Workbox admita una versión corregida en su propio rango y se confirme la compilación.

## Bloqueos de verificación

| ID y prioridad de resolución | Causa y evidencia | Impacto | Acción para desbloquear y comprobar |
| --- | --- | --- | --- |
| R01 · Alto | [T02](evidence/entorno/conexion.txt) acredita conectividad. Faltan un proyecto de ensayo autorizado para escrituras y las precondiciones del [plan](validation-plan.md). | Sin evidencia integral de correo real, sesiones del proveedor, PostgREST y RLS alojadas bajo identidades de prueba. | Disponer de entorno aislado, identidades técnicas y configuración autorizada. Ejecutar el [protocolo R01](integration-testing.md) con evidencias depuradas y sin tocar registros operativos. |
| R02 · Medio | [B03](evidence/recorrido/B03-catalogo.png) muestra el catálogo pendiente de aprobación. | Se comprobó el bloqueo intencionado. Sigue sin probarse el registro permitido de una actuación. | Cuando exista vocabulario aprobado para ensayo, registrar una actuación con el responsable, releer y verificar auditoría, denegación a terceros y cierre. |

Las pruebas M01–M04 y D01–D05 esperan intervención humana o dispositivos. Su ausencia no demuestra un defecto del producto. Se conservaron los registros originales del 14 de diciembre. La corrección posterior no cambió las migraciones ni el proyecto alojado.
