# Informe de auditoría final

**Fecha:** 27 de noviembre de 2026  
**Alcance:** revisión final de Service Worker, caché, reintentos offline, Web Push y verificación del monorepo. Este informe describe pruebas locales; no representa un despliegue productivo.

## Resumen

Los cambios revisados compilan y pasan las pruebas unitarias, de integración y E2E ejecutadas en este entorno. Se corrigieron los riesgos de caché/actualización del Service Worker, el envío Push de prueba no dirigido y la recuperación de reportes interrumpidos. La integración Push productiva y la protección de datos por autenticación siguen siendo limitaciones abiertas y deben resolverse antes de operar con información real.

## Hallazgos y resolución

1. **Aislamiento y ciclo de vida del Service Worker.** Las cachés ahora incluyen una versión por build y el scope del registro; el build comprueba los recursos precargados. La limpieza queda limitada a versiones anteriores de la misma aplicación y scope. El worker usa el ciclo de vida normal, sin forzar `skipWaiting()` ni `clients.claim()`, y navegación usa red primero con fallback offline. Las rutas `/api` quedan fuera de Cache Storage.
2. **Endpoint de prueba Push.** El envío de prueba exige el endpoint HTTPS de una suscripción concreta y no permite difusión. En producción `/api/push/test` responde `403 PUSH_TEST_DISABLED`, puesto que el API no autentica a quien invoca esa ruta.
3. **Reintento e idempotencia de reportes.** Los registros que quedaron en `syncing` se vuelven reintentables conservando su UUID. La cola solo los marca como sincronizados cuando el servidor confirma el mismo identificador; una respuesta perdida no genera un reporte nuevo.
4. **Exposición de errores.** Los errores HTTP no clasificados no devuelven mensajes internos arbitrarios.

## Validación observada

Entorno: Windows, Node.js `v26.13.0`, npm `11.20.0`.

| Comprobación | Resultado |
| --- | --- |
| `npm ci` | Exit code 0; instaló 343 paquetes, auditó 347 y reportó 0 vulnerabilidades. |
| `npm run build` | Exit code 0 en shared, API y web; precache de 8 recursos esenciales. |
| `npm run typecheck` | Exit code 0. |
| `npm test` | Exit code 0; API 32/32 y frontend 17/17. |
| Typecheck Playwright | Exit code 0. |
| `npm run test:e2e` | Exit code 0; Playwright 7/7. |
| `npm audit` | Exit code 0; 0 vulnerabilidades. |
| Escaneo de secretos corregido | 74 archivos revisados, ninguna coincidencia de secretos configurados y ningún `.env` real; solo se permiten ejemplos. |
| Versionado del Service Worker | Dos builds observados generaron UUID distintos; comparación en `artifacts/verification/sw-build-version.log`. |

Los escenarios E2E incluyen consulta y filtrado de avisos; reporte offline y sincronización idempotente; replay con el mismo UUID tras perder la respuesta; lectura offline tras instalar el worker; actualización controlada del worker; solicitud explícita de ubicación; y manejo del estado Push sin VAPID. Los logs de ejecución se conservan en `artifacts/verification/`; el detalle de comandos y resultados está en [testing.md](./testing.md).

## Riesgos y límites pendientes

- **Autenticación y autorización:** el API actual no autentica usuarios ni autoriza el acceso a reportes o suscripciones Push. Los UUID no son controles de acceso. Los reportes pueden incluir ubicación; antes de uso real se requieren identidad, autorización, límites de acceso, retención y protección contra abuso.
- **Entrega Push productiva:** no se verificó entrega a un servicio Push real. Vitest simula `web-push`; E2E confirma `503 PUSH_NOT_CONFIGURED` porque no hay VAPID configurado. `/api/push/test` se bloquea en producción y actualmente no existe otro emisor productivo autorizado.
- **Infraestructura:** las pruebas usan MongoDB en memoria, no Atlas. No se desplegó el frontend ni el API, no se verificó TLS/HTTPS en un proveedor y no se probó la instalación en sistemas operativos o tiendas.
- **Geolocalización:** se probaron permisos y errores mediante respuestas controladas del navegador; no se consultó la ubicación física del equipo.
- **Instalación:** `npm ci` advirtió que los scripts de instalación de `esbuild@0.28.2` y `mongodb-memory-server@11.4.0` no están aprobados por `allowScripts`. Build y pruebas posteriores finalizaron correctamente; revisar y aprobar esos scripts conforme a la política del entorno de despliegue.
- **Metadatos Git:** el directorio de trabajo no contiene `.git`, por lo que no fue posible verificar `git status` ni un diff final.

No se declara el sistema desplegado ni se afirma una entrega Push productiva. Para los detalles técnicos y pasos de despliegue, consultar [technical-documentation.md](./technical-documentation.md) y [deployment.md](./deployment.md).
