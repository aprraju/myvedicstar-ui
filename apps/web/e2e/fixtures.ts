import { expect, type Page, test as base } from '@playwright/test';

import { apiResponse, SAVED_LOCATION } from './api-responses';

export { panchangMonthFixture } from './api-responses';

/** Must match public/config.json (the local runtime config shipped in the preview build). */
const API_ORIGIN = 'http://localhost:5275';

/** 10:00 in Austin on the fixture date: inside Durmuhurtham, before the first good window. */
export const FIXED_NOW = new Date('2026-09-29T10:00:00-05:00');

/**
 * Extends Playwright's `page` so every test:
 * - runs with runtime config that enables mock sign-in (config.json is intercepted; the build is unchanged),
 * - mocks the backend with captured fixtures (no live APIs) and records API requests,
 * - fails if the browser reports any Content-Security-Policy violation or uncaught error.
 */
export const test = base.extend<{ violations: string[]; apiRequests: URL[] }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures must destructure their dependencies.
  apiRequests: async ({}, use) => {
    await use([]);
  },
  violations: [
    async ({ page, apiRequests }, use) => {
      const violations: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error' && /Content Security Policy|Refused to/i.test(message.text())) {
          violations.push(message.text());
        }
      });
      page.on('pageerror', (error) => violations.push(`Uncaught: ${error.message}`));
      // A blocked `eval` / `new Function` that the page catches never reaches the console (Chrome lists it only under
      // DevTools → Issues), so listen for the CSP violation event itself.
      await page.exposeFunction('__reportCspViolation', (violation: string) => violations.push(violation));
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (event) => {
          const report = (window as unknown as { __reportCspViolation: (violation: string) => void })
            .__reportCspViolation;
          void report(
            `CSP ${event.effectiveDirective} blocked ${event.blockedURI} at ${event.sourceFile}:${event.lineNumber}`,
          );
        });
      });

      await page.route('**/config.json', async (route) => {
        const response = await route.fetch();
        const config = (await response.json()) as Record<string, unknown>;
        await route.fulfill({
          response,
          json: {
            ...config,
            environment: 'test',
            auth: { mode: 'mock' },
            locationSearch: { enabled: false },
          },
        });
      });
      await page.route(`${API_ORIGIN}/api/v1/**`, (route) => {
        const url = new URL(route.request().url());
        apiRequests.push(url);
        if (!route.request().headers().authorization?.startsWith('Bearer '))
          return route.fulfill({ status: 401, json: { title: 'Unauthorized' } });
        return route.fulfill(apiResponse(url));
      });
      await page.clock.install({ time: FIXED_NOW });

      await use(violations);
      expect(violations, 'CSP violations or uncaught errors').toEqual([]);
    },
    { auto: true },
  ],
});

/** Starts as a returning visitor who already chose Austin (no geolocation prompt). */
export async function withSavedLocation(page: Page) {
  await page.addInitScript(
    (location) => window.localStorage.setItem('mvs.location.selected', JSON.stringify(location)),
    SAVED_LOCATION,
  );
}

export { expect };
