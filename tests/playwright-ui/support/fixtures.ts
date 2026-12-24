import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { expect, test as base, withSavedLocation } from '../../../apps/web/e2e/fixtures';
import { AstroProfilesPage } from '../pages/AstroProfilesPage';
import { ContactPage } from '../pages/ContactPage';
import { KundaliReportsPage } from '../pages/KundaliReportsPage';

/** The existing fixtures (simulated sign-in and backend, no CSP violations or uncaught errors) with page objects. */
export const test = base.extend<{
  contactPage: ContactPage;
  astroProfiles: AstroProfilesPage;
  kundaliReports: KundaliReportsPage;
}>({
  contactPage: ({ page }, provide) => provide(new ContactPage(page)),
  astroProfiles: ({ page }, provide) => provide(new AstroProfilesPage(page)),
  kundaliReports: ({ page }, provide) => provide(new KundaliReportsPage(page)),
  violations: async ({ violations }, provide) => {
    await provide(violations);
    // A notice that layout work was put off to the next frame, not an error; slow machines see it now and then.
    const errors = violations.filter(
      (text) => text !== 'Uncaught: ResizeObserver loop completed with undelivered notifications.',
    );
    violations.splice(0, violations.length, ...errors);
  },
});

/**
 * WCAG 2.2 AA rules that can be checked automatically. `known` lists the exact problems already reported to the owner:
 * the check fails on any other problem, and also once a known one is fixed, so the list cannot go stale.
 */
export async function expectAccessible(page: Page, known: string[] = []) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const found = results.violations.flatMap((item) =>
    // Class names carry a build hash: ._badge_girwe_457 is .badge in the source.
    item.nodes.map((node) => `${item.id}: ${node.target.join(' ')}`.replace(/\._(\w+?)_\w+_\d+/g, '.$1')),
  );
  expect([...new Set(found)]).toEqual(known);
}

/** Expects one known violation, already reported to the owner, and nothing else in its place. */
export async function expectKnownViolation(violations: string[], known: RegExp) {
  await expect.poll(() => violations.filter((text) => known.test(text)).length).toBeGreaterThan(0);
  const others = violations.filter((text) => !known.test(text));
  violations.splice(0, violations.length, ...others);
}

/** The page's own first heading. The phone and wide layouts are both in the page, and one of them is hidden. */
export const pageHeading = (page: Page) => page.locator('main h1, main h2').filter({ visible: true }).first();

/** Compares with clientWidth: on phones window.innerWidth grows with content that is too wide, which hides it. */
export async function expectNoSidewaysScroll(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
    )
    .toBeLessThanOrEqual(0);
}

export { expect, withSavedLocation };
