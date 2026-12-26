import AxeBuilder from '@axe-core/playwright';
import { PROFILE } from '@myvedicstar/testing/kundali/backend';
import type { Page } from '@playwright/test';

import { expect, test, withSavedLocation } from './fixtures';
import { withKundaliBackend } from './kundali-backend';

/**
 * The Kundali on phones, tablets and wide windows: one table format on every card, nothing overlapping, the title on the
 * banner on phones and wide windows, and on tablets no banner and one scrolling page. Synthetic data only.
 */

const SHOT_DIR = process.env.KUNDALI_SHOT_DIR;
async function shot(page: Page, name: string, fullPage = true) {
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage });
}

const VIEWS = [
  'overview',
  'basic',
  'dashas',
  'divisional',
  'charts',
  'planets',
  'strength',
  'ashtakavarga',
  'transits',
  'kp',
  'jaimini',
  'yogas',
  'readings',
  'reports',
];
/** The phone pages whose tables keep their frame. */
const FRAMED_ON_PHONE = ['planets', 'divisional'];

const SIZES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'desktop', width: 1280, height: 900 },
] as const;

async function open(page: Page, view: string) {
  await page.goto(`/kundali?profile=${PROFILE.id}&view=${view}`);
  await expect(page.getByRole('heading', { level: 1, name: `Kundali for ${PROFILE.name}` })).toBeVisible();
  await page.waitForLoadState('networkidle');
}

/** Boxed tables, and tables or cards that touch or cover the block after them. */
function layoutFaults(page: Page) {
  return page.evaluate(() => {
    const visible = (node: Element) => node.getClientRects().length > 0;
    const name = (node: Element) =>
      `${node.tagName}.${node.className} "${(node.textContent ?? '').trim().slice(0, 30)}"`;
    const boxed: string[] = [];
    const touching: string[] = [];
    for (const table of Array.from(document.querySelectorAll('main table')).filter(visible)) {
      const box = table.parentElement as Element;
      const isWrapper = Array.from(box.children).every((child) => child === table);
      for (const node of isWrapper ? [box, table] : [table]) {
        const style = getComputedStyle(node);
        if (parseFloat(style.borderInlineStartWidth) > 0) boxed.push(name(node));
      }
      if (getComputedStyle(table).backgroundColor !== 'rgba(0, 0, 0, 0)') boxed.push(`filled ${name(table)}`);
    }
    // Neighbouring blocks: a bordered card never touches the block before or after it.
    for (const card of Array.from(document.querySelectorAll('main section, main li > div')).filter(visible)) {
      if (parseFloat(getComputedStyle(card).borderInlineStartWidth) === 0) continue;
      const rect = card.getBoundingClientRect();
      for (const other of [card.previousElementSibling, card.nextElementSibling]) {
        if (!other || !visible(other) || getComputedStyle(other).position === 'absolute') continue;
        const next = other.getBoundingClientRect();
        if (next.height === 0) continue;
        const sideBySide = next.left >= rect.right - 1 || next.right <= rect.left + 1;
        const gap = Math.max(next.top - rect.bottom, rect.top - next.bottom);
        if (!sideBySide && gap < 4) touching.push(`${name(other)} / ${name(card)} (${gap})`);
      }
    }
    // Every table, chart, list of facts and paragraph of a page is on a card: something with a border and a surface.
    const uncarded = Array.from(
      document.querySelectorAll('[data-view] :is(table, dl, p, h2, h3, svg[data-testid])'),
    )
      .filter((node) => visible(node) && !node.closest('.visually-hidden, nav, [role="tablist"]'))
      .filter((node) => {
        for (let up = node.parentElement; up && up.tagName !== 'MAIN'; up = up.parentElement) {
          const style = getComputedStyle(up);
          if (parseFloat(style.borderTopWidth) > 0 && parseFloat(style.borderInlineStartWidth) > 0)
            return false;
        }
        return true;
      })
      .map(name);
    return { boxed, touching, uncarded, sideways: document.documentElement.scrollWidth - window.innerWidth };
  });
}

for (const size of SIZES) {
  test.describe(`Kundali on a ${size.name}`, () => {
    test.use({ viewport: { width: size.width, height: size.height } });

    for (const view of VIEWS) {
      test(`${view}: one table format, no overlaps, no sideways scroll`, async ({ page }) => {
        await withSavedLocation(page);
        await withKundaliBackend(page);
        await open(page, view);
        const folded = page.locator('main h2 button[aria-expanded="false"]');
        while ((await folded.count()) > 0) await folded.first().click();
        await shot(page, `${size.name}-${view}`);
        const faults = await layoutFaults(page);
        if (!(size.name === 'phone' && FRAMED_ON_PHONE.includes(view))) expect(faults.boxed).toEqual([]);
        expect(faults.touching).toEqual([]);
        expect(faults.uncarded).toEqual([]);
        expect(faults.sideways).toBeLessThanOrEqual(0);
      });
    }
  });
}

