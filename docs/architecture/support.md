# U-Scan · 9.11 · Acompañamiento institucional

**Migración desplegada · 14 de diciembre de 2026 · UPC, Seccional Aguachica.** El flujo se implementó en la PWA y la API del repositorio. La [migración de acompañamiento](../../supabase/migrations/20261214000100_support_v1.sql) se aplicó a Supabase. Se conserva la propuesta aprobada y sus láminas como referencia. El inventario inicial del apartado 1 corresponde al proyecto previo a esta ampliación. Los apartados 9 y 10 distinguen las pruebas locales y las verificaciones remotas.

**Recomendación.** Mantener abierta la orientación y permitir que cada estudiante elija si desea solicitar apoyo. Para abrir un caso deben coincidir una opción publicada por la sede, un perfil vinculado, una autorización de acompañamiento vigente y una confirmación expresa. Hoy faltan el catálogo y el documento vigente. Se propone una migración para distinguir los cinco estados, conservar la historia y controlar reintentos.

## 1. Qué existe y qué se verificó

El documento académico _Proyecto de Grado, Formato II_ de Marco Martínez y Camilo Reyes (objetivos 1.3 y apartados sobre inclusión, protección de datos e instrumento de evaluación) sitúa el proyecto en estudiantes de primer ingreso de Aguachica. La detección temprana de posibles barreras tiene alcance educativo. En este módulo, el estudiante define qué quiere consultar. No se deduce una necesidad a partir de una estación, una omisión, un tiempo, una respuesta o un indicador. Tampoco se crean prioridades ni diagnósticos.

La revisión de 9.1 a 9.10 cubrió [autenticación](authentication.md), [identificación](student-profile.md), [autorizaciones](consents.md), [recorrido](journey.md), las estaciones [visual](visual.md), [auditiva](auditory.md), [cognitiva](cognitive.md) y [tecnológica](technological.md), [indicadores](indicators.md) y [participación y orientación](results.md). El módulo de apoyo no necesita consultar sesiones, participación, resultados ni el motor experimental.

### Inventario de Supabase

Consulta de solo lectura, con una instantánea consistente, del historial de migraciones, catálogo, conteos y permisos. Última versión registrada `20261213000100`. Se encontraron **0 tipos de apoyo, 0 solicitudes y 0 versiones de `support` con vigencia iniciada**. No se consultaron fichas personales. Las seis tablas inspeccionadas en la matriz siguiente tienen RLS activa y el rol `authenticated` carece de permisos directos de inserción, actualización y eliminación.

| Estructura privada | Información disponible y uso                                                                                                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `students`         | `id` identifica el perfil. `user_id` es único y referencia al usuario de Auth. `program_id` y `entry_period_id` no se copian a la solicitud. El registro de una cuenta por sí solo no acredita matrícula.                                                                                   |
| `staff_roles`      | Par `user_id, role`. Los únicos roles institucionales son `advisor` y `coordinator`. La condición de estudiante se deriva del vínculo con el perfil. Los permisos se verifican por acción.                                                                                                  |
| `support_types`    | `id uuid`, `code` único y `name` obligatorios. Faltan finalidad y habilitación para recibir solicitudes.                                                                                                                                                                                    |
| `consents`         | `id`, `student_id`, `version_id`, `decision`, `decided_at`, `withdrawn_at`. La relación con `consent_versions` determina finalidad, versión, texto y vigencia. Cada solicitud conserva el consentimiento concreto utilizado.                                                                |
| `referrals`        | `id uuid`, `consent_id`, `support_type_id`, `finding_id` y `advisor_id` (ambos opcionales), `opened_at timestamptz` y `closed_at timestamptz` opcional. El propietario se resuelve por `consents.student_id → students.user_id`. No hay estado explícito, última modificación ni historial. |
| `findings`         | Hallazgo vinculado mediante `run_id`, `indicator_id`, `outcome_code` y `generated_at`. La solicitud estudiantil llevará `finding_id = NULL`. Se excluyen también las trazas y `indicator_calculations`.                                                                                     |

Se cotejaron el [modelo relacional](../../supabase/migrations/20261209000000_relational_model.sql) y la [revisión de identidad](../../supabase/migrations/20261212000400_workflow_identity.sql). Las RPC de apoyo revisadas permiten ejecución a `authenticated` y la deniegan a `anon`. Tener permiso de ejecución exige además superar los controles de cada función.

