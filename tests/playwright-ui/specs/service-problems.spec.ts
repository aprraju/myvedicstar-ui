import { apiResponse } from '../../../apps/web/e2e/api-responses';
import { expect, expectNoSidewaysScroll, pageHeading, test, withSavedLocation } from '../support/fixtures';

/** The data each page cannot do without. */
const PAGES = [
  { path: '/calendar', data: '**/api/v1/panchang/**' },
  { path: '/festivals', data: '**/api/v1/festivals/**' },
  { path: '/good-time', data: '**/api/v1/muhurta/good-times**' },
  { path: '/astro-profiles', data: '**/api/v1/vedic-profiles**' },
];

test.describe('when a service fails', () => {
  for (const { path, data } of PAGES) {
    test(`${path} says so in plain words and shows no technical detail`, async ({ page }) => {
      await withSavedLocation(page);
      await page.route(data, (route) =>
        route.fulfill({
          status: 500,
          json: { title: 'Internal Server Error', detail: 'NpgsqlException at Host=db', status: 500 },
        }),
      );
      await page.goto(path);
      await expect(pageHeading(page)).toBeVisible();
      // Phones ask for good times with a button; wide windows show them at once.
      const find = page.getByRole('button', { name: 'Find good times' });
      if (await find.isVisible()) await find.click();
      const problem = page.getByRole('main').getByRole('alert').filter({ visible: true }).first();
      await expect(async () => {
        await page.clock.runFor(5_000); // failed reads are retried after a delay on the page's simulated clock
        await expect(problem).toBeVisible({ timeout: 500 });
      }).toPass({ timeout: 20_000 });
      await expect(problem).toContainText("We couldn't load this right now. Please try again in a moment.");
      await expect(page.locator('body')).not.toContainText(/Npgsql|Internal Server Error/);
      await expectNoSidewaysScroll(page);
    });
  }
});

test('festivals: an empty answer is not shown as an error', async ({ page }) => {
  await withSavedLocation(page);
  await page.route('**/api/v1/festivals/**', async (route) => {
    const { json } = apiResponse(new URL(route.request().url()));
    await route.fulfill({ json: { ...(json as object), festivals: [] } });
  });
  await page.goto('/festivals');
  await expect(page.getByRole('heading', { level: 1, name: 'Festivals & Observances' })).toBeVisible();
  const empty = page.getByText('No festivals or observances in this period.').filter({ visible: true });
  await expect(empty.first()).toBeVisible();
  await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
});

/** Signed-in results are kept out of the browser's storage on purpose, so a refresh needs the service again. */
test('after a refresh while the service is down, the place is kept and Try again recovers', async ({
  page,
}) => {
  await withSavedLocation(page);
  await page.goto('/calendar');
  const sunrise = page.getByRole('main').getByText('Sunrise').filter({ visible: true }).first();
  await expect(sunrise).toBeVisible();

  let down = true;
  await page.route('**/api/v1/panchang/**', (route) =>
    down ? route.abort('connectionrefused') : route.fallback(),
  );
  await page.reload();
  const retry = page.getByRole('main').getByRole('button', { name: 'Try again' }).first();
  await expect(async () => {
    await page.clock.runFor(5_000);
    await expect(retry).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByRole('banner').getByText('Austin, Texas')).toBeVisible();

  down = false;
  await retry.click();
  await expect(sunrise).toBeVisible();
});

test('losing the connection is announced and leaves the page readable', async ({ page, context }) => {
  await withSavedLocation(page);
  await page.goto('/calendar');
  const sunrise = page.getByRole('main').getByText('Sunrise').filter({ visible: true }).first();
  await expect(sunrise).toBeVisible();
  const banner = page.getByRole('status').filter({ hasText: "You're offline" });
  await expect(banner).toHaveCount(0);
  await context.setOffline(true);
  await expect(banner).toBeVisible();
  await expect(sunrise).toBeVisible();
  await context.setOffline(false);
  await expect(banner).toHaveCount(0);
});
