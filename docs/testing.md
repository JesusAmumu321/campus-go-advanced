# Pruebas y resultados

## Comandos

Desde la raíz del monorepo, con Node.js dentro del rango `^20.19.0 || >=22.12.0`:

```powershell
npm ci
npm run build
npm run typecheck
npm test
npm run test:e2e
npm audit
```

`npm test` ejecuta las suites de Vitest del API y del frontend. La suite del API usa MongoDB en memoria y Supertest; la suite web usa Vitest, Testing Library y fake-indexeddb. `npm run test:e2e` inicia Playwright y usa el API y una base MongoDB en memoria. Las pruebas E2E no requieren una instancia productiva ni servicios externos.

## Resultado de la última ejecución

Ejecución realizada en Windows, Node.js `v26.13.0` y npm `11.20.0`:

| Comando | Resultado observado |
| --- | --- |
| `npm ci` | Correcto, código 0; instaló 343 paquetes, auditó 347 y reportó 0 vulnerabilidades. npm advirtió que los scripts de instalación de `esbuild@0.28.2` y `mongodb-memory-server@11.4.0` no están aprobados por `allowScripts`; build y pruebas se ejecutaron después correctamente. |
| `npm run build` | Correcto para shared, API y web. El build web generó el precache y verificó los recursos del Service Worker. |
| `npm run typecheck` | Correcto. |
| `npm test` | Correcto: API 32/32 y frontend 17/17. |
| `npm run test:e2e` | Correcto: Playwright 7/7. |
| Typecheck de Playwright | Correcto mediante `npx tsc --noEmit --target ES2022 --module NodeNext --moduleResolution NodeNext --strict --noFallthroughCasesInSwitch --noUncheckedIndexedAccess --noImplicitOverride --skipLibCheck --esModuleInterop --types node e2e/campusgo.spec.ts`. |
| `npm audit` | Correcto: 0 vulnerabilidades. |
| Escaneo de secretos | El escaneo corregido cubrió 74 archivos: no encontró coincidencias de secretos configurados ni archivos `.env` reales; se permiten los archivos de ejemplo. |

Los registros de salida, incluidos los intentos fallidos durante la corrección del harness, están en `artifacts/verification/`. Para los resultados finales, consultar `npm-ci-final.log`, `build-final.log`, `typecheck-final.log`, `unit-integration-final.log`, `e2e-final-corrected.log`, `e2e-typecheck.log`, `npm-audit-final.log` y `secret-scan-corrected.log`. Los intentos fallidos se conservan por transparencia y no se cuentan como aprobados.

## Cobertura de los flujos principales

- Vitest del API cubre rutas y validaciones, incluida la protección del endpoint Push de prueba. En esas pruebas, el proveedor `web-push` está simulado; no son una entrega a un navegador o proveedor real.
- Vitest web cubre componentes, formularios, HTTP, IndexedDB, cola offline, recuperación de reportes interrumpidos y errores de sincronización.
- Playwright cubre consulta/búsqueda/filtros/detalle de avisos; creación offline y sincronización idempotente; reintento con el mismo UUID tras perderse la respuesta; consulta offline después de instalar el Service Worker; actualización controlada del worker; solicitud explícita de geolocalización; y estado Push cuando el API no tiene VAPID configurado.
- La prueba de Service Worker verifica los recursos precacheados y las versiones distintas observadas en los builds; la comparación está en `sw-build-version.log`.

## Límites de lo verificado

- No se verificó entrega Push real: el entorno E2E no configura VAPID y confirma el error `503 PUSH_NOT_CONFIGURED`. La prueba del proveedor está simulada en Vitest. Además, `/api/push/test` está deshabilitado en producción porque el API no tiene autenticación, y actualmente no existe otro emisor productivo autorizado.
- La prueba de geolocalización controla la respuesta de la API del navegador; no se usó la ubicación física del equipo.
- Las pruebas de base de datos se ejecutan con MongoDB en memoria, no con MongoDB Atlas.
- Se verificó la instalación y operación del Service Worker en el navegador de prueba; no se desplegó la aplicación ni se validó la instalación de la PWA en sistemas operativos o tiendas.
