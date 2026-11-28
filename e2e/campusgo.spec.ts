import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { CreateReportInput } from '@campusgo/shared';

declare global {
  interface Window {
    permissionRequestCount: number;
  }
}

async function waitForControlledPage(page: Page): Promise<void> {
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return registration?.active?.state === 'activated';
  });
  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    const currentUrl = page.url();
    await page.goto('about:blank');
    await page.goto(currentUrl);
  }
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
}

test('consulta, busca, filtra y abre el detalle usando el API real', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '[DEMO] Welcome to CampusGo Advanced' })).toBeVisible();
  await expect(page.getByText('Demostración').first()).toBeVisible();

  await page.getByRole('link', { name: 'Avisos', exact: true }).click();
  await page.getByLabel('Filtrar por categoría').selectOption({ label: 'Emergencia' });
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByRole('heading', { name: '[DEMO] Severe weather drill on Thursday' })).toBeVisible();
  await page.getByLabel('Filtrar por categoría').selectOption({ label: 'Todas las categorías' });
  await page.getByRole('searchbox', { name: 'Buscar avisos' }).fill('library');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByRole('heading', { name: '[DEMO] Library extended hours during exam period' })).toBeVisible();
  await page.getByRole('link', { name: '[DEMO] Library extended hours during exam period' }).click();
  await expect(page.getByText('Aviso de demostración — no es una comunicación oficial.')).toBeVisible();
});

test('guarda un reporte offline, sincroniza una vez y confirma idempotencia del backend', async ({ page, context }) => {
  const reportPosts: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/reports' && request.method() === 'POST') {
      reportPosts.push(request.postDataJSON().id);
    }
  });

  await page.goto('/report');
  await waitForControlledPage(page);
  await context.setOffline(true);
  await page.getByLabel('Título del reporte').fill('Banca dañada');
  await page.getByLabel('Categoría').selectOption({ label: 'Mobiliario' });
  await page.getByLabel('Descripción').fill('La banca junto al edificio necesita reparación.');
  await page.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(page.getByText(/Reporte guardado.*pendiente de sincronización/)).toBeVisible();
  expect(reportPosts).toHaveLength(0);

  const payload = await page.evaluate(() => new Promise<CreateReportInput>((resolve, reject) => {
    const opening = indexedDB.open('campusgo');
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const database = opening.result;
      const request = database.transaction('reports', 'readonly').objectStore('reports').getAll();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const reports = request.result as Array<CreateReportInput & { syncState: string }>;
        const report = reports.find((item) => item.title === 'Banca dañada');
        if (!report) {
          reject(new Error('No se encontró el reporte offline en IndexedDB.'));
          return;
        }
        const { syncState: _syncState, ...input } = report;
        database.close();
        resolve(input);
      };
    };
  }));
  expect(payload.id).toMatch(/^[0-9a-f-]{36}$/i);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Cuéntanos qué necesita atención.' })).toBeVisible();
  await page.getByRole('link', { name: 'Configuración' }).click();
  await expect(page.getByText('Pendiente', { exact: true })).toBeVisible();
  await expect(page.getByText('Banca dañada')).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText('Sincronizado', { exact: true })).toBeVisible({ timeout: 10_000 });
  expect(reportPosts).toEqual([payload.id]);

  const replay = await page.evaluate(async (input) => {
    const response = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const body = await response.json() as {
      success: boolean;
      data: { idempotent: boolean; report: { id: string } };
    };
    return { status: response.status, idempotent: body.data.idempotent, reportId: body.data.report.id };
  }, payload);
  expect(replay).toEqual({ status: 200, idempotent: true, reportId: payload.id });
});

