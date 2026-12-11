import { defineConfig, devices } from '@playwright/test';

// End-to-end suite: `npm run test:e2e` builds the app, then e2e/start-server.mjs serves it on
// this port with an in-memory MongoDB. See docs/07-testing.md.
const PORT = 5055;

export default defineConfig({
  testDir: './e2e',
  // Specs share one server and database; run them one at a time
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node e2e/start-server.mjs',
    url: `http://127.0.0.1:${PORT}/health/ready`,
    env: { E2E_PORT: String(PORT) },
    reuseExistingServer: !process.env['CI'],
    timeout: 120_000,
  },
});
