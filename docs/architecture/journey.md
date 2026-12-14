# Mi recorrido · Subfase 9.4

## Uso

Abre `/recorrido` con una cuenta vinculada a un estudiante. El mapa y la lista permiten consultar las descripciones de Visual, Auditiva, Cognitiva y Tecnológica sin iniciar el tamizaje. La participación requiere aceptar la versión vigente del consentimiento de tamizaje. La autorización para solicitar apoyo institucional sigue siendo independiente.

- **Iniciar recorrido** abre una sesión o recupera la que ya estaba abierta. El servidor registra las fechas.
- **Entrar en la estación** registra la entrada. Puedes explorar otra estación en cualquier momento.
- **Pausar y salir** vuelve a la cuenta y conserva la sesión abierta. Al volver a entrar desde cualquier dispositivo, **Continuar recorrido** lleva el foco a una estación en progreso o pendiente.
- **Cerrar sin terminar** pide confirmación y cierra la sesión de forma definitiva. El historial conserva el avance.
- **Finalizar recorrido** requiere cuatro estaciones completadas. Esta acción queda reservada para cuando los módulos de actividades acrediten la finalización.

## Contrato HTTP

Las rutas usan el prefijo `/api/v1`, un token de Supabase Auth y respuestas con `Cache-Control: no-store`. Los parámetros de sesión y estación son UUID. Las escrituras se envían sin cuerpo. Zod rechaza campos adicionales, incluidos el estado, el estudiante y las fechas.

| Método | Ruta                                               | Respuesta                                                                                                         |
| ------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| GET    | `/stations`                                        | Catálogo existente                                                                                                |
| GET    | `/journey`                                         | Autorización, sesión abierta o última cerrada, estaciones y avance. Sin autorización muestra solo el mapa inicial |
| POST   | `/journey/sessions`                                | Identificador de la sesión creada o recuperada                                                                    |
| GET    | `/journey/sessions?offset=0`                       | Hasta 20 sesiones propias y siguiente desplazamiento                                                              |
| GET    | `/journey/sessions/:sessionId`                     | Avance de una sesión propia                                                                                       |
| PUT    | `/journey/sessions/:sessionId/stations/:stationId` | Entrada idempotente, HTTP 204                                                                                     |
| POST   | `/journey/sessions/:sessionId/stop`                | Interrupción definitiva, HTTP 204                                                                                 |
| POST   | `/journey/sessions/:sessionId/finish`              | Finalización validada en PostgreSQL, HTTP 204                                                                     |

El servidor exige un perfil vinculado. La consulta de historial, el detalle y las escrituras requieren consentimiento vigente. Una sesión ajena no se devuelve en el detalle. Un cambio de estado inválido devuelve 409. Ante una pérdida de conexión o un fallo de confirmación, vuelve a consultar el recorrido antes de repetir la acción.

## Persistencia y permisos

La relación `students → consents → screenings → station_runs` vincula la sesión con su propietario. El backend transmite el token del estudiante a Supabase. Las consultas `uscan_sessions` y `uscan_runs` respetan RLS. Para una sesión abierta, la ausencia de una fila de estación indica «Pendiente». Una fila sin `completed_at` indica «En progreso». Solo una fecha de finalización confirmada indica «Completada». El avance es el número de estaciones completadas dividido por cuatro.

La migración `20261212000100_journey.sql` actualiza cuatro funciones existentes y conserva las tablas, firmas, permisos y políticas del modelo. El bloqueo por estudiante serializa la apertura, la entrada y el cierre con la retirada del consentimiento. `uscan_start` reutiliza la sesión activa y `check_screening` impide una segunda apertura. La migración se detiene si encuentra duplicados previos. `uscan_station` rechaza peticiones de finalización desde el cliente. `uscan_end` permite cerrar una sesión abierta y exige las cuatro estaciones para finalizar. La retirada de la autorización interrumpe la sesión asociada.

La PWA vuelve a leer el estado después de cada escritura, al cargar, al recuperar el foco y cada 30 segundos mientras la página está visible. La vista protegida se suspende sin conexión. El Service Worker conserva su configuración para recursos estáticos. El progreso no se guarda en almacenamiento local ni se encolan acciones desconectadas.

## Pruebas reproducibles

Desde la raíz del repositorio, con el entorno de desarrollo configurado, ejecuta los siguientes comandos. Las pruebas Playwright requieren un navegador instalado. En Windows con Edge puedes usar `$env:PLAYWRIGHT_CHANNEL='msedge'`.

```powershell
npm run check
npm test --workspace=@u-scan/api
npm test --workspace=@u-scan/pwa
npm run test:e2e --workspace=@u-scan/pwa
npm run test:pwa --workspace=@u-scan/pwa
npm run check:schema --workspace=@u-scan/api
```

Las pruebas HTTP usan Express y el SDK con un proveedor local. Playwright usa respuestas controladas, dos contextos independientes, reconexión, fallos de escritura y auditorías de accesibilidad. Los estados de finalización se preparan únicamente en pruebas aisladas. Para comprobar transacciones reales, ejecuta los dos procedimientos locales de [pruebas PostgreSQL](../database/phase-7.md) con PGlite y PostgreSQL 17. Incluyen ocho aperturas simultáneas, aislamiento entre estudiantes, intentos de finalización indebida y retirada concurrente.

La comprobación del proyecto Supabase es de solo lectura. Para una prueba integral con la institución se requiere un estudiante vinculado y una versión oficial vigente aceptada. En dos navegadores, abre la misma cuenta, inicia el recorrido, entra en una estación y verifica que el otro navegador recupere el mismo avance. La entrada por sí sola mantiene el contador en cero.
