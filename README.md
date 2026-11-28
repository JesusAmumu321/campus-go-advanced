# CampusGo Advanced

PWA universitaria para consultar avisos y reportar incidencias, incluso sin conexión.

> **Datos de demostración:** los avisos creados por el seed se identifican con `[DEMO]` y `demo: true`. No son comunicaciones oficiales de la UTCH.

## Capacidades

- Avisos recientes, búsqueda, filtro, detalle y copia local para lectura offline.
- Reportes online/offline almacenados en IndexedDB y sincronizados con UUID idempotente.
- Geolocalización opcional, de una sola lectura y solicitada bajo acción explícita.
- Integración Web Push con suscripciones reales y configuración VAPID en el servidor.
- Service Worker nativo, manifest instalable y fallback de navegación offline.

## Estructura

```text
apps/web       React + TypeScript + Vite PWA
apps/api       Express + TypeScript + MongoDB REST API
packages/shared Tipos y esquemas Zod compartidos
docs           Documentación técnica, API, despliegue y pruebas
e2e            Escenarios Playwright
```

## Instalación y desarrollo

Requiere Node.js 20.19+ o 22.12+, npm y MongoDB disponible.

```bash
npm ci
```

Copia `apps/api/.env.example` a `apps/api/.env` y define `MONGO_URI`. Opcionalmente configura claves VAPID para notificaciones Push. La aplicación web usa `/api` por defecto y Vite reenvía las peticiones a `http://localhost:4000`.

En terminales separadas:

```bash
npm run dev:api
npm run dev:web
```

Web: `http://localhost:5173`; API: `http://localhost:4000`.

Para cargar avisos claramente marcados como demostración:

```bash
npm run seed
```

Para habilitar Push, genera claves y configura `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT` en el entorno del API:

```bash
npm run -w @campusgo/api vapid
```

No pongas la clave privada en el frontend ni en archivos versionados.

## Scripts disponibles

```bash
npm run build       # Compila shared, API y web
npm run typecheck   # Comprueba tipos en todos los workspaces
npm test            # Pruebas API y frontend
npm run test:e2e    # Compila el frontend y ejecuta Playwright
npm run seed        # Carga datos de demostración
```

La primera ejecución E2E puede requerir `npx playwright install chromium`. Playwright levanta el API Express y MongoDB en memoria con avisos demo. Web Push real requiere claves VAPID configuradas; la suite confirma el error del servidor cuando faltan, no una entrega Push a un navegador.
El endpoint de notificación de prueba requiere indicar una suscripción concreta y se desactiva en producción mientras el API no tenga autenticación. Actualmente no hay otro disparador de envío productivo; para entregar avisos en producción hace falta incorporar un emisor autorizado.

## Configuración y despliegue

Consulta:

- [Arquitectura](docs/architecture.md)
- [Documentación técnica](docs/technical-documentation.md)
- [Referencia API](docs/api.md)
- [Despliegue y variables](docs/deployment.md)
- [Pruebas y resultados](docs/testing.md)
- [Informe de auditoría final](docs/final-audit-report.md)

Para frontend y API en orígenes diferentes, define `VITE_API_BASE_URL` antes de compilar y permite el origen del frontend en `CORS_ORIGINS`. Producción requiere HTTPS para Service Worker, Geolocation y Web Push. El backend actual no incluye autenticación de usuarios; considera ese límite antes de operar con datos sensibles.
