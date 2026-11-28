# Informe final de validación — CampusGo Advanced

**Fecha:** 27 de noviembre de 2026  
**Entorno:** Windows; Node.js `v26.13.0`; npm `11.20.0`; Playwright `1.65.1`.  
**Alcance:** validación local del monorepo. No se desplegó la aplicación ni se conectó a infraestructura productiva.

## Resumen ejecutivo

El build, el typecheck, las pruebas unitarias/de integración y `npm audit` finalizaron correctamente. La suite E2E completa pasa en ejecución serial (7/7), pero falla de forma reproducible en su configuración paralela predeterminada: 2 de 2 ejecuciones terminaron con timeout al esperar que la página quedara controlada por el Service Worker. La prueba aislada que falló pasó al repetirse.

Las rutas de avisos y reportes respondieron correctamente contra Express y MongoDB en memoria. Se verificaron validación, persistencia/idempotencia, rate limiting, navegación offline, cachés PWA y geolocalización simulada. Una sesión manual del navegador tuvo un `Failed to fetch` en el primer intento automático tras reconectar; el reintento manual sincronizó el reporte y la E2E serial aprobó la sincronización automática. Se conserva esa discrepancia como limitación, no se oculta.

**Resultado:** adecuado como demostración local con avisos demo y límites explícitos; **no listo para operar con datos personales o comunicaciones reales** sin autenticación/autorización, configuración de Push, validación de infraestructura y estabilización de la suite paralela.

No se modificó código funcional ni se aplicaron correcciones. Este informe y las evidencias solicitadas se guardaron en sus rutas indicadas; el build regeneró los artefactos `dist`.

## Clasificación y resultados

`PASS` = ejecutada y aprobada; `FAIL` = ejecutada y fallida; `BLOCKED` = impedida por configuración/dependencia; `NOT RUN` = no ejecutada; `SIMULATED` = ejecutada mediante simulación.

### 1. Inspección inicial

| Área | Resultado y evidencia |
|---|---|
| Monorepo y dependencias | `PASS` — npm workspaces: `apps/api`, `apps/web`, `packages/shared`; `package-lock.json` presente y usado por `npm ci`. |
| TypeScript/Vite/Express | `PASS` — TypeScript estricto; build web Vite; API Express 5 con Helmet, CORS, limitador, validación Zod y manejador común de errores. Configuración revisada. |
| MongoDB/modelos | `PASS` — modelos Mongoose de avisos, reportes y suscripciones Push. La instancia de prueba fue MongoDB efímero en memoria, no Atlas. |
| PWA y cliente | `PASS` — manifest, Service Worker nativo, Cache Storage, IndexedDB y sincronización inspeccionados y ejercitados. |
| Pruebas | `PASS` — Vitest API/web y Playwright encontrados; resultados nuevos abajo. |
| Documentación | `PASS` con discrepancia — README y documentos describen el sistema y sus límites. `docs/testing.md` registra una ejecución E2E previa de 7/7; en esta auditoría el comando paralelo predeterminado falló dos veces, aunque la ejecución serial pasó. |
| Git | `BLOCKED` — el directorio no contiene `.git`; no se pudo verificar estado ni diff. |

### 2. Entorno y comandos solicitados