test('retries the same report UUID when the server saved it but the response was lost', async ({ page }) => {
  const sentIds: string[] = [];
  let serverAcceptedFirstAttempt = false;
  let replayResponse: { status: number; idempotent: boolean; reportId: string } | undefined;

  await page.route('**/api/reports', async (route) => {
    const request = route.request();
    if (request.method() !== 'POST') {
      await route.continue();
      return;
    }

    const id = (request.postDataJSON() as CreateReportInput).id;
    sentIds.push(id);
    if (!serverAcceptedFirstAttempt) {
      const accepted = await route.fetch();
      serverAcceptedFirstAttempt = accepted.status() === 201;
      expect(serverAcceptedFirstAttempt).toBe(true);
      await route.abort('failed');
      return;
    }

    const response = await route.fetch();
    const body = await response.json() as {
      success: boolean;
      data: { idempotent: boolean; report: { id: string } };
    };
    replayResponse = {
      status: response.status(),
      idempotent: body.data.idempotent,
      reportId: body.data.report.id,
    };
    await route.fulfill({ response });
  });

  await page.goto('/report');
  await page.getByLabel('Título del reporte').fill('Puerta con daño');
  await page.getByLabel('Categoría').selectOption({ label: 'Instalaciones' });
  await page.getByLabel('Descripción').fill('La puerta de acceso necesita revisión.');
  await page.getByRole('button', { name: 'Enviar reporte' }).click();
  await expect(page.getByText(
    'Reporte guardado en este dispositivo, pero no se sincronizó',
  )).toBeVisible();

  await page.getByRole('link', { name: 'Configuración' }).click();
  await expect(page.getByText('Error', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reintentar errores' }).click();
  await expect(page.getByText('Sincronizado', { exact: true })).toBeVisible({ timeout: 10_000 });

  expect(serverAcceptedFirstAttempt).toBe(true);
  expect(sentIds).toHaveLength(2);
  expect(sentIds[1]).toBe(sentIds[0]);
  expect(replayResponse).toEqual({
    status: 200,
    idempotent: true,
    reportId: sentIds[0],
  });
});

test('instala el Service Worker y vuelve a mostrar los avisos guardados offline', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '[DEMO] Welcome to CampusGo Advanced' })).toBeVisible();
  await waitForControlledPage(page);

  const manifestResponse = await page.request.get('/manifest.webmanifest');
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json();
  expect(manifest).toMatchObject({
    name: 'CampusGo Advanced',
    short_name: 'CampusGo',
    display: 'standalone',
    start_url: '/',
    scope: '/',
  });

  const workerResponse = await page.request.get('/sw.js');
  expect(workerResponse.ok()).toBeTruthy();
  const workerSource = await workerResponse.text();
  expect(workerSource).not.toContain('__CAMPUSGO_');
  const buildId = workerSource.match(/const BUILD_ID = ['"]([0-9a-f-]+)['"];/)?.[1];
  expect(buildId).toBeTruthy();
  const appCacheNames = await page.evaluate(async () =>
    (await caches.keys()).filter((key) => key.startsWith('campusgo:')),
  );
  expect(appCacheNames).toHaveLength(1);
  expect(appCacheNames[0]).toContain(buildId);
  const cachedPaths = await page.evaluate(async (cacheName) => {
    const cache = await caches.open(cacheName);
    return (await cache.keys()).map((request) => new URL(request.url).pathname);
  }, appCacheNames[0] ?? '');
  expect(cachedPaths).toEqual(expect.arrayContaining([
    '/index.html',
    '/offline.html',
    '/manifest.webmanifest',
    '/icons/icon-192.png',
    '/icons/icon-512.png',
  ]));
  expect(cachedPaths.some((path) => /^\/assets\/.+\.(?:js|css)$/.test(path))).toBe(true);

  for (const size of [192, 512]) {
    const response = await page.request.get(`/icons/icon-${size}.png`);
    expect(response.ok()).toBeTruthy();
    expect(response.headers()['content-type']).toContain('image/png');
    const png = await response.body();
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
  }

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/Mostrando avisos guardados en este dispositivo/)).toBeVisible();
  await expect(page.getByRole('heading', { name: '[DEMO] Welcome to CampusGo Advanced' })).toBeVisible();
});