test.describe('tablet', () => {
  test.use({ viewport: { width: 820, height: 1180 } });

  test('no banner; at a glance and the tabs scroll away with the page, as on Panchang', async ({ page }) => {
    await withKundaliBackend(page);
    await open(page, 'transits');
    const title = page.getByRole('heading', { level: 1 });
    const glance = page.getByRole('region', { name: 'Kundali at a glance' });
    const tabs = page.getByRole('tablist', { name: 'Kundali sections' });
    const box = async (target: typeof glance) => (await target.boundingBox())!;
    expect(
      await title.evaluate((node) => getComputedStyle(node.closest('header') as Element).backgroundImage),
    ).toBe('none');
    const heading = await box(title);
    expect((await box(glance)).y).toBeGreaterThanOrEqual(heading.y + heading.height);
    expect((await box(tabs)).y).toBeGreaterThan((await box(glance)).y);
    expect(await tabs.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    await shot(page, 'tablet-top', false);

    await page.mouse.move(400, 900);
    await page.mouse.wheel(0, 1200);
    await expect(glance).not.toBeInViewport();
    await expect(tabs).not.toBeInViewport();
    // The page itself scrolls to its end; no inner area holds the content back.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(page.getByRole('contentinfo')).toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 0));

    // Every page without a tab is under More, Charts included.
    await tabs.getByRole('tab', { name: 'More' }).click();
    await page
      .getByRole('navigation', { name: 'More Kundali pages' })
      .getByRole('link', { name: 'Charts' })
      .click();
    await expect(page).toHaveURL(/view=charts/);
    await expect(tabs.getByRole('tab', { name: 'More' })).toHaveAttribute('aria-selected', 'true');
  });

  test('the Astro Profile chooser shows a long name in full', async ({ page }) => {
    await withKundaliBackend(page);
    const long = { ...PROFILE, name: 'Venkata Lakshmi Narasimha Test' };
    await page.route('**/api/v1/vedic-profiles', (route) => route.fulfill({ json: [long] }));
    await page.goto(`/kundali?profile=${PROFILE.id}`);
    const chooser = page.getByRole('combobox', { name: 'Astro Profile' });
    expect((await chooser.boundingBox())!.width).toBeGreaterThan(300);
    await shot(page, 'tablet-chooser', false);
  });
});

for (const { name, width, height } of SIZES.slice(2)) {
  test(`${name}: the banner matches the Panchang page's, with at a glance over it and always in view`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await withSavedLocation(page);
    await withKundaliBackend(page);
    await open(page, 'transits');
    const main = (await page.getByRole('main').boundingBox())!;
    const banner = (await page.getByRole('main').locator('header').first().boundingBox())!;
    // The site's own gutter and top spacing, with nothing added by the page.
    const padding = await page
      .getByRole('main')
      .evaluate((node) =>
        [getComputedStyle(node).paddingLeft, getComputedStyle(node).paddingTop].map(parseFloat),
      );
    expect(banner.x - main.x).toBeCloseTo(padding[0]!, 0);
    expect(banner.y - main.y).toBeCloseTo(padding[1]!, 0);
    expect(banner.width).toBeCloseTo(main.width - 2 * padding[0]!, 0);

    const glance = page.getByRole('region', { name: 'Kundali at a glance' });
    const box = (await glance.boundingBox())!;
    expect(box.y).toBeLessThan(banner.y + banner.height);
    expect(box.y + box.height).toBeGreaterThan(banner.y + banner.height);
    const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
    expect(box.y).toBeGreaterThan(title.y + title.height);
    // Centred on the banner and a little narrower than it.
    expect(box.width / banner.width).toBeCloseTo(0.95, 2);
    expect(box.x + box.width / 2).toBeCloseTo(banner.x + banner.width / 2, 0);
    await shot(page, `${name}-banner`, false);
    for (const fact of ['2000-03-21', '10:30:00', 'Tuesday', 'Synthetic place'])
      await expect(glance).toContainText(fact);

    await page.mouse.move(width / 2, height - 100);
    await page.mouse.wheel(0, 900);
    const siteHeader = (await page.getByRole('banner').first().boundingBox())!;
    await expect.poll(async () => (await glance.boundingBox())!.y).toBeLessThan(siteHeader.height + 4);
    expect((await glance.boundingBox())!.y).toBeGreaterThanOrEqual(siteHeader.height - 2);
    await shot(page, `${name}-pinned`, false);
  });
}

test('KP ruling planets use the default location from Settings', async ({ page }) => {
  // Another place is in use in the app; the default in Settings is Hyderabad.
  await withSavedLocation(page);
  await withKundaliBackend(page);
  await page.route('**/api/v1/settings', (route) =>
    route.fulfill({
      json: {
        defaultTradition: null,
        defaultLocationId: '7a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d',
        defaultLocation: {
          locationId: '7a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d',
          city: 'Hyderabad',
          state: 'Telangana',
          country: 'India',
          countryCode: 'IN',
          postalCode: null,
          latitude: 17.385,
          longitude: 78.4867,
          timeZone: 'Asia/Kolkata',
        },
        revision: 1,
        chartStyle: 'south-indian',
        ayanamsa: 'lahiri',
      },
    }),
  );
  const asked = page.waitForRequest(/ruling-planets/);
  await open(page, 'kp');
  expect(new URL((await asked).url()).searchParams.get('latitude')).toBe('17.385');
  await expect(page.getByTestId('kp-ruling')).toContainText('Hyderabad');
});

