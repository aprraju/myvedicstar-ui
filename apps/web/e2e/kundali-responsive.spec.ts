import type { Page } from '@playwright/test';

import { expect, test, withSavedLocation } from './fixtures';
import { PROFILE, withKundaliBackend } from './kundali-backend';

/**
 * The Kundali on phones, tablets and wide windows: one table format on every card, nothing overlapping, the title on the
 * banner, and on tablets the at-a-glance card and the tabs in view while the page scrolls. Synthetic data only.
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
    return { boxed, touching, sideways: document.documentElement.scrollWidth - window.innerWidth };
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
        expect(faults.sideways).toBeLessThanOrEqual(0);
      });
    }
  });
}

test.describe('tablet', () => {
  test.use({ viewport: { width: 820, height: 1180 } });

  test('at a glance and the tabs sit under the title and stay in view; no menu scrolls sideways', async ({
    page,
  }) => {
    await withKundaliBackend(page);
    await open(page, 'transits');
    const title = page.getByRole('heading', { level: 1 });
    const glance = page.getByRole('region', { name: 'Kundali at a glance' });
    const tabs = page.getByRole('tablist', { name: 'Kundali sections' });
    const top = async (target: typeof glance) => (await target.boundingBox())!.y;
    expect(await top(glance)).toBeGreaterThan(await top(title));
    expect(await top(tabs)).toBeGreaterThan(await top(glance));
    expect(await tabs.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);

    const header = (await page.getByRole('banner').boundingBox())!;
    await page.mouse.move(400, 900);
    await page.mouse.wheel(0, 1200);
    await expect.poll(() => top(glance)).toBeLessThan(header.height + 24);
    expect(await top(glance)).toBeGreaterThanOrEqual(header.height - 1);
    await expect(tabs).toBeInViewport();
    await shot(page, 'tablet-pinned', false);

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
