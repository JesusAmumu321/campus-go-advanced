# Documentación técnica

## Objetivo

CampusGo Advanced es una PWA universitaria para consultar avisos y reportar incidencias. Mantiene disponibles los avisos descargados y permite guardar reportes para enviarlos después, cuando vuelve la conexión. Los registros de demostración se identifican como tales y no representan comunicaciones oficiales de la UTCH.

## Arquitectura y tecnologías

El repositorio es un monorepo npm con workspaces:

- `apps/web`: React, TypeScript estricto, Vite, React Router y Vitest.
- `apps/api`: Node.js, Express 5, TypeScript, Mongoose, Zod, Vitest y Supertest.
- `packages/shared`: contratos, tipos de dominio y esquemas Zod compartidos.
- `e2e`: escenarios de navegador Playwright.

La aplicación web usa JSON y el sobre común `{ success: true, data }` o `{ success: false, error }`. En desarrollo Vite reenvía `/api` a `http://localhost:4000`; en despliegue se configura `VITE_API_BASE_URL` con el origen del API.

## API existente consumida por el frontend

El frontend se ajusta a estas rutas existentes; no se añadieron rutas:

| Método | Ruta | Entrada / respuesta |
|---|---|---|
| `GET` | `/api/health` | Estado del servicio y conexión MongoDB. |
| `GET` | `/api/announcements` | Query `search`, `category`, `page`, `limit`; `data` contiene `items`, `total`, `page`, `limit`. |
| `GET` | `/api/announcements/:id` | Aviso dentro de `data`. |
| `POST` | `/api/reports` | `CreateReportInput`; devuelve `data.report` e `data.idempotent`. |
| `GET` | `/api/reports/:id` | Reporte almacenado dentro de `data`. |
| `GET` | `/api/push/public-key` | `data.publicKey`; responde `503 PUSH_NOT_CONFIGURED` si falta VAPID. |
| `POST` | `/api/push/subscribe` | Suscripción Push JSON; respuesta `{ subscribed, endpoint }`. |
| `POST` | `/api/push/unsubscribe` | `{ endpoint }`; elimina la suscripción del servidor. |
| `POST` | `/api/push/test` | `{ endpoint: "https://..." }`; respuesta `{ sent, failed, results }`. Solo selecciona ese endpoint y se bloquea en producción. El resultado indica aceptación por el servicio Push, no visualización garantizada. |

La creación de reportes requiere un UUID, categoría compartida, título, descripción y fecha ISO; `location` opcional contiene latitud, longitud y precisión. Las categorías de UI se mapean a las categorías existentes (`facilities`, `safety`, `other`), sin modificar el contrato.

## Estructura de datos

MongoDB mantiene tres modelos Mongoose:

- `Announcement`: título, contenido, categoría, autor, fecha, etiquetas y bandera `demo`.
- `Report`: UUID como `_id`, categoría, título, descripción, ubicación opcional, fecha del cliente y fecha de creación.
- `PushSubscription`: endpoint único, llaves públicas de suscripción, expiración y fecha de alta.

Los tipos de estas entidades están definidos en `packages/shared`; el frontend reutiliza esos tipos y el esquema compartido de creación de reportes.

## Frontend, almacenamiento y sincronización

IndexedDB usa la base `campusgo` con stores `announcements` y `reports`. La aplicación conserva avisos obtenidos por el API; ante fallo de red puede presentar la copia local. No se cachean respuestas privadas del API en Cache Storage.

Antes de enviar un reporte se guarda localmente con `crypto.randomUUID()`. Los estados son `pending`, `syncing`, `synced` y `error`. Solo se marca `synced` cuando el servidor confirma el mismo UUID. Un error conserva el reporte y el mismo UUID; Configuración permite sincronizar y reintentar errores. Un registro que quedó `syncing` tras cerrar/interrumpir una pestaña también se vuelve a intentar con su UUID original, aprovechando la idempotencia del API. La aplicación intenta recuperar la cola al iniciar si ya hay conexión, y vuelve a sincronizar con el evento `online` o acciones manuales; no depende de Background Sync.