test('the title sits on the banner image', async ({ page }) => {
  await withKundaliBackend(page);
  await open(page, 'overview');
  const background = await page
    .getByRole('heading', { level: 1 })
    .evaluate((node) => getComputedStyle(node.closest('header') as Element).backgroundImage);
  const url = /url\("([^"]+)"\)/.exec(background)?.[1] ?? '';
  const image = await page.request.get(url);
  expect(image.headers()['content-type']).toContain('image/jpeg');
});

test('the karaka scheme opens a list inside the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await withKundaliBackend(page);
  await open(page, 'jaimini');
  await page.getByRole('button', { name: /^Scheme/ }).click();
  const list = (await page.getByRole('listbox').boundingBox())!;
  expect(list.x).toBeGreaterThanOrEqual(0);
  expect(list.x + list.width).toBeLessThanOrEqual(390);
  await shot(page, 'phone-jaimini-dropdown', false);
});

test('label and value lists on one card share their columns', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await withKundaliBackend(page);
  await open(page, 'basic');
  const card = page.getByRole('region', { name: 'Avakhada chakra' });
  await expect(card.locator('tbody td').first()).toBeVisible();
  // Where the text starts, inside any cell padding.
  const starts = (selector: string) =>
    card
      .locator(selector)
      .evaluateAll((nodes) => [
        ...new Set(
          nodes.map((node) =>
            Math.round(
              node.getBoundingClientRect().x + parseFloat(getComputedStyle(node).paddingInlineStart),
            ),
          ),
        ),
      ]);
  expect(await starts('tbody td')).toHaveLength(1);
  expect(await starts('h3, tbody th')).toHaveLength(1);
});

for (const theme of ['light', 'dark'] as const) {
  for (const width of [390, 820]) {
    test(`the More menu follows the ${theme} theme at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      // The opposite system theme: the choice made in the app must win.
      await page.emulateMedia({ colorScheme: theme === 'dark' ? 'light' : 'dark' });
      await withKundaliBackend(page);
      await open(page, 'overview');
      await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme);
      await page.getByRole('navigation').getByRole('button', { name: 'More' }).click();
      const sheet = page.getByRole('dialog', { name: 'More' });
      await shot(page, `more-${theme}-${width}`, false);
      const dark = (color: string) =>
        (/\d+(\.\d+)?/g[Symbol.match](color) ?? []).slice(0, 3).reduce((sum, part) => sum + Number(part), 0) <
        384;
      const style = (target: typeof sheet, property: 'color' | 'backgroundColor') =>
        target.evaluate((node, key) => getComputedStyle(node)[key], property);
      expect(dark(await style(sheet, 'backgroundColor'))).toBe(theme === 'dark');
      for (const name of ['Astro Profiles', 'Settings', 'Profile'])
        expect(dark(await style(sheet.getByRole('link', { name, exact: true }), 'color'))).toBe(
          theme === 'light',
        );
      expect(dark(await style(sheet.getByRole('button', { name: 'Close' }), 'color'))).toBe(
        theme === 'light',
      );
      expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);
    });
  }
}

for (const width of [390, 820, 1280]) {
  test(`feedback and contact are in the footer once at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await withKundaliBackend(page);
    await open(page, 'readings');
    const footer = page.getByRole('contentinfo');
    const row = footer.getByRole('list', { name: 'Feedback and support' });
    const help = footer.getByRole('region', { name: 'Help' });
    if (width < 1024) {
      await expect(row.getByRole('link')).toHaveText(['Feedback', 'Report issue', 'Contact']);
      await expect(help).toBeHidden();
      const tops = await row
        .getByRole('link')
        .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().y));
      expect(new Set(tops).size).toBe(1);
    } else {
      await expect(row).toBeHidden();
      await expect(help.getByRole('link')).toHaveText([
        'Help / FAQ',
        'Beta Feedback',
        'Report an Issue',
        'Contact Us',
      ]);
    }
    await footer.scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await shot(page, `footer-${width}`, false);
  });

  if (width > 600)
    test(`a planet opens its combustion, relationships and aspects at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await withKundaliBackend(page);
      await open(page, 'planets');
      const row = page.getByTestId('planet-row-sun');
      const details = page.getByTestId('planet-details-sun');
      await expect(details).toBeHidden();
      // Anywhere on the row opens it, not only the name.
      await row.scrollIntoViewIfNeeded();
      const cell = (await row.getByRole('cell').last().boundingBox())!;
      await page.mouse.click(cell.x + cell.width / 2, cell.y + cell.height / 2);
      await expect(details.getByRole('term')).toHaveText(['Combustion', 'Relationships', 'Aspects']);
      await shot(page, `planet-open-${width}`, false);
      expect(
        (await new AxeBuilder({ page }).include('[data-testid="planets-table"]').analyze()).violations,
      ).toEqual([]);
      await row.getByRole('button', { name: 'Sun' }).press('Enter');
      await expect(details).toBeHidden();
    });
}
