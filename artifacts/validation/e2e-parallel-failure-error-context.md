# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: campusgo.spec.ts >> guarda un reporte offline, sincroniza una vez y confirma idempotencia del backend
- Location: e2e\campusgo.spec.ts:43:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.waitForFunction: Test timeout of 30000ms exceeded.
```

# Page snapshot

```yaml
- generic [ref=f1e2]:
  - link "Saltar al contenido" [ref=f1e3] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=f1e4]:
    - generic [ref=f1e5]:
      - link "CampusGo, inicio" [ref=f1e6] [cursor=pointer]:
        - /url: /
        - generic [aria-hidden] [ref=f1e7]: C
        - generic [ref=f1e8]:
          - text: CampusGo
          - generic [ref=f1e9]: ADVANCED
      - navigation "Navegación principal" [ref=f1e10]:
        - link "Inicio" [ref=f1e11] [cursor=pointer]:
          - /url: /
        - link "Avisos" [ref=f1e12] [cursor=pointer]:
          - /url: /announcements
        - link "Reportar" [ref=f1e13] [cursor=pointer]:
          - /url: /report
        - link "Configuración" [ref=f1e14] [cursor=pointer]:
          - /url: /settings
      - status [ref=f1e15]: En línea
  - main [ref=f1e17]:
    - generic [ref=f1e18]:
      - generic [ref=f1e19]:
        - generic [ref=f1e20]: Reportes del campus
        - heading "Cuéntanos qué necesita atención." [level=1] [ref=f1e21]
        - paragraph [ref=f1e22]: Tu reporte se guarda primero en este dispositivo. Si no hay conexión, se enviará cuando vuelva Internet.
      - generic [ref=f1e23]:
        - generic [ref=f1e24]:
          - text: Título del reporte
          - textbox "Título del reporte" [ref=f1e25]:
            - /placeholder: Ej. Lámpara sin funcionar
        - generic [ref=f1e26]:
          - text: Categoría
          - combobox "Categoría" [ref=f1e27]:
            - option "Selecciona una categoría" [disabled] [selected]
            - option "Iluminación"
            - option "Mobiliario"
            - option "Instalaciones"
            - option "Limpieza"
            - option "Seguridad"
            - option "Otros"
        - generic [ref=f1e28]:
          - text: Descripción
          - textbox "Descripción" [ref=f1e29]:
            - /placeholder: Describe dónde ocurre y qué observaste.
        - group "Ubicación (opcional)" [ref=f1e30]:
          - paragraph [ref=f1e32]: La ubicación solo se solicita cuando tú lo indicas. No hacemos seguimiento.
          - button "Adjuntar mi ubicación" [ref=f1e33] [cursor=pointer]
        - button "Enviar reporte" [ref=f1e34] [cursor=pointer]
  - contentinfo [ref=f1e35]:
    - generic [ref=f1e36]:
      - generic [ref=f1e37]: CampusGo Advanced
      - generic [ref=f1e38]: Los avisos de demostración se identifican claramente.
```

# Test source

```ts
  1   | import { createServer } from 'node:http';
  2   | import { readFile } from 'node:fs/promises';
  3   | import { extname, isAbsolute, relative, resolve, sep } from 'node:path';
  4   | import { expect, test, type Page } from '@playwright/test';
  5   | import type { CreateReportInput } from '@campusgo/shared';
  6   | 
  7   | declare global {
  8   |   interface Window {
  9   |     permissionRequestCount: number;
  10  |   }
  11  | }
  12  | 
  13  | async function waitForControlledPage(page: Page): Promise<void> {
  14  |   await page.waitForFunction(async () => {
  15  |     const registration = await navigator.serviceWorker.getRegistration();
  16  |     return registration?.active?.state === 'activated';
  17  |   });
  18  |   if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
  19  |     const currentUrl = page.url();
  20  |     await page.goto('about:blank');
  21  |     await page.goto(currentUrl);
  22  |   }