| Comando | Resultado | Evidencia |
|---|---|---|
| `node --version` | `PASS` — `v26.13.0` | [node-version.log](../artifacts/validation/node-version.log) |
| `npm --version` | `PASS` — `11.20.0` | [npm-version.log](../artifacts/validation/npm-version.log) |
| `npm ci` | `PASS`, exit code 0 — añadió 343 paquetes, auditó 347. npm advirtió que los scripts de instalación de `esbuild@0.28.2` y `mongodb-memory-server@11.4.0` no estaban aprobados por `allowScripts`; no se aprobaron ni habilitaron. | [npm-ci.log](../artifacts/validation/npm-ci.log) |
| `npm run build` | `PASS`, exit code 0 — shared, API y web. | [build.log](../artifacts/validation/build.log) |
| `npm run typecheck` | `PASS`, exit code 0 — shared, API y web. | [typecheck.log](../artifacts/validation/typecheck.log) |
| `npm test` | `PASS`, exit code 0 — API 32/32; web 17/17. | [unit-integration.log](../artifacts/validation/unit-integration.log) |
| `npm run test:e2e` — ejecución predeterminada | `FAIL`, 6/7 en cada una de dos corridas. Falla el mismo caso al esperar `navigator.serviceWorker.controller?.state === 'activated'` en `waitForControlledPage`, antes de ejecutar el escenario offline. | [e2e.log](../artifacts/validation/e2e.log), [e2e-parallel-retry.log](../artifacts/validation/e2e-parallel-retry.log), [contexto de error](../artifacts/validation/e2e-parallel-failure-error-context.md), [traza Playwright](../artifacts/validation/e2e-parallel-failure-trace.zip) |
| Repetición del caso E2E fallido | `PASS` — aislado, 1/1. | [e2e-retry.log](../artifacts/validation/e2e-retry.log) |
| Suite E2E completa serial (`--workers=1`) | `PASS` — 7/7. | [e2e-serial.log](../artifacts/validation/e2e-serial.log) |
| `npm audit` | `PASS` — 0 vulnerabilidades reportadas por npm. Esto no constituye una auditoría de seguridad completa. | [npm-audit.log](../artifacts/validation/npm-audit.log) |
| Escaneo de patrones de secretos | `PASS` — 78 archivos de texto de código/documentación examinados, 0 coincidencias candidatas; 0 archivos `.env` reales bajo `apps`. El escaneo no sustituye un gestor de secretos ni auditoría especializada. | [secret-scan-summary.log](../artifacts/validation/secret-scan-summary.log) |

### 3. API y backend

El API se inició localmente con el servidor de pruebas del proyecto, MongoDB en memoria y avisos demo. El health check devolvió `200`, `status: ok` y `mongo: connected`; esa respuesta **no** prueba conexión con Atlas. Las respuestas HTTP completas/parciales están en [api-http-checks.log](../artifacts/validation/api-http-checks.log), [api-errors-cors.log](../artifacts/validation/api-errors-cors.log) y [rate-limit-http.log](../artifacts/validation/rate-limit-http.log).

| Comprobación HTTP | Resultado |
|---|---|
| `GET /api/health` | `PASS` — `200`, MongoDB efímero conectado. |
| Lista de avisos | `PASS` — `200`, 8 avisos etiquetados `[DEMO]`, `demo: true`. |
| Búsqueda `library` + categoría `academic` | `PASS` — `200`, un resultado. |
| Aviso individual válido | `PASS` — `200`; identificador válido inexistente devuelve `404`. |
| Categoría inválida / identificador inválido | `PASS` — `400 VALIDATION_ERROR`. |
| Crear reporte válido / leerlo | `PASS` — `201` / `200`. El registro fue temporal en MongoDB en memoria. |
| Repetir el mismo UUID | `PASS` — `200`, `idempotent: true`, mismo reporte; no se creó un segundo registro. |
| Reporte inválido | `PASS` — `400 VALIDATION_ERROR`. |
| JSON malformado / ruta desconocida | `PASS` — `400 INVALID_BODY` / `404 NOT_FOUND`, sobre JSON consistente. |
| Rate limiting HTTP | `PASS` — instancia efímera con límite global de prueba configurado en 3: primeras tres solicitudes `200`; cuarta y quinta `429 RATE_LIMITED`. El límite del servidor E2E ordinario estaba desactivado; la prueba por ruta también se cubre en Vitest. |
| CORS, origen no configurado | `PASS` — preflight `OPTIONS` devolvió `200`, sin `Access-Control-Allow-Origin` para `http://untrusted.invalid`. CORS no reemplaza autenticación. |
| Push sin VAPID | `BLOCKED` para registro/envío real — `GET /api/push/public-key`, `POST /api/push/subscribe` y `/api/push/test` devolvieron `503 PUSH_NOT_CONFIGURED`. |
| HTTPS inválido en endpoint Push | `PASS` — endpoint `http://` rechazado con `400 VALIDATION_ERROR`; un unsubscribe HTTPS válido respondió `200`. No había una suscripción real que eliminar. |

