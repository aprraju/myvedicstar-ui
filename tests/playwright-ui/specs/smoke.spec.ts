import {
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  pageHeading,
  test,
  withSavedLocation,
} from '../support/fixtures';

const PUBLIC_PAGES = ['/', '/about', '/how-it-works', '/privacy', '/terms', '/help', '/contact'];
const SIGNED_IN_PAGES = ['/calendar', '/good-time', '/festivals', '/settings', '/profile', '/astro-profiles'];

test.describe('every main page opens and fits the screen', { tag: '@smoke' }, () => {
  for (const path of [...PUBLIC_PAGES, ...SIGNED_IN_PAGES]) {
    test(path, async ({ page }) => {
      await withSavedLocation(page);
      await page.goto(path);
      await expect(pageHeading(page)).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Page not found' })).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expectNoSidewaysScroll(page);
    });
  }
});

test('the home page signs in and lands on Panchang', { tag: '@smoke' }, async ({ page }) => {
  await withSavedLocation(page);
  await page.goto('/');
  await page
    .getByRole('button', { name: /^Login/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/calendar$/);
});

test('Panchang meets the automatic accessibility rules', async ({ page }, testInfo) => {
  await withSavedLocation(page);
  await page.goto('/calendar');
  await expect(pageHeading(page)).toBeVisible();
  // Known problem UI-1: the label of a period that has passed is too faint. Only the wide layout shows it.
  const wide = ['chromium', 'firefox', 'webkit'].includes(testInfo.project.name);
  if (wide) testInfo.annotations.push({ type: 'known-problem', description: 'UI-1' });
  await expectAccessible(page, wide ? ['color-contrast: .badge[data-state="past"]'] : []);
});