test('espera clientes previos antes de activar una versión nueva del Service Worker', async ({ page, context }) => {
  const distDirectory = resolve('apps/web/dist');
  let serviceWorkerSource = await readFile(resolve(distDirectory, 'sw.js'), 'utf8');
  const server = createServer((request, response) => {
    void (async () => {
      const pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
      if (pathname === '/sw.js') {
        response.writeHead(200, {
          'Cache-Control': 'no-store',
          'Content-Type': 'text/javascript; charset=utf-8',
        });
        response.end(serviceWorkerSource);
        return;
      }

      const relativePath = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
      const filePath = resolve(distDirectory, relativePath);
      const fileRelativePath = relative(distDirectory, filePath);
      if (
        fileRelativePath === '..' ||
        fileRelativePath.startsWith(`..${sep}`) ||
        isAbsolute(fileRelativePath)
      ) {
        response.writeHead(400).end();
        return;
      }

      try {
        const content = await readFile(filePath);
        const contentType: Record<string, string> = {
          '.css': 'text/css; charset=utf-8',
          '.html': 'text/html; charset=utf-8',
          '.js': 'text/javascript; charset=utf-8',
          '.json': 'application/json; charset=utf-8',
          '.png': 'image/png',
          '.webmanifest': 'application/manifest+json',
        };
        response.writeHead(200, {
          'Cache-Control': 'no-store',
          'Content-Type': contentType[extname(filePath)] ?? 'application/octet-stream',
        });
        response.end(content);
      } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
          response.writeHead(404).end();
          return;
        }
        console.error('E2E static server failed to read a built asset:', error);
        response.writeHead(500).end();
      }
    })();
  });

  await new Promise<void>((resolveListening, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListening);
  });

  try {
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
    const origin = `http://127.0.0.1:${address.port}`;
    await page.goto(origin);
    await page.waitForFunction(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return registration?.active?.state === 'activated';
    });
    await page.close();
    const controlledPage = await context.newPage();
    await controlledPage.goto(origin);
    await controlledPage.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    await controlledPage.evaluate(async () => {
      await caches.open('other-app:keep');
    });

    const updatedSource = serviceWorkerSource.replace(
      /const BUILD_ID = ['"][^'"]+['"];/,
      "const BUILD_ID = 'e2e-update-build';",
    );
    expect(updatedSource).not.toBe(serviceWorkerSource);
    serviceWorkerSource = updatedSource;

    await controlledPage.evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) throw new Error('Service Worker registration is missing.');
      await registration.update();
    });
    await controlledPage.waitForFunction(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return registration?.waiting?.state === 'installed';
    });

    const cachesWhileWaiting = await controlledPage.evaluate(() => caches.keys());
    expect(cachesWhileWaiting.filter((name) => name.startsWith('campusgo:'))).toHaveLength(2);
    expect(cachesWhileWaiting).toContain('other-app:keep');

    await controlledPage.close();
    const updatedPage = await context.newPage();
    await updatedPage.goto(origin);
    await updatedPage.waitForFunction(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      const appCaches = (await caches.keys()).filter((name) => name.startsWith('campusgo:'));
      return registration?.active?.state === 'activated' &&
        !registration.waiting &&
        appCaches.length === 1 &&
        appCaches[0]?.includes('e2e-update-build');
    });

    const cachesAfterActivation = await updatedPage.evaluate(() => caches.keys());
    const appCachesAfterActivation = cachesAfterActivation.filter((name) => name.startsWith('campusgo:'));
    expect(appCachesAfterActivation).toHaveLength(1);
    expect(appCachesAfterActivation[0]).toContain('e2e-update-build');
    expect(cachesAfterActivation).toContain('other-app:keep');
  } finally {
    await new Promise<void>((resolveClosed, reject) => {
      server.close((error) => (error ? reject(error) : resolveClosed()));
    });
  }
});

test('adjunta geolocalización solo tras la acción explícita del usuario', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 28.63, longitude: -106.07, accuracy: 18 });
  await page.goto('/report');
  await page.getByRole('button', { name: 'Adjuntar mi ubicación' }).click();
  await expect(page.getByText(/Ubicación adjunta: 28\.63000, -106\.07000/)).toBeVisible();
});

test('no pide permiso Push al cargar y reporta que el servidor no tiene VAPID', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await page.addInitScript(() => {
    window.permissionRequestCount = 0;
    const originalRequestPermission = window.Notification.requestPermission.bind(window.Notification);
    window.Notification.requestPermission = () => {
      window.permissionRequestCount += 1;
      return originalRequestPermission();
    };
  });
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Notificaciones push' })).toBeVisible();
  await expect(page.getByText(/Sin suscripción/)).toBeVisible();
  expect(await page.evaluate(() => window.permissionRequestCount)).toBe(0);
  await page.getByRole('button', { name: 'Activar notificaciones' }).click();
  await expect(page.getByRole('alert')).toContainText('Web Push is disabled on this server');
  expect(await page.evaluate(() => window.permissionRequestCount)).toBe(1);
});