### 4. Frontend y E2E

- `PASS` — carga inicial, navegación, filtro de emergencia, búsqueda de “library” y detalle de aviso; comprobado tanto en E2E como en navegador.
- `PASS` — envío vacío bloqueado por `required`; el navegador reportó el título y la descripción inválidos y el formulario permaneció disponible.
- `PASS` — a 390 px de ancho simulado no se observó desbordamiento horizontal.
- `PASS` — el E2E serial recorrió búsqueda, filtros y detalle con el API local real.
- `FAIL` — el modo paralelo falla al esperar el control del Service Worker en el caso de reporte offline. La página ya muestra el formulario, pero el controlador no llega al estado esperado dentro de 30 s. La misma prueba pasa aislada y en la suite serial. La causa raíz no quedó establecida; se conserva como inestabilidad reproducible del modo paralelo, no como fallo demostrado del flujo de sincronización.
- `SIMULATED` — en una sesión del navegador integrado, el reporte persistió en IndexedDB y reapareció tras recargar, pero el primer intento automático al restablecer la red terminó en `Failed to fetch`; al usar “Reintentar errores” quedó `Sincronizado`. El E2E serial aprobó la sincronización automática y la comprobación de idempotencia. La diferencia entre ambas sesiones requiere repetición en un navegador de prueba controlado.

### 5. PWA y modo offline

- `PASS` — navegador observó Service Worker `activated`, página controlada, scope `/`, manifest válido y una caché `campusgo:` del build actual.
- `PASS` — precache observado: `/`, `/index.html`, `/offline.html`, manifest, iconos 192/512 y recursos JS/CSS del build.
- `PASS` — con red desconectada mediante Playwright se abrió la SPA y se mostraron avisos previamente guardados en IndexedDB. Las solicitudes `/api` fallaron por desconexión y no aparecieron en Cache Storage.
- `PASS` — E2E de actualización esperó clientes previos, activó la nueva versión, eliminó solo cachés antiguas de CampusGo del mismo scope y conservó una caché de otra aplicación.
- **Nota de implementación:** la navegación offline intenta primero `/index.html` y después `/offline.html`; como el índice se precarga, el fallback normalmente muestra la SPA y su estado offline. `offline.html` está precargado, pero no fue la página servida en la navegación offline observada.
- La desconexión fue simulada por Playwright, no una desconexión física del equipo.

### 6. IndexedDB y sincronización

- `PASS` — el E2E serial guardó offline, recargó, confirmó el registro pendiente en Configuración, reconectó, observó `Sincronizado` y verificó un solo `POST` y un único reporte en backend al repetir el UUID.
- `PASS` — el caso E2E que guarda el reporte en backend y pierde la respuesta reintentó con el mismo UUID; el servidor respondió idempotentemente y no duplicó el registro.
- `SIMULATED` — el navegador integrado mostró persistencia tras reload; la primera sincronización tras reconexión falló con `Failed to fetch`, y un reintento manual completó la sincronización.
- La base IndexedDB es local al perfil de navegador. No se probó recuperación entre dispositivos ni Background Sync del sistema operativo; la implementación no depende de Background Sync.

### 7. Geolocalización

- `PASS` — Playwright concedió permiso y entregó coordenadas simuladas `28.63, -106.07` (precisión configurada 18 m); el flujo se ejecutó solo tras pulsar “Adjuntar mi ubicación”.
- `SIMULATED` — se sustituyó `navigator.geolocation` para simular permiso denegado y error de posición. No hubo solicitudes antes del clic; ambos mensajes de error se mostraron y el formulario siguió disponible sin ubicación.
- Captura móvil simulada de permiso denegado: [geolocation-denied-mobile.png](../artifacts/validation/geolocation-denied-mobile.png).
- `NOT RUN` — ubicación física real del equipo. No se afirma que las coordenadas simuladas correspondan a una lectura física.

### 8. Web Push

