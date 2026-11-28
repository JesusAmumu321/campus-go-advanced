# Despliegue

## Requisitos

- Node.js `^20.19.0` o `>=22.12.0` y npm (rango requerido por Vite 8).
- MongoDB local o MongoDB Atlas.
- HTTPS para Service Worker, Geolocation y Push en producción.

Desde la raíz del monorepo:

```bash
npm ci
```

## Variables de entorno

Copia `apps/api/.env.example` a `apps/api/.env` para desarrollo. `apps/web/.env.example` documenta la variable opcional del cliente. No copies valores secretos a archivos versionados.

### API

| Variable | Uso |
|---|---|
| `NODE_ENV` | `development`, `test` o `production`. |
| `PORT` | Puerto HTTP del API; predeterminado `4000`. |
| `MONGO_URI` | URI de MongoDB local o Atlas. |
| `CORS_ORIGINS` | Orígenes web permitidos, separados por comas. |
| `VAPID_PUBLIC_KEY` | Llave pública VAPID; el API la entrega al cliente. |
| `VAPID_PRIVATE_KEY` | Llave privada VAPID; secreto exclusivo del servidor. |
| `VAPID_SUBJECT` | Contacto VAPID, normalmente `mailto:...`. |
| `RATE_LIMIT_*` | Límites configurables; ver `apps/api/.env.example`. |

Genera un par nuevo de claves para el entorno:

```bash
npm run -w @campusgo/api vapid
```

Guarda ambos valores en el gestor de secretos del proveedor, nunca en el frontend o el repositorio. La clave pública la sirve el endpoint existente `GET /api/push/public-key`.
El endpoint `/api/push/test` es solo para entornos no productivos y requiere una suscripción HTTPS específica. En producción responde `403 PUSH_TEST_DISABLED`; el backend no tiene autenticación para autorizar pruebas push de forma segura. No existe actualmente otro disparador de envío productivo, así que para entregar avisos reales en producción debe añadirse un emisor con autorización antes de habilitar envíos.

### Frontend

`VITE_API_BASE_URL` es opcional y debe ser el origen del API, sin `/api` al final. Vacía, las peticiones usan `/api` en mismo origen. En desarrollo Vite hace proxy hacia `localhost:4000`. En despliegue separado, define la variable al compilar y agrega el origen HTTPS del sitio web a `CORS_ORIGINS` del backend. Las variables `VITE_*` se incorporan al bundle y nunca deben contener secretos.

## MongoDB Atlas

1. Crea un cluster y una base de datos `campusgo`.
2. Crea un usuario de base de datos con permisos mínimos requeridos.
3. Configura Network Access para aceptar solo las IPs de salida del backend.
4. Copia la URI SRV a `MONGO_URI` como secreto del servicio API.
5. Si se quieren cargar avisos de muestra, ejecuta `npm run seed`; se etiquetan como demostración y no son oficiales.

## Compilación y despliegue del frontend

```bash
npm run build -w @campusgo/shared
npm run build -w @campusgo/web
```

Publica `apps/web/dist` en un hosting estático (por ejemplo, Netlify, Render Static o equivalente). El hosting debe servir `index.html` para rutas SPA como `/announcements/:id`, y conservar accesibles `/sw.js`, `/manifest.webmanifest`, `/offline.html` e `/icons/`. La salida se debe servir con HTTPS. Haz que `/sw.js` sea revalidable para recibir actualizaciones; no lo caches indefinidamente en el proxy.

## Compilación y despliegue del backend

```bash
npm run build -w @campusgo/shared
npm run build -w @campusgo/api
npm run start -w @campusgo/api
```

Despliega el workspace desde el monorepo para que el paquete compartido y sus dependencias estén presentes. Configura las variables del API en el servicio Node y establece `CORS_ORIGINS` al origen de producción del frontend. El API necesita conexión de salida hacia MongoDB Atlas y los servicios Push del navegador.

## HTTPS y VAPID

Termina TLS en el hosting o proxy administrado y verifica que frontend y API solo sean accesibles por HTTPS. Configura un par VAPID por entorno, conserva la llave privada exclusivamente como secreto del backend y mantén estable el par mientras existan suscripciones registradas. Si se rota, los clientes deberán suscribirse de nuevo. Push requiere navegador compatible y permiso explícito.
