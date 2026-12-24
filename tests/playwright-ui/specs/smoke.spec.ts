import {
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  pageHeading,
  test,
  withSavedLocation,
} from '../support/fixtures';
import { SAVED_PROFILE, withProfilesBackend } from '../support/profiles-backend';

const PUBLIC_PAGES = ['/', '/about', '/how-it-works', '/privacy', '/terms', '/help', '/contact'];
const SIGNED_IN_PAGES = ['/calendar', '/good-time', '/festivals', '/settings', '/profile', '/astro-profiles'];

/** Something only the loaded page shows, for pages whose heading appears before their data. */
const LOADED: Record<string, string> = {
  '/calendar': 'Sunrise',
  '/astro-profiles': SAVED_PROFILE.name,
};

test.describe('every main page opens and fits the screen', { tag: '@smoke' }, () => {
  for (const path of [...PUBLIC_PAGES, ...SIGNED_IN_PAGES]) {
    test(path, async ({ page }) => {
      await withSavedLocation(page);
      await withProfilesBackend(page, [SAVED_PROFILE]);
      await page.goto(path);
      await expect(pageHeading(page)).toBeVisible();
      const loaded = LOADED[path];
      if (loaded) await expect(page.getByText(loaded).filter({ visible: true }).first()).toBeVisible();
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

test('the "fits the screen" check notices content that is too wide', async ({ page }) => {
  await page.goto('/about');
  await expect(pageHeading(page)).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.evaluate(() => {
    const wide = document.createElement('div');
    wide.style.width = '3000px';
    wide.textContent = 'too wide';
    document.querySelector('main')?.append(wide);
  });
  await expect(expectNoSidewaysScroll(page)).rejects.toThrow();
});

test('Panchang meets the automatic accessibility rules', async ({ page }, testInfo) => {
  await withSavedLocation(page);
  await page.goto('/calendar');
  await expect(page.getByText('Sunrise').filter({ visible: true }).first()).toBeVisible();
  // Known problem UI-1: the label of a period that has passed is too faint. Only the wide layout shows it.
  const wide = ['chromium', 'firefox', 'webkit'].includes(testInfo.project.name);
  if (wide) testInfo.annotations.push({ type: 'known-problem', description: 'UI-1' });
  await expectAccessible(page, wide ? ['color-contrast: .badge[data-state="past"]'] : []);
});