- `BLOCKED` — no hay archivos `.env` reales ni claves VAPID disponibles; el servidor respondió `503 PUSH_NOT_CONFIGURED`. No se generaron ni sobrescribieron claves.
- `PASS` — las pruebas Vitest cubren clave pública, upsert/unsubscribe, validación HTTPS, envío dirigido y limpieza ante respuestas simuladas `404/410`, además del bloqueo `403 PUSH_TEST_DISABLED` en producción. El proveedor Push está simulado en esas pruebas.
- `NOT RUN` — creación/persistencia de una suscripción real en navegador, aceptación por un proveedor real y recepción/visualización de una notificación. No deben confundirse suscripción registrada, aceptación del servicio Push y recepción en el dispositivo.
- El backend carece de autenticación; el endpoint de prueba está bloqueado en producción y no existe otro emisor productivo autorizado.

### 9. Seguridad, privacidad y rendimiento

**Observaciones de seguridad**

- `PASS` — Helmet, CORS con lista de orígenes, límite de cuerpo JSON de 100 KB, Zod en entradas, limitadores globales y específicos, y errores internos con respuesta genérica fueron revisados; errores de validación y rate limit se probaron por HTTP.
- `PASS` — revisión de secretos: no existen `.env` reales bajo `apps`; el escaneo de 78 archivos no detectó patrones candidatos. La respuesta 503 confirma que Push no estaba configurado. No se imprimieron claves.
- **Riesgo alto antes de uso real:** no hay autenticación/autorización. La creación y consulta de reportes y la administración de suscripciones son endpoints públicos. Los UUID no son autorización; una ubicación opcional y la descripción pueden ser datos personales. CORS no impide clientes no navegador ni llamadas directas.
- **Riesgo de privacidad/operación:** no se validaron políticas de retención, acceso, borrado, consentimiento institucional, auditoría de acceso ni protección de MongoDB en una instalación real.
- `npm audit` reportó cero vulnerabilidades conocidas para el árbol auditado; no garantiza que la aplicación sea segura.

**Rendimiento observado**

- Build web: JS `368.17 kB` (`113.76 kB` gzip); CSS `12.31 kB` (`3.68 kB` gzip).
- En una navegación local de preview, con caché de navegador/service worker y loopback, se midieron `responseStart 7 ms`, `DOMContentLoaded 49 ms` y `load 49 ms`. Es una medición puntual simulada, no un benchmark de producción. No se ejecutó Lighthouse ni se midió red real, LCP/INP/CLS o carga bajo concurrencia.

### 10. Pendientes y recomendación de entrega

1. Investigar y estabilizar el timeout de control del Service Worker en E2E paralelo; exigir que `npm run test:e2e` predeterminado sea repetible antes de usarlo como gate de entrega.
2. Repetir el escenario de sincronización con reconexión controlada para entender el primer `Failed to fetch`; verificar persistencia del mismo UUID y resultado sin intervención manual.
3. Antes de datos reales, definir autenticación/autorización para reportes y Push, controles de acceso a coordenadas, retención/borrado y mitigación de abuso.
4. Probar contra MongoDB de staging con TLS/credenciales administradas, y ejecutar una prueba Push controlada con VAPID autorizado en desarrollo/staging. No probar envío Push real en producción con el endpoint de test.
5. Revisar/aprobar expresamente los scripts de instalación bloqueados por `allowScripts` de acuerdo con la política del entorno.
6. Validar instalación PWA, actualizaciones, permisos y notificaciones en dispositivos/navegadores objetivo y con intervención humana.
7. Considerar fallar explícitamente al arrancar si solo se configura una de las dos claves VAPID; el código actual interpreta un par incompleto como Push no configurado.

**No se realizaron correcciones**. Se espera autorización antes de proponer/aplicar cambios funcionales.

## Evidencia y reproducibilidad

Logs y capturas nuevas están en [artifacts/validation/](../artifacts/validation/): versiones, instalación, build, typecheck, Vitest, ambas corridas paralelas, repetición aislada, E2E serial, audit, escaneo de secretos, solicitudes HTTP, rate limiting, arranque de servicios y captura de geolocalización simulada. La traza y el contexto del timeout paralelo se conservaron por separado en ese directorio.

Servicios efímeros y MongoDB en memoria se cerraron al finalizar la validación. No se desplegó, no se modificaron archivos `.env` y no se cambiaron funcionalidades.
