# Arquitectura de CampusGo Advanced

```mermaid
flowchart LR
  Visitor[Estudiante / visitante] -->|HTTPS| Web[React + TypeScript<br/>Vite SPA]
  Web -->|/api JSON, CORS| API[Express + TypeScript<br/>REST API]
  Web --> SW[Service Worker nativo]
  SW -->|Shell y recursos del build| Cache[Cache Storage<br/>scope + UUID de build]
  Web -->|Avisos consultados y cola de reportes| IDB[(IndexedDB)]
  API -->|Mongoose| Mongo[(MongoDB Atlas)]
  API --> Push[Web Push service]
  Push -->|Push protocol| Browser[Push Service del navegador]
  Browser -->|push event| SW
  SW -->|showNotification| Visitor
  Web -->|Geolocation API: solo bajo acción explícita| Geo[Posición puntual del dispositivo]
  Geo -->|coordenadas opcionales| API
```

## Flujos principales

- Avisos: la SPA consulta `/api/announcements`, conserva los elementos recibidos en IndexedDB y usa esa copia si el API no responde.
- Reportes: el navegador genera un UUID y persiste el reporte antes de intentar `POST /api/reports`; el servidor usa ese UUID como `_id` para hacer idempotentes los reintentos.
- Push: la SPA pide permiso tras una acción del usuario, registra `/sw.js`, crea una suscripción del navegador y la registra en la API. El envío de prueba usa Web Push desde el servidor fuera de producción; no hay actualmente un emisor productivo autorizado.
- Geolocalización: una sola lectura del navegador se adjunta solo si la persona pulsa el botón correspondiente.
- Las actualizaciones del worker esperan el ciclo de vida normal (sin toma de control forzada); la limpieza de caché se limita a versiones anteriores del mismo scope.

El cliente no almacena respuestas API en Cache Storage. Solo los avisos descargados y los reportes creados en el dispositivo se conservan explícitamente en IndexedDB.