## Service Worker y caché

`apps/web/public/sw.js` es un Service Worker nativo. Durante `vite build`, el plugin de `apps/web/vite.config.ts` crea un UUID nuevo por compilación, incorpora los nombres reales de los recursos emitidos y falla si falta un recurso esencial. Cada caché está aislada por scope de registro y UUID. La instalación precarga el shell, manifest, página offline, iconos y todos los recursos de build. Para navegación intenta la red primero y utiliza `index.html` o la página offline cacheados como fallback. Recursos estáticos same-origin siguen estrategia cache-first con almacenamiento de respuestas exitosas. Las rutas `/api` y `/api/` se excluyen y no se guardan datos API en Cache Storage.

El worker no llama a `skipWaiting()` ni a `clients.claim()`: una actualización no toma control de pestañas existentes de forma forzada. La versión nueva espera a que el ciclo de vida normal del navegador permita activarla; al activarse, elimina únicamente cachés de versiones anteriores con el prefijo de esa misma app y scope.

Los eventos `push` muestran la notificación recibida mediante `showNotification`; los clics abren/enfocan una ventana de la misma aplicación. El manifest usa modo `standalone` e iconos PNG de 192 y 512 píxeles.

## Notificaciones Push

El usuario inicia el flujo desde Configuración. El frontend pide permiso, obtiene la llave pública de `GET /api/push/public-key`, crea una suscripción `PushManager` y la persiste en el endpoint existente. El endpoint de prueba requiere una URL HTTPS concreta, solo selecciona esa suscripción y está desactivado en producción con `PUSH_TEST_DISABLED`; el cliente muestra los errores del servidor. Las suscripciones con respuestas 404/410 se consideran vencidas y se quitan del navegador. Fuera de producción, el endpoint puede invocar `web-push` cuando VAPID está configurado; no se comprobó entrega a un servicio Push real en esta ejecución. El servidor no tiene otro disparador de notificaciones ni un emisor productivo autorizado.

La llave privada VAPID solo reside en el entorno del servidor. Web Push y Service Worker requieren HTTPS en producción; `localhost` es excepción de desarrollo. Una suscripción guardada por esta API no tiene asociación a una cuenta de usuario porque el backend actual no incorpora autenticación.

## Geolocation API

No se consulta la ubicación al cargar la aplicación. La acción “Adjuntar mi ubicación” realiza una lectura puntual (`getCurrentPosition`) con tiempo de espera; gestiona permisos denegados, timeout y falta de soporte. La posición y precisión aproximada se muestran y solo se envían si la persona decide incluirla.

## Seguridad y privacidad

- No hay claves privadas ni credenciales en el frontend.
- Se excluyen `/api` y contenido potencialmente privado del caché del Service Worker.
- Los datos locales de reportes permanecen en el almacenamiento del navegador de ese dispositivo.
- La ubicación es opcional, puntual y activada explícitamente.
- El API aplica Helmet, CORS configurable, validación Zod, limitación de solicitudes y respuestas de error consistentes.
- Los errores internos no clasificados no exponen mensajes arbitrarios en respuestas HTTP 4xx/5xx.
- El backend actual no tiene autenticación/autorización para reportes o suscripciones Push; antes de usarlo con datos sensibles o cuentas reales, se debe definir identidad, controles de acceso, retención y protección contra abuso.
- Configurar `CORS_ORIGINS` con orígenes concretos, secretos únicamente en el entorno del proveedor y MongoDB Atlas con lista de IPs restringida.

## Verificación

Los comandos y resultados observados para esta entrega se registran en [testing.md](./testing.md). Playwright usa `apps/api/scripts/test-server.ts`, que levanta el API Express real sobre MongoDB en memoria y siembra avisos demo. El servidor E2E no configura VAPID; por eso la suite confirma el error de configuración Push, pero no una entrega Push real.
