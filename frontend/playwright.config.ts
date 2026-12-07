import { defineConfig, devices } from '@playwright/test';

/**
 * Two servers: the demo build (local demo RGS + dev panel) and the production
 * build (talks to an RGS only; the tests mock the RGS with page.route).
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { trace: 'off', viewport: { width: 1366, height: 820 } },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, grep: /@mobile/ },
  ],
  webServer: [
    {
      command: 'npx vite preview --outDir dist-demo --port 4173 --strictPort --bypass-lock',
      url: 'http://localhost:4173',
      reuseExistingServer: false,
    },
    {
      command: 'npx vite preview --outDir dist --port 4174 --strictPort --bypass-lock',
      url: 'http://localhost:4174',
      reuseExistingServer: false,
    },
  ],
});
