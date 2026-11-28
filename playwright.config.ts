import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
  },
  webServer: [
    {
      command: 'npm run test-server -w @campusgo/api',
      url: 'http://127.0.0.1:4100/api/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        E2E_API_PORT: '4100',
        E2E_WEB_ORIGIN: 'http://127.0.0.1:4173',
      },
    },
    {
      command: 'npm run preview -w @campusgo/web -- --host 127.0.0.1 --port 4173',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
      env: { E2E_API_PROXY: 'true' },
    },
  ],
});
