import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

/**
 * ui#170 — browser-level acceptance for the Kundali route.
 *
 * Nine specs and 135 tests were green without a single one of them opening /kundali, so nothing about the feature had
 * evidence that it renders in a real browser against the production build. These tests assert on the real route: the
 * lazy chunk, the router guard, the page and its sections are the shipped ones. The backend is mocked by route
 * interception, exactly as every other spec in this folder does it.
 */

/** One owned profile, the shape vedicProfiles.list returns (a bare array of summaries). */
const PROFILE = {
  id: '6f1e2a4c-8b7d-4f3e-9a21-5c0d8e7b4a13',
  name: 'Raju Bhupathi',
  relationship: 'Self',
  customRelationship: null,
  revision: 0,
};

/** The read shape behind GetVedicProfile: the summary fields plus the chart inputs. */
const PROFILE_DETAIL = {
  ...PROFILE,
  birthDate: '1990-04-12',
  birthTimeKnown: true,
  birthTime: '06:45:00',
  birthTimeFrom: null,
  birthTimeTo: null,
  birthPlace: 'Hyderabad, India',
  latitude: 17.385,
  longitude: 78.4867,
  timezoneId: 'Asia/Kolkata',
  gender: 'Male',
  occupation: null,
};

/**
 * Serves the profile list, the single-profile read and every Kundali section endpoint from fixtures.
 *
 * Sections answer 200 with an empty body rather than 500 on purpose: an empty 200 is a *successful* read with nothing
 * computed, so each section renders its own heading and gap copy. A 500 would exercise the error branch instead, which
 * is not what the reachability test is about.
 */
async function withKundaliBackend(page: Page) {
  const emptySection = { json: { sections: {}, reason: 'birth-time-unknown' } };
  await page.route('**/api/v1/vedic-profiles**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (/\/vedic-profiles\/[0-9a-f-]+$/.test(path)) return route.fulfill({ json: PROFILE_DETAIL });
    return route.fulfill({ json: [PROFILE] });
  });
  await page.route('**/api/v1/kundali/**', (route) => route.fulfill(emptySection));
}

test('desktop: the header link opens Kundali and the page renders with a selected profile', async ({
  page,
}) => {
  await withKundaliBackend(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/calendar');

  await page.getByRole('link', { name: 'Kundali', exact: true }).first().click();
  await expect(page).toHaveURL(/\/kundali/);

  await expect(page.getByRole('heading', { level: 1, name: `Kundali for ${PROFILE.name}` })).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Kundali for/ })).toHaveCount(1);
  // No profile in the link: the page opens on the primary (Self) profile, chosen in the header in place of the location.
  await expect(page).toHaveURL(new RegExp('profile=' + PROFILE.id));
  await expect(page.getByRole('banner').getByRole('combobox', { name: 'Astro Profile' })).toHaveValue(
    PROFILE.id,
  );
  // Add Astro Profile: an icon button beside the header chooser (tablet and desktop), as on phones.
  const add = page.getByRole('banner').getByRole('link', { name: 'Add Astro Profile' });
  await expect(add).toBeVisible();
  await expect(add).toHaveAttribute('href', '/astro-profiles');
  await expect(add).toHaveAttribute('title', 'Add Astro Profile');
  // The route is not a shell: the page offers the user's profiles and, once one is chosen, renders its sections.
  await page
    .getByRole('combobox', { name: 'Astro Profile', exact: true })
    .selectOption({ label: PROFILE.name });
  await expect(page).toHaveURL(new RegExp('profile=' + PROFILE.id));
  // Each Kundali page is reached through the sub-navigation and carried in the URL.
  await page
    .getByRole('navigation', { name: 'Kundali pages' })
    .getByRole('link', { name: 'Yogas, doshas & remedies' })
    .click();
  await expect(page).toHaveURL(/view=yogas/);
  await expect(page.getByRole('region', { name: 'Yogas and doshas' })).toBeVisible();
});

test('desktop: a direct visit to /kundali deep-links straight to a chosen profile', async ({ page }) => {
  await withKundaliBackend(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/kundali?profile=' + PROFILE.id + '&view=transits');

  await expect(page.getByRole('heading', { level: 1, name: `Kundali for ${PROFILE.name}` })).toBeVisible();
  // Selection is carried in the URL, so a shared link reopens the same chart rather than an empty picker.
  await expect(page.getByRole('combobox', { name: 'Astro Profile', exact: true })).toHaveValue(PROFILE.id);
  await expect(page.getByRole('region', { name: 'Transits, Sade Sati and alerts' })).toBeVisible();
});

test('mobile: More -> Kundali is reachable and renders the page', async ({ page }) => {
  await withKundaliBackend(page);
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto('/calendar');

  const navigation = page.getByRole('navigation', { name: 'App navigation' });
  await navigation.getByRole('button', { name: 'More' }).click();

  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await sheet.getByRole('link', { name: 'Kundali' }).click();

  await expect(page).toHaveURL(/\/kundali/);
  await expect(page.getByRole('heading', { level: 1, name: 'Kundali' })).toBeAttached();
  // On a phone the site bar (the Panchang menu and More) stays, and the Kundali's own tabs are a strip in the page.
  const tabs = page.getByRole('tablist', { name: 'Kundali sections' });
  await expect(tabs).toBeVisible();
  await expect(tabs.getByRole('tab')).toHaveCount(5);
  await expect(navigation).toBeVisible();
  await expect(navigation.getByRole('button', { name: 'More' })).toBeVisible();

  // A tab is a page in the URL; More lists the rest.
  await tabs.getByRole('tab', { name: 'More' }).click();
  await expect(page).toHaveURL(/view=more/);
  await page
    .getByRole('navigation', { name: 'More Kundali pages' })
    .getByRole('link', { name: 'KP' })
    .click();
  await expect(page).toHaveURL(/view=kp/);
  await expect(tabs.getByRole('tab', { name: 'More' })).toHaveAttribute('aria-selected', 'true');

  // Elsewhere the site bar is the same, still without Kundali in it (owner decision #79).
  await page.goto('/calendar');
  await expect(navigation.getByRole('link')).toHaveCount(4);
});
