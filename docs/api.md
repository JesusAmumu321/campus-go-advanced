# Referencia del API consumido

Todas las respuestas exitosas usan `{ "success": true, "data": ... }`; los errores usan `{ "success": false, "error": { "code", "message", "details?" } }`.

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/health` | Estado del servicio y MongoDB. |
| `GET` | `/api/announcements?search=&category=&page=1&limit=20` | Lista paginada; `limit` máximo 50. |
| `GET` | `/api/announcements/:id` | Consulta un aviso por UUID. |
| `POST` | `/api/reports` | Crea reporte con UUID de cliente; replay idempotente devuelve el mismo reporte. |
| `GET` | `/api/reports/:id` | Consulta reporte por UUID. |
| `GET` | `/api/push/public-key` | Obtiene la llave pública VAPID. |
| `POST` | `/api/push/subscribe` | Guarda/actualiza una suscripción Push. |
| `POST` | `/api/push/unsubscribe` | Elimina por endpoint. |
| `POST` | `/api/push/test` | `{ "endpoint": "https://..." }`; envía a una sola suscripción. Está desactivado en `NODE_ENV=production` (403 `PUSH_TEST_DISABLED`). |

El endpoint de prueba requiere un endpoint HTTPS y no admite difusión sin destino. Responde `404 NO_SUBSCRIPTIONS` si no existe, `503 PUSH_NOT_CONFIGURED` si faltan claves VAPID fuera de producción y `403 PUSH_TEST_DISABLED` en producción. El origen y CORS se configuran con `VITE_API_BASE_URL` y `CORS_ORIGINS`, respectivamente. Para las formas JSON exactas, consulta los esquemas en `packages/shared/src/schemas.ts` y las rutas existentes de `apps/api/src/routes/`.
