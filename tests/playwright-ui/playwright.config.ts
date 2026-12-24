import { fileURLToPath } from 'node:url';

import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const webApp = fileURLToPath(new URL('../../apps/web', import.meta.url));
const existingSuite = fileURLToPath(new URL('../../apps/web/e2e', import.meta.url));

/** Browser processes at once. Kept low because the usual machine also runs other services; override with QA_WORKERS. */
const workers = Number(process.env.QA_WORKERS ?? 4);

/**
 * One command and one report for the whole user interface: the journeys in `specs`, on three browser engines, and the
 * suite that already lives in apps/web/e2e, run where it is. Same production build, headers and simulated backend as
 * that suite; no live API is called.
 */
export default defineConfig({
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  outputDir: 'test-results/artifacts',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      testDir: './specs',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'firefox',
      testDir: './specs',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'webkit',
      testDir: './specs',
      use: { ...devices['Desktop Safari'], viewport: { width: 1280, height: 800 } },
    },
    { name: 'phone-android', testDir: './specs', use: { ...devices['Pixel 7'] } },
    { name: 'phone-ios', testDir: './specs', use: { ...devices['iPhone 15'] } },
    { name: 'phone-landscape', testDir: './specs', use: { ...devices['Pixel 7 landscape'] } },
    { name: 'tablet', testDir: './specs', use: { ...devices['iPad (gen 7)'] } },
    // The suite in apps/web/e2e. Two of its files skip themselves by project name, so these names must stay the same as
    // in apps/web/playwright.config.ts.
    {
      name: 'desktop-chromium',
      testDir: existingSuite,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    { name: 'mobile-chromium', testDir: existingSuite, use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    cwd: webApp,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
