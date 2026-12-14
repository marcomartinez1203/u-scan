# Consentimiento informado de U-Scan

El Formato II describe un piloto voluntario de primer ingreso y la exploración de posibles barreras de accesibilidad mediante respuestas e interacciones. El modelo aprobado distingue dos finalidades. La participación en el tamizaje y el tratamiento de sus datos requieren una decisión sobre ese documento. El acompañamiento y la comunicación de información pertinente a Bienestar requieren otra. El estudiante puede autorizar el acompañamiento, rechazar el tamizaje y solicitar apoyo sin resultados previos.

## Documentos y revisión institucional

Los textos de `consent-text.ts` son **propuestas pendientes de revisión institucional**. Se presentan sin controles de decisión mientras falte una versión publicada para esa finalidad. El personal institucional responsable debe revisar los textos, determinar los datos indispensables, los destinatarios y las condiciones de conservación, identificar al responsable del tratamiento y sus canales de contacto, e indicar cómo conocer, actualizar, rectificar o solicitar la supresión de los datos y obtener prueba de la autorización. También debe definir el tratamiento de datos sensibles y el procedimiento aplicable a menores si participan. La retirada en la PWA afecta a la autorización y conserva el registro de la decisión. Una solicitud de eliminación de datos sigue su propio trámite. [Ley 1581 de 2012, artículos 4–9, 12 y 14–17](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981)

La publicación institucional utiliza el catálogo existente `uscan.consent_versions`. Cada finalidad tiene su propia versión, texto inmutable e instante de entrada en vigor. La aplicación muestra el texto exacto publicado. Una nueva versión efectiva exige una nueva decisión para esa finalidad. La API y el navegador carecen de permisos para publicar. La interfaz permite leer el texto y cerrar la pantalla sin decidir. Aceptar, rechazar o retirar requiere una confirmación explícita.

## API y persistencia

| Método y ruta                              | Comportamiento                                                                                                                            |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/consents`                     | Documentos vigentes y última decisión del titular para cada versión vigente. Un perfil pendiente puede leer los documentos.               |
| `GET /api/v1/consents/history?offset=0`    | Historial propio en páginas de 20 decisiones, con el documento de cada decisión, su fecha y la de retirada cuando corresponde.            |
| `POST /api/v1/consents/:purpose/decisions` | Recibe `versionId` y `decision` (`accepted` o `declined`). Devuelve el identificador de la decisión. Una versión sustituida devuelve 409. |
| `POST /api/v1/consents/withdrawals`        | Recibe `consentId` y devuelve 204 tras retirar una aceptación propia.                                                                     |
| `GET /api/v1/consents/:purpose/access`     | Devuelve 204 si existe aceptación propia, vigente y sin retirar para esa finalidad. Devuelve 403 si falta el requisito.                   |

`:purpose` admite `screening` y `support`. Express reutiliza la verificación de identidad de la subfase 9.1 y exige un estudiante vinculado para registrar decisiones, retirarlas y habilitar operaciones. El servidor deriva el titular del JWT. PostgreSQL registra las fechas, valida la versión efectiva y conserva las decisiones en `uscan.consents`. Los RPC existentes `uscan_versions`, `uscan_consents`, `uscan_decide` y `uscan_withdraw` aplican los permisos del modelo. [Modelo y políticas](../database/relational-model.md)

El mapa se puede explorar sin participar. La descripción de una estación consulta el permiso del tamizaje. Una caída de red o un error impide habilitar la participación. El control HTTP informa del permiso en el momento de la consulta. Las operaciones de base de datos `uscan_start` y `uscan_refer` comprueban nuevamente titular, finalidad, versión y retirada dentro de su transacción. Retirar el tamizaje detiene las sesiones abiertas asociadas. La información del perfil y de autorizaciones se obtiene con `no-store`; las decisiones se envían en línea sin cola de reintentos offline.

## Pruebas y archivos de la subfase

Desde la raíz, ejecuta `npm test --workspace=@u-scan/api`, `npm run test:e2e --workspace=@u-scan/pwa`, `npm run test:pwa --workspace=@u-scan/pwa` y `npm run check`. En Windows puedes usar Edge mediante `$env:PLAYWRIGHT_CHANNEL='msedge'`. El diagnóstico del proyecto alojado es `npm run check:schema --workspace=@u-scan/api`. Los comandos para las pruebas SQL aisladas y la concurrencia con PostgreSQL 17 están en la [guía de la base de datos](../database/phase-7.md).

| Área          | Archivos creados                                                                                                                                           | Archivos modificados                                                                                                |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| API           | `apps/api/src/modules/consents/{consent.routes.ts,consent.service.ts,consent.repository.ts,consent.schema.ts}`                                             | `apps/api/src/app.ts`, `apps/api/package.json`, `apps/api/scripts/check-schema.mjs`, `packages/shared/src/index.ts` |
| PWA           | `apps/pwa/src/features/consents/{ConsentsPage.tsx,ConsentCard.tsx,ConsentHistory.tsx,ScreeningPermission.tsx,consent-api.ts,consent-text.ts,consents.css}` | `AppRoutes.tsx`, `AuthForm.tsx`, `StudentProfilePage.tsx`, `JourneyPage.tsx`, `Dialog.tsx`                          |
| Pruebas       | `apps/api/tests/consents.mjs`, `apps/pwa/tests/consents.spec.ts`                                                                                           | `apps/api/tests/{relational-model.mjs,consent-concurrency.mjs}`, `apps/pwa/tests/{auth-fixture.ts,pwa.spec.ts}`     |
| Documentación | `docs/architecture/consents.md`                                                                                                                            | `README.md`                                                                                                         |