> 23  |   await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
      |              ^ Error: page.waitForFunction: Test timeout of 30000ms exceeded.
  24  | }
  25  | 
  26  | test('consulta, busca, filtra y abre el detalle usando el API real', async ({ page }) => {
  27  |   await page.goto('/');
  28  |   await expect(page.getByRole('heading', { name: '[DEMO] Welcome to CampusGo Advanced' })).toBeVisible();
  29  |   await expect(page.getByText('Demostración').first()).toBeVisible();
  30  | 
  31  |   await page.getByRole('link', { name: 'Avisos', exact: true }).click();
  32  |   await page.getByLabel('Filtrar por categoría').selectOption({ label: 'Emergencia' });
  33  |   await page.getByRole('button', { name: 'Buscar' }).click();
  34  |   await expect(page.getByRole('heading', { name: '[DEMO] Severe weather drill on Thursday' })).toBeVisible();
  35  |   await page.getByLabel('Filtrar por categoría').selectOption({ label: 'Todas las categorías' });
  36  |   await page.getByRole('searchbox', { name: 'Buscar avisos' }).fill('library');
  37  |   await page.getByRole('button', { name: 'Buscar' }).click();
  38  |   await expect(page.getByRole('heading', { name: '[DEMO] Library extended hours during exam period' })).toBeVisible();
  39  |   await page.getByRole('link', { name: '[DEMO] Library extended hours during exam period' }).click();
  40  |   await expect(page.getByText('Aviso de demostración — no es una comunicación oficial.')).toBeVisible();
  41  | });
  42  | 
  43  | test('guarda un reporte offline, sincroniza una vez y confirma idempotencia del backend', async ({ page, context }) => {
  44  |   const reportPosts: string[] = [];
  45  |   page.on('request', (request) => {
  46  |     if (new URL(request.url()).pathname === '/api/reports' && request.method() === 'POST') {
  47  |       reportPosts.push(request.postDataJSON().id);
  48  |     }
  49  |   });
  50  | 
  51  |   await page.goto('/report');
  52  |   await waitForControlledPage(page);
  53  |   await context.setOffline(true);
  54  |   await page.getByLabel('Título del reporte').fill('Banca dañada');
  55  |   await page.getByLabel('Categoría').selectOption({ label: 'Mobiliario' });
  56  |   await page.getByLabel('Descripción').fill('La banca junto al edificio necesita reparación.');
  57  |   await page.getByRole('button', { name: 'Enviar reporte' }).click();
  58  |   await expect(page.getByText(/Reporte guardado.*pendiente de sincronización/)).toBeVisible();
  59  |   expect(reportPosts).toHaveLength(0);
  60  | 
  61  |   const payload = await page.evaluate(() => new Promise<CreateReportInput>((resolve, reject) => {
  62  |     const opening = indexedDB.open('campusgo');
  63  |     opening.onerror = () => reject(opening.error);
  64  |     opening.onsuccess = () => {
  65  |       const database = opening.result;
  66  |       const request = database.transaction('reports', 'readonly').objectStore('reports').getAll();
  67  |       request.onerror = () => reject(request.error);
  68  |       request.onsuccess = () => {
  69  |         const reports = request.result as Array<CreateReportInput & { syncState: string }>;
  70  |         const report = reports.find((item) => item.title === 'Banca dañada');
  71  |         if (!report) {
  72  |           reject(new Error('No se encontró el reporte offline en IndexedDB.'));
  73  |           return;
  74  |         }
  75  |         const { syncState: _syncState, ...input } = report;
  76  |         database.close();
  77  |         resolve(input);
  78  |       };
  79  |     };
  80  |   }));
  81  |   expect(payload.id).toMatch(/^[0-9a-f-]{36}$/i);
  82  | 
  83  |   await page.reload();
  84  |   await expect(page.getByRole('heading', { name: 'Cuéntanos qué necesita atención.' })).toBeVisible();
  85  |   await page.getByRole('link', { name: 'Configuración' }).click();
  86  |   await expect(page.getByText('Pendiente', { exact: true })).toBeVisible();
  87  |   await expect(page.getByText('Banca dañada')).toBeVisible();
  88  | 
  89  |   await context.setOffline(false);
  90  |   await expect(page.getByText('Sincronizado', { exact: true })).toBeVisible({ timeout: 10_000 });
  91  |   expect(reportPosts).toEqual([payload.id]);
  92  | 
  93  |   const replay = await page.evaluate(async (input) => {
  94  |     const response = await fetch('/api/reports', {
  95  |       method: 'POST',
  96  |       headers: { 'Content-Type': 'application/json' },
  97  |       body: JSON.stringify(input),
  98  |     });
  99  |     const body = await response.json() as {
  100 |       success: boolean;
  101 |       data: { idempotent: boolean; report: { id: string } };
  102 |     };
  103 |     return { status: response.status, idempotent: body.data.idempotent, reportId: body.data.report.id };
  104 |   }, payload);
  105 |   expect(replay).toEqual({ status: 200, idempotent: true, reportId: payload.id });
  106 | });
  107 | 
  108 | test('retries the same report UUID when the server saved it but the response was lost', async ({ page }) => {
  109 |   const sentIds: string[] = [];
  110 |   let serverAcceptedFirstAttempt = false;
  111 |   let replayResponse: { status: number; idempotent: boolean; reportId: string } | undefined;
  112 | 
  113 |   await page.route('**/api/reports', async (route) => {
  114 |     const request = route.request();
  115 |     if (request.method() !== 'POST') {
  116 |       await route.continue();
  117 |       return;
  118 |     }
  119 | 
  120 |     const id = (request.postDataJSON() as CreateReportInput).id;
  121 |     sentIds.push(id);
  122 |     if (!serverAcceptedFirstAttempt) {
  123 |       const accepted = await route.fetch();
```