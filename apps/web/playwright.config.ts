import { defineConfig } from '@playwright/test';

// Needs a migrated and seeded database (DATABASE_URL) and a finished `pnpm build`.
export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 10_000 },
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: 'https://localhost:3000',
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.E2E_CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: 'node e2e/serve.mjs',
    url: 'https://localhost:3000/api/v1/health',
    ignoreHTTPSErrors: true,
    timeout: 60_000,
    reuseExistingServer: false,
  },
});