- `uscan_supports` y `uscan_referrals` usan los permisos del invocador. RLS permite leer el catálogo con sesión y los casos propios por la cadena de consentimientos. La segunda RPC devuelve además identificadores de consentimiento, hallazgo y asesor. La política de propiedad no exige vigencia. Hay que limitar la proyección también en la base.
- `uscan_refer` se ejecuta como `uscan_workflow`, verifica al dueño y admite un hallazgo opcional. El disparador `referral_guard` verifica consentimiento de apoyo, pertenencia del hallazgo si existe y rol del asesor. Fija las fechas en servidor, limita cambios a asignación y cierre e impide reabrir.
- `uscan_assign` exige coordinación. `uscan_close_case` exige asesor asignado. `uscan_case_queue` limita los abiertos autorizados a coordinación o al asesor correspondiente. `uscan_case_contact` permite al asesor asignado recuperar un identificador de cuenta mientras el caso esté abierto y autorizado. No entrega por sí misma un correo ni constituye un canal de atención.
- Al retirar el rol de asesor se libera la asignación abierta. Retirar `support` invalida el acceso operativo asociado. El mecanismo actual de retirada no cierra solicitudes ni borra registros. Una decisión de `screening` es independiente.

## 2. Catálogo propuesto para Aguachica

El [modelo de Bienestar de la Seccional Aguachica](https://aguachica.unicesar.edu.co/documentos/5.bienestar/Documento%205.pdf#page=8) documenta políticas de inclusión y permanencia. El documento contiene antecedentes de programas y actividades. No permite asegurar por sí solo qué opciones reciben solicitudes hoy a través de U-Scan. El contraste con Supabase arroja **cero coincidencias habilitadas en las siete categorías**.

| Categoría considerada                            | Finalidad en lenguaje estudiantil                                               | Evidencia y decisión propuesta                                                                                                                                                                                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accesibilidad visual                             | Consultar alternativas para leer materiales o distinguir elementos en pantalla. | La [política de inclusión, p. 8](https://aguachica.unicesar.edu.co/documentos/5.bienestar/Documento%205.pdf#page=8) da contexto. Falta confirmar una ruta específica. Mantener como guía.                                                                        |
| Accesibilidad auditiva                           | Consultar alternativas al contenido hablado o sonoro.                           | Misma política. Falta confirmar la atención local de esta necesidad. Mantener como guía sin ofrecer intérpretes ni otros recursos concretos.                                                                                                                     |
| Comprensión y organización académica             | Consultar estrategias para organizar tareas y estudiar.                         | Se documentan [hábitos y técnicas de estudio, pp. 14–15](https://aguachica.unicesar.edu.co/documentos/5.bienestar/Documento%205.pdf#page=14). Incluir como tema de orientación académica para evitar dos entradas equivalentes.                                  |
| Accesibilidad y manejo de herramientas digitales | Consultar cómo usar recursos digitales para el estudio.                         | El documento describe [uso de TIC y ayudas tecnológicas históricas, pp. 40–43](https://aguachica.unicesar.edu.co/documentos/5.bienestar/Documento%205.pdf#page=40). Esto no acredita soporte técnico o provisión de equipos en la actualidad. Conservar la guía. |
| Orientación académica                            | Saber dónde consultar dificultades de estudio y adaptación académica.           | El [Programa de Orientación Académica, pp. 39–40](https://aguachica.unicesar.edu.co/documentos/5.bienestar/Documento%205.pdf#page=39) es el antecedente más concreto. Primera opción a validar con la sede.                                                      |
| Ajustes razonables                               | Saber cómo plantear una necesidad de adaptación en el entorno educativo.        | El marco de [educación inclusiva, p. 8](https://aguachica.unicesar.edu.co/documentos/5.bienestar/Documento%205.pdf#page=8) respalda la pertinencia. Falta confirmar el trámite y su responsable. No prometer aprobación ni pedir soportes.                       |
| Orientación general de Bienestar Universitario   | Saber a dónde acudir cuando la persona aún no sabe qué apoyo elegir.            | Hay una [estructura local de Bienestar, pp. 10–12](https://aguachica.unicesar.edu.co/documentos/5.bienestar/Documento%205.pdf#page=11). Mantener el acceso informativo y validar si la sede admite solicitudes generales.                                        |

**Decisión de publicación.** Proponer a la seccional revisar primero orientación académica y orientación general. Para habilitar cada entrada se necesita confirmación del nombre, finalidad, alcance, población cubierta, unidad que la recibe y datos imprescindibles. Confirmar también el texto de autorización, el uso de datos de contacto y las reglas de conservación. El catálogo inicial permanece vacío. No se precargan categorías, profesionales, fechas, canales ni horarios. Un catálogo vacío, un error de red y una sesión vencida tienen mensajes distintos.

## 3. Ciclo de vida y responsabilidades

Se propone que la asignación y la revisión sean acciones distintas. Abrir una ficha o leer una lista nunca modifica el estado. El estudiante solo puede confirmar una nueva solicitud o cancelar una propia abierta. La posibilidad de cancelar incluso una vez iniciado el acompañamiento queda sujeta a aprobación.

| Estado y entrada                                                                                               | Qué ve el estudiante                                           | Salidas permitidas y responsable                                                                          |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| **Pendiente** · `pending`. El titular confirma y el servidor registra.                                         | Tipo, fecha de recepción y «Está pendiente de revisión».       | El asesor asignado inicia la revisión y pasa a **En revisión**. El titular puede cancelar.                |
| **En revisión** · `in_review`. El asesor asignado declara el comienzo de la revisión.                          | Fecha del cambio y «Tu solicitud está en revisión».            | El asesor asignado registra el inicio efectivo y pasa a **En acompañamiento**. El titular puede cancelar. |
| **En acompañamiento** · `in_support`. El asesor asignado registra el inicio.                                   | Fecha de inicio y constancia de que el acompañamiento comenzó. | El asesor asignado registra el cierre y pasa a **Finalizada**. El titular puede cancelar.                 |
| **Finalizada** · `completed`. Cierre confirmado por el asesor asignado.                                        | Fecha de cierre y estado final, sin valoraciones.              | Terminal. Solo consulta de la historia permitida.                                                         |
| **Cancelada** · `cancelled`. El titular confirma la cancelación desde cualquiera de los tres estados abiertos. | Fecha y constancia de cancelación de esa solicitud.            | Terminal. Una solicitud posterior requiere otra confirmación.                                             |

Cada acción conserva hora del servidor, responsable interno, rol efectivo y revisión consecutiva. El titular ve los cambios de estado permitidos con sus fechas. Se omiten nombres, identificadores del personal, reasignaciones internas y claves de operación. Coordinación asigna o reasigna casos abiertos con autorización vigente. No puede declarar prestación ni cierre por ese rol. Si el asesor pierde el rol, se registra la desvinculación técnica y se bloquean sus acciones. El último estado se conserva y, sin asignación, se indica «Pendiente de reasignación» como aviso separado. No se infiere una atención por la mera asignación. Sin una regla aprobada para cerrar durante revisión, esa transición se deniega.

### Tres decisiones independientes

1. **Salir antes de enviar** descarta la selección en memoria. Una autorización que ya se registró conserva su vigencia. Rechazarla o salir sin decidir no crea un caso.
2. **Cancelar** requiere confirmar en un diálogo con «Mantener solicitud» y «Confirmar cancelación». Afecta solo al caso elegido. Las demás solicitudes y la autorización continúan iguales.
3. **Retirar la autorización** desde `/autorizaciones` corta el acceso institucional y las operaciones de acompañamiento que dependían de esa decisión. Una versión sustituida o una nueva decisión se trata igualmente como pérdida de vigencia del consentimiento original. El caso no se borra ni se cancela ni se reactiva automáticamente. Una nueva aceptación no se aplica retroactivamente.

Propuesta conservadora pendiente de aprobación institucional para la pérdida de vigencia. Ocultar el detalle y el historial de esos casos en la PWA, mostrar un aviso de acceso limitado y mantener disponible el historial propio de autorizaciones. Evitar presentar «No tienes solicitudes» si el historial está restringido. Sin autorización válida tampoco se modifica el caso por cancelación ordinaria. Antes de habilitar producción se debe definir el tratamiento de expedientes abiertos que pierden vigencia, la consulta posterior del titular y los plazos de conservación. La retirada no equivale a una petición de eliminación.

## 4. Flujo de navegación

Mantener «Bienvenida», «Mi recorrido» y «Mi cuenta» o «Ingresar» en `MainNavigation`. Añadir accesos contextuales a «Apoyo» desde Bienvenida, Mi cuenta y el bloque de Bienestar de [Orientación](../../apps/pwa/src/features/results/SupportOrientation.tsx). Conservar `/orientacion` pública y su regreso al punto de entrada. No pasar identificadores de recorridos ni preseleccionar categorías.

1. **Apoyo** abre las guías públicas, el catálogo o «Mis solicitudes». Entrar al catálogo requiere sesión conforme a la RLS actual. Preservar el destino interno al iniciar sesión.
2. **Elegir** abre el detalle y explica la finalidad antes de solicitar datos. Si falta el vínculo estudiantil, ofrecer `/identificacion` antes de decidir. Ningún paso exige haber iniciado, completado o autorizado el tamizaje.
3. **Autorizar** presenta solo `support`. Sin documento vigente, mantener la propuesta como informativa y bloquear el envío. Con aceptación vigente, resumir la versión en la revisión y permitir leerla sin repetir la decisión. Si ha cambiado, detener el envío y volver a mostrar el documento.
4. **Confirmar** muestra la opción y los datos autorizados. Se puede volver o salir. Solo «Confirmar y enviar» inicia el registro. Mostrar «Enviando…» y evitar un segundo envío simultáneo.
5. **Recibir y consultar** muestra el comprobante tras el éxito de la transacción, con fecha del servidor y enlace al detalle. «Mis solicitudes» separa abiertas e historial. Si la respuesta se pierde, mostrar «No pudimos confirmar el envío. Revisa Mis solicitudes antes de volver a intentarlo».

## 5. Propuesta visual

Nueve vistas lógicas. Las etapas de autorización y confirmación pueden compartir página. Los recuadros punteados explican qué datos llegarían del servidor. Los mensajes de recepción y revisión ilustran estados futuros y no representan solicitudes reales.

### Explorar

![Inicio de Apoyo con Tuki y accesos a guías, catálogo vacío de la sede y estructura de una ficha de apoyo futura.](support-01.png)

| Vista                 | Destino propuesto         | Acción principal                                                     |
| --------------------- | ------------------------- | -------------------------------------------------------------------- |
| 01 · Apoyo            | `/apoyo`                  | Explorar, consultar solicitudes o leer orientación de forma pública. |
| 02 · Catálogo         | `/apoyo/opciones`         | Listar solo opciones habilitadas. En vacío, ofrecer las guías.       |
| 03 · Detalle del tipo | `/apoyo/opciones/detalle` | Leer alcance y elegir. Ninguna opción está marcada por defecto.      |

### Decidir y confirmar

![Autorización con decisiones equivalentes y salida, revisión antes del envío y comprobante condicionado al registro.](support-02.png)

| Vista             | Destino propuesto                          | Acción principal                                                                    |
| ----------------- | ------------------------------------------ | ----------------------------------------------------------------------------------- |
| 04 · Autorización | `/apoyo/solicitar`, paso de consentimiento | Leer texto completo, versión y fecha. Autorizar, rechazar o salir sin decidir.      |
| 05 · Creación     | `/apoyo/solicitar`, paso de revisión       | Ver y cambiar la opción o enviar sin formularios clínicos, adjuntos ni texto libre. |
| 06 · Recepción    | `/apoyo/recepcion`                         | Consultar el registro confirmado. Evitar repetir el envío al retroceder.            |

### Seguir una solicitud

![Solicitudes en curso, detalle de un caso en revisión con cancelación independiente e historial vacío.](support-03.png)

| Vista                 | Destino propuesto            | Acción principal                                                                  |
| --------------------- | ---------------------------- | --------------------------------------------------------------------------------- |
| 07 · Mis solicitudes  | `/apoyo/solicitudes`         | Revisar las propias abiertas y pasar al historial.                                |
| 08 · Detalle y estado | `/apoyo/solicitudes/detalle` | Leer hitos y fechas, cancelar si procede o ir a autorizaciones.                   |
| 09 · Historial        | `/apoyo/historial`           | Abrir casos finalizados o cancelados permitidos, del más reciente al más antiguo. |

**Implementación visual prevista.** Crear `apps/pwa/src/features/support/` con carga diferida y reutilizar `PageLayout`, `GuideNote`, `TukiMascot` con el [SVG original](../../apps/pwa/src/assets/images/mascot/tuki.svg), `Icon`, `Button`, `Dialog`, `RequireAccount`, `ConsentCard`, `consent-api`, `displayTime`, `useOnlineStatus` y el cliente HTTP. Usar el patrón de referencias efímeras de `ResultsScope` en un ámbito propio, sin depender de resultados. Una recarga sin selección vuelve al catálogo o al listado correspondiente. Mantener Nunito y Nunito Sans, verdes institucionales, fondos suaves y bordes del tema. Tuki orienta sin felicitar por aceptar ni cuestionar el rechazo.

**Objetivo WCAG 2.2 AA.** Una columna en móvil, texto fluido, áreas seguras y ancho de lectura acotado en escritorio. Las tres pantallas de cada lámina se muestran juntas para revisión. En la PWA se mostraría una vista por vez. Usar encabezados y listas semánticas, foco en el título tras navegar, foco visible sin quedar cubierto por la barra inferior, diálogo con retorno de foco y Escape, acciones de al menos 44 × 44 píxeles CSS como meta interna. Aceptar y rechazar con igual jerarquía. Anunciar cambios con `role="status"` y errores con `role="alert"`. Etiquetar cada estado con texto e icono, evitar duplicar el mensaje en el texto alternativo de Tuki y respetar preferencias de movimiento y contraste. Verificar con teclado, lector de pantalla, texto al 200 % y ancho de 320 píxeles CSS.

## 6. ¿Hace falta una migración?

**Sí, para cubrir los cinco estados con trazabilidad y reintentos seguros.** El modelo admite ya una solicitud propia sin hallazgo, su responsable y las fechas extremas. Dos casos asignados y abiertos pueden estar en fases distintas. Dos casos cerrados pueden tener desenlaces diferentes. Resolver esos pares a partir de `advisor_id` o `closed_at` daría información no comprobada. Las decisiones de consentimiento tampoco registran transiciones de una solicitud.

### Cambio aprobado y aplicado

| Estructura              | Cambio conceptual y restricciones                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `uscan.support_types`   | Incorporar `purpose text` y `enabled boolean NOT NULL DEFAULT false`. Para habilitar exigir finalidad no vacía y validación institucional previa. Mantener código, nombre y finalidad de opciones ya usadas. Si cambia su significado, deshabilitar la anterior y publicar otra. Conservar el nombre histórico en la proyección de casos propios.                                                                                                                                                                                                                                                      |
| `uscan.referrals`       | Mantener claves, relaciones, tiempos y responsable. Conservar `finding_id` opcional. Derivar estado, revisión y última actualización del último evento en la misma transacción. El cierre coincide con el evento terminal. No duplicar el estudiante ni crear otra tabla de solicitudes.                                                                                                                                                                                                                                                                                                               |
| `uscan.referral_events` | Una tabla privada nueva para el historial inmutable. `referral_id uuid` FK a `referrals`, `revision integer` positiva con PK compuesta por ambos, `action text`, `from_state text` nulo solo al crear, `to_state text`, `occurred_at timestamptz` de servidor, `actor_id uuid` FK a `auth.users`, `actor_role text`, `assigned_advisor_id uuid` FK opcional para asignaciones, `operation_id uuid` y `request_hash text` para reintentos. El actor humano se exige en toda acción humana. En la liberación automática por pérdida de rol se identifica el mecanismo de sistema, sin inventar un actor. |

- Restringir estados y acciones a listas cerradas. Crear en revisión 1 con estado pendiente. Validar continuidad entre revisiones bajo bloqueo, mismo estado solo en eventos administrativos de asignación o liberación y ningún evento tras cierre. La revisión ordena los eventos aunque coincidan las fechas. La interfaz solo muestra hitos de estado y la fecha del último hito visible.
- Conservar los índices por consentimiento, tipo, hallazgo y asesor para abiertos. La PK de eventos sirve para recuperar el último y recorrer el historial. Añadir unicidad de `(actor_id, operation_id)` para acciones humanas. Exigir clave y huella calculada en servidor para esas acciones. Evaluar índices adicionales solo con planes de consulta. No imponer una sola solicitud por tipo sin una regla institucional.
- RLS en eventos, sin lectura o escritura directa de clientes. Dar al flujo autorizado solo lectura e inserción controladas, impedir edición y borrado ordinarios. Sin narrativas, respuestas, diagnósticos, credenciales ni copias de contacto. Cualquier tratamiento de conservación o supresión se definirá con la institución.
- Revisar `referral_guard`, la liberación al perder rol, las políticas `own` y `catalog` y los permisos directos. Sustituir o retirar el acceso a las RPC antiguas que omitan controles, incluidos `uscan_refer`, `uscan_assign`, `uscan_close_case`, `uscan_referrals` y `uscan_supports`. Proteger en SQL incluso las llamadas directas desde un cliente autenticado. Mantener cola y contacto restringidos a finalidad, rol, caso abierto y autorización original vigente. Sin acceso al motor experimental.
- En lecturas con permisos de invocador, aplicar RLS y restringir también las columnas concedidas. Si se necesita una proyección privilegiada, revocar la lectura amplia subyacente y usar funciones de alcance específico. En operaciones con `SECURITY DEFINER`, propietario de privilegio limitado, `search_path` fijo, sin ejecución pública ni anónima, identidad desde `uscan.request_user_id()` y comprobaciones internas explícitas. La política amplia de `uscan_workflow` exige verificar cada propietario y cada rol dentro de la función.
- El despliegue se condicionó a verificar el inventario, restaurar la copia y ensayar el cambio. El SQL interrumpe la operación si existen solicitudes anteriores para evitar reconstruir cambios desconocidos. Se conservaron las migraciones anteriores.

### Transacción y concurrencia

1. Validar sesión y acción. Resolver el perfil y la autorización en el servidor. Usar el mismo orden de bloqueo del titular que las decisiones de consentimiento. Bloquear el caso al modificarlo y volver a verificar titular, rol, asignación y vigencia dentro de la operación.
2. Para el mismo actor y clave de idempotencia, comparar la huella canónica de la acción, destino, versión y parámetros. Si coincide, recuperar la referencia ya registrada con los permisos actuales, incluso si el caso avanzó. Si cambia el contenido, devolver conflicto. La clave se trata antes de rechazar una revisión antigua por reintento. Una carrera de inserción se resuelve con la restricción única y nueva lectura autorizada.
3. Para una acción nueva validar la revisión esperada, la transición y, al crear, que la opción siga habilitada y corresponda a la versión revisada por el estudiante. Nunca sustituir en silencio la autorización que vio al confirmar. Validar la vigencia al final bajo bloqueo, teniendo en cuenta cambios de versión efectivos durante la operación. Registrar juntos caso y evento, o revertir ambos. Si la retirada se confirma primero, impedir la escritura. Si se confirma después, queda restringido el acceso desde ese momento.

## 7. Contratos de integración previstos

Proponer `apps/api/src/modules/support/` junto a `consents` y `results`. Separar rutas, controlador, servicio, repositorio de RPC, esquemas Zod estrictos y tipos. Compartir los contratos con `@u-scan/shared`. Reutilizar `accountAccess` para validar el token y obtener el cliente con JWT del solicitante. Usar `currentConsent` y `requireConsent` con finalidad fija `support`. Evitar claves privilegiadas en el cliente y cualquier permiso derivado de datos que envíe el navegador.

| Método y ruta bajo `/api/v1`                                      | Acceso, entrada y respuesta propuesta                                                                                                                                                                                                 |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /support/types`                                              | Sesión válida. Devolver solo opciones habilitadas con identificador, nombre, finalidad y referencia de versión. El detalle usa la opción elegida.                                                                                     |
| `GET /consents` y `GET /consents/support/access`                  | Existentes. Mostrar solo el documento y decisión de acompañamiento en este flujo. La comprobación de acceso devuelve 204 si está vigente para el estudiante.                                                                          |
| `POST /consents/support/decisions` y `POST /consents/withdrawals` | Existentes. Registrar `versionId` y `decision` o retirar mediante `consentId` propio. Ninguna de estas rutas crea solicitudes.                                                                                                        |
| `POST /support/requests`                                          | Titular vinculado. Enviar `supportTypeId`, referencia de versión del catálogo y referencia de la decisión revisada para cotejo. El servidor resuelve el consentimiento propio. Responder 201 al crear y 200 en repetición autorizada. |
| `GET /support/requests?scope=open` o `scope=history`              | Solo propias y permitidas. Paginación acotada y orden estable por fecha e identificador. Separar información restringida, lista vacía y error.                                                                                        |
| `GET /support/requests/:id`                                       | Solo titular autorizado. Devolver referencia del caso, nombre del tipo, estado, fechas visibles, revisión, acciones permitidas e hitos públicos con fecha.                                                                            |
| `POST /support/requests/:id/cancel`                               | Confirmación explícita del titular, revisión esperada y caso abierto. Devolver el cambio confirmado. Sin borrado ni modificación de otras solicitudes.                                                                                |

Exigir `Idempotency-Key` UUID por intención de creación o cancelación. Validar UUID, enumeraciones, paginación, referencias y revisión. Rechazar parámetros ajenos al contrato, entre ellos `studentId`, `advisorId`, `findingId`, rol, estado impuesto, fechas y texto libre. Conservar la respuesta habitual con `data` y `requestId`. Distinguir 400 de validación, 401 de sesión, 403 de perfil o autorización, 404 indistinguible para caso inexistente o ajeno, 409 de versión, transición o clave incompatible y 503 de servicio no verificable.

**Contrato futuro para gestión institucional.** Prever comandos internos de asignar, iniciar revisión, iniciar acompañamiento y finalizar. Cada uno exige caso, revisión esperada y clave de operación. Solo asignar recibe el asesor de destino. Validar rol real también si la persona tiene varios roles y excluir la autogestión institucional del propio caso. Sin ruta genérica para cambiar estados. Quedan fuera el panel, la agenda, las videollamadas y la mensajería.

**Privacidad y desconexión.** Usar `Cache-Control: no-store` también para errores y `cache: 'no-store'` en solicitudes privadas. Mantener la API fuera del Service Worker. No persistir selecciones, expedientes ni claves de operación en almacenamiento web, URLs de navegación, analíticas o registros. Registrar solo operación, código de respuesta y correlación técnica. Al perder sesión, cambiar de cuenta o perder conexión, abortar consultas y ocultar información individual. Sin cola de envíos. Conservar la clave de un envío incierto solo en memoria mientras dure la misma sesión. Al volver la red, revalidar identidad, opción y autorización y permitir consultar antes de repetir. Si se recargó la página, revisar la lista propia antes de iniciar una nueva intención.

## 8. Criterios de aprobación originales

**Comprobaciones efectuadas sobre el proyecto existente.** Pasaron 27 de 27 pruebas de la API y 32 de 32 de la PWA. Compilaron el backend y el frontend de producción, incluido el Service Worker. La consulta remota se limitó a lectura. Se revisaron las tres láminas con los recursos locales del proyecto. Estas comprobaciones establecen la base de regresión. La prueba funcional del módulo depende de su implementación.

| Pruebas pendientes tras la aprobación | Criterio de aceptación con datos sintéticos aislados                                                                                                                                                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Independencia                         | Crear con `support` vigente sin haber hecho tamizaje, después de completarlo y sin resultados. Verificar que rechazar o retirar `screening` no altera los casos.                                                                                                   |
| Voluntariedad                         | Sin documento, decisión, versión válida, tipo publicado o perfil propio, impedir el alta. Al rechazar, abandonar o limitarse a autorizar, comprobar que no hay solicitud.                                                                                          |
| Historial y persistencia              | Recuperar tras recarga en Supabase de prueba. Verificar orden, datos mínimos, cambios de responsable, cierre, cancelación, catálogo retirado e historial restringido.                                                                                              |
| Permisos y RLS                        | Probar anónimo, titular, otro estudiante, asesor asignado, asesor ajeno, coordinación y pérdida de rol. Incluir acceso directo a RPC antiguas y tablas. Denegar suplantación, alteración de eventos, transiciones inválidas, reapertura y exposición de hallazgos. |
| Concurrencia                          | Repetir la misma clave, cambiar el contenido, enviar un doble toque, perder la respuesta, cancelar frente a cerrar, retirar o cambiar versión durante el envío. Exigir atomicidad y un único efecto por operación.                                                 |
| PWA y accesibilidad                   | Verificar modo instalado, móvil y escritorio, desconexión, cachés, regreso con otra sesión, teclado, foco, lector de pantalla, ampliación, contraste, errores y diálogos.                                                                                          |
| Regresión                             | Compilar ambas aplicaciones y repetir las suites de autenticación, perfil, consentimientos, recorrido, estaciones, indicadores y resultados.                                                                                                                       |

**Decisiones aprobadas.** El flujo y las nueve vistas, los cinco estados y la cancelación durante las tres fases abiertas, el tratamiento provisional tras perder vigencia y la preparación de una migración con una única tabla nueva de eventos. La publicación de servicios y del consentimiento requiere validación institucional independiente. La subfase 9.12 queda fuera de alcance.

## 9. Implementación y pruebas locales

La [PWA](../../apps/pwa/src/features/support/SupportPage.tsx) carga Apoyo bajo demanda. La entrada pública está en `/apoyo`. El catálogo requiere sesión. Para confirmar y consultar expedientes se necesita vinculación de estudiante. La selección y el expediente viven en memoria durante la navegación. La historia del navegador recibe una referencia aleatoria. Recargar un detalle sin referencia válida devuelve al listado. Al perder la conexión se desmonta el contenido privado y se cancelan las consultas. Al recuperar la conexión se comprueba la sesión y se vuelve a consultar. No hay reenvío automático.

La [API](../../apps/api/src/modules/support/support.routes.ts) usa las cinco rutas de apoyo del apartado 7. Las decisiones y retiradas siguen en el módulo de consentimientos. Los [contratos compartidos](../../packages/shared/src/support.ts) verifican que las respuestas proyectadas no contengan campos adicionales. El alta recibe únicamente `supportTypeId` y `consentId`. Este último se coteja con la decisión vigente del titular. La cancelación recibe únicamente `revision`. Ambas usan la cabecera `Idempotency-Key`. El alta devuelve 201 y la repetición autorizada 200. En ambos casos se relee el detalle bajo los permisos actuales.

| RPC nueva                                           | Función y límites                                                                                                                                                                                                                                   |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `uscan_support_types_v1()`                          | Devuelve identificador, nombre y finalidad de tipos habilitados. El UUID identifica la versión. Una vez definida la finalidad se congelan los datos de la opción. Para cambiarla se deshabilita y se publica otra con nuevo código e identificador. |
| `uscan_support_read_v1(p_scope, p_offset, p_case)`  | Admite `open`, `history` y `detail`. Entrega diez elementos por página y un aviso si hay casos restringidos. Solo el detalle incluye hitos visibles. Un expediente ajeno o sin autorización original vigente resulta inaccesible.                   |
| `uscan_support_action_v1(p_action, p_operation, …)` | Registra alta, cancelación y transiciones con comprobación de rol y asignación dentro de PostgreSQL. El estudiante no puede usar acciones reservadas. Los contratos institucionales no tienen panel ni rutas HTTP de gestión en esta entrega.       |

La migración conserva las tablas y los historiales de las estaciones. Añade finalidad y habilitación a `support_types` y crea `referral_events`. Retira el acceso directo del cliente a las dos tablas originales de apoyo y a las cinco RPC anteriores que podrían eludir los controles. Se conservan cola y contacto bajo autorización. El inventario posterior en PostgreSQL temporal dio **20 tablas con RLS, 31 claves foráneas, 54 índices y 39 políticas**. Se generaron tipos desde ese catálogo local.

### Pruebas reproducibles

Desde la raíz, con Node.js 24 y PostgreSQL 17 local, se puede repetir el ensayo con los siguientes comandos. La ruta de los ejecutables corresponde al entorno de desarrollo utilizado.

```powershell
npm.cmd run build -w @u-scan/shared
npm.cmd test -w @u-scan/api
npm.cmd test -w @u-scan/pwa
$bin = Join-Path $env:TEMP 'uscan-phase7-postgres/node_modules/@embedded-postgres/windows-x64/native/bin'
node apps/api/tests/consent-concurrency.mjs $bin --activity-runs --auditory --cognitive --technological --indicator-proposal --support
$env:PLAYWRIGHT_CHANNEL = 'msedge'
npm.cmd run test:e2e -w @u-scan/pwa
npm.cmd run test:pwa -w @u-scan/pwa
```

El [ensayo de PostgreSQL](../../apps/api/tests/support-integration.mjs) arranca en un clúster efímero. La opción `--generate-types` al final del comando de Node actualiza además los tipos locales. El [ensayo HTTP](../../apps/api/tests/support-http.mjs) usa Express y el SDK real con un adaptador local que sustituye Auth y el transporte PostgREST. Las RPC operan sobre PostgreSQL con el rol autenticado. Las [pruebas de navegador](../../apps/pwa/tests/support.spec.ts) interceptan las respuestas de la API y utilizan datos sintéticos.

Se verificaron alta sin tamizaje y tras recorridos, rechazo, retirada concurrente con bloqueo comprobado, nueva versión documental, lectura histórica, aislamiento, denegación de escritura directa, pérdida del rol de asesor, reasignación, las tres cancelaciones permitidas y una carrera entre cancelación y cierre con un único ganador. Seis llamadas simultáneas con la misma clave produjeron un solo caso. Se comprobó también la regresión local de las estaciones, indicadores y participación.

### Resultados del 14 de diciembre de 2026

| Verificación local         | Resultado                                                                                                                                                                                                                  |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compilación                | Paquete compartido, API TypeScript y PWA de producción correctos.                                                                                                                                                          |
| Pruebas existentes         | 27 de 27 en la API y 32 de 32 en la PWA.                                                                                                                                                                                   |
| Pruebas de navegador       | 46 de 46 en Edge con Playwright, incluidas cinco de apoyo. Catálogo vacío, acceso público, sesión, desconexión y flujo de solicitud con historial.                                                                         |
| Accesibilidad y adaptación | Sin infracciones detectadas por axe en las vistas auditadas. Se verificaron teclado, retorno de foco y ancho del contenido a 320, 768 y 1280 píxeles CSS. Falta comprobar con lectores de pantalla y dispositivos físicos. |
| PWA de producción          | 4 de 4. Criterios de instalación en Chromium, exclusión de API de la caché con una consulta de apoyo, funcionamiento sin conexión y actualización del Service Worker.                                                      |
| SQL e integración          | Ensayo local satisfactorio con las tres RPC bajo el rol de flujo sin ejecución anónima, autenticación simulada, SDK y PostgreSQL 17. No se probaron cuentas reales.                                                        |

## 10. Despliegue en Supabase

El 14 de diciembre de 2026 se aplicó exclusivamente `20261214000100_support_v1.sql`. Se verificó que el contenido de las doce versiones previas coincidía con los archivos del repositorio. La huella SHA-256 del archivo aplicado fue `b8a4cb0dceec706dc96a8a1e5788e06905b8ae6a107cb6a2a64c20871402c950`.

La copia lógica `.backups/uscan-pre-20261214000100.sql` quedó fuera de Git. Su SHA-256 es `a6a394bb8815fd974deb7a21765b89633e6995eefcf27a3ac1c5e39698919196`. Incluye el esquema de aplicación, el historial y los catálogos con sus identificadores originales. Contenían cuatro estaciones, dieciséis actividades y dieciséis definiciones de indicadores. Las demás dieciséis tablas estaban vacías. La copia excluye los servicios gestionados Auth y Storage.

La restauración en PostgreSQL 17 temporal reprodujo el inventario de origen. La simulación transaccional remota coincidió con el ensayo local y su reversión recuperó las doce versiones originales. Tras confirmar la migración, una conexión nueva verificó el historial, los catálogos y las huellas del esquema.

| Inventario remoto         | Antes | Después |
| ------------------------- | ----: | ------: |
| Migraciones registradas   |    12 |      13 |
| Tablas protegidas por RLS |    19 |      20 |
| Claves foráneas           |    28 |      31 |
| Índices                   |    52 |      54 |
| Restricciones             |    95 |     110 |
| Políticas RLS             |    37 |      39 |
| Funciones de aplicación   |    65 |      71 |

Se comprobaron permisos en diez RPC y tres tablas de apoyo. Desde el SDK del backend, las tres RPC nuevas rechazaron la llamada anónima con HTTP 401 y código PostgreSQL 42501. Una identidad SQL temporal sin perfil pudo leer el catálogo vacío y recibió denegación al consultar expedientes, acceder a los eventos directamente o invocar la función anterior de listado. El verificador general confirmó las cuatro estaciones, la protección de las tablas y la exclusión del esquema privado de la Data API.

**Activación institucional pendiente.** En el momento de la verificación había cero opciones habilitadas, cero versiones vigentes de acompañamiento, cero solicitudes y cero eventos. Se requiere que la sede confirme las opciones y el documento de autorización antes de habilitar envíos. Las escrituras, el ciclo completo y la concurrencia se probaron en PostgreSQL temporal con datos sintéticos. No se crearon cuentas ni casos de prueba en Supabase. Este despliegue cubre la base de datos y no publica la PWA ni la API en un servicio de alojamiento.
