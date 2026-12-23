import type { Page } from '@playwright/test';

import { capabilitiesFixture } from '../src/features/kundali/capabilities/fixtures';
import { karakas } from '../src/features/kundali/details/fixtures';
import { planetsWithDrishti } from '../src/features/kundali/planets/fixtures';
import { transitsComplete } from '../src/features/kundali/transits/fixtures';
import { vargasComputed } from '../src/features/kundali/vargas/fixtures';
import { expect, test } from './fixtures';

/**
 * Phones: every chart's house details stay inside the screen (no sideways page scroll, no box past the edge), the
 * Kundali shows only its own tab bar from the first paint, and the Panchang menu stays on the Panchang pages.
 * The backend is synthetic fixtures served by route interception; no real person's chart.
 */

const PROFILE = {
  id: '6f1e2a4c-8b7d-4f3e-9a21-5c0d8e7b4a13',
  name: 'Asha Test',
  relationship: 'Self',
  customRelationship: null,
  revision: 0,
};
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

const SIGNS = [
  'Aries',
  'Taurus',
  'Gemini',
  'Cancer',
  'Leo',
  'Virgo',
  'Libra',
  'Scorpio',
  'Sagittarius',
  'Capricorn',
  'Aquarius',
  'Pisces',
];

/** A crowded synthetic chart: four grahas in one house, so a house's details are as long as they get. */
const placementsBySign: Record<string, string[]> = {
  Virgo: ['Sun', 'Mercury', 'Venus', 'Rahu'],
  Pisces: ['Ketu', 'Saturn'],
  Taurus: ['Moon'],
  Leo: ['Mars', 'Jupiter'],
};
const signChart = (ascendantSign: string, names: Record<string, string[]> = placementsBySign) => ({
  houses: SIGNS.map((sign) => ({
    sign,
    placements: (names[sign] ?? []).map((planet, index) => ({ planet, sign, degree: 3.25 + index * 5.5 })),
  })),
  ascendantSign,
});
const chart = (divisional: string, ascendantSign: string) => ({
  divisional,
  method: divisional,
  precision: { status: 'computed' },
  ...signChart(ascendantSign),
});

const bhavas = {
  availability: 'computed',
  houseSystem: 'equal-from-lagna',
  rulesVersion: 'bhava-chalit-equal-lagna-1',
  bhavas: Array.from({ length: 12 }, (_, index) => {
    const start = (150 + index * 30 - 15 + 360) % 360;
    const mid = (150 + index * 30) % 360;
    const end = (165 + index * 30) % 360;
    return {
      number: index + 1,
      startLongitude: start,
      startSign: SIGNS[Math.floor(start / 30)],
      midLongitude: mid,
      midSign: SIGNS[Math.floor(mid / 30)],
      endLongitude: end,
      endSign: SIGNS[Math.floor(end / 30)],
      planets: index === 0 ? ['Sun', 'Mercury', 'Venus', 'Rahu'] : index === 6 ? ['Ketu', 'Saturn'] : [],
    };
  }),
};

const gochar = {
  at: '2026-12-22T06:00:00+00:00',
  displayTimezone: 'Asia/Kolkata',
  rulesVersion: 'gochar-raman-1',
  natalLagnaSign: 'Virgo',
  natalMoonSign: 'Taurus',
  grahas: [
    ['Sun', 'Sagittarius', 246.5],
    ['Moon', 'Aquarius', 312.2],
    ['Mars', 'Sagittarius', 251.1],
    ['Mercury', 'Sagittarius', 258.9],
    ['Jupiter', 'Gemini', 80.4],
    ['Venus', 'Sagittarius', 262.3],
    ['Saturn', 'Pisces', 335.7],
    ['Rahu', 'Aquarius', 320.25],
    ['Ketu', 'Leo', 140.25],
  ].map(([graha, sign, longitude], index) => ({
    graha,
    sign,
    longitude,
    nakshatra: 'Rohini',
    pada: 2,
    isRetrograde: index > 6,
    houseFromLagna: ((SIGNS.indexOf(sign as string) - 5 + 12) % 12) + 1,
    houseFromMoon: ((SIGNS.indexOf(sign as string) - 1 + 12) % 12) + 1,
    savBindus: 28,
  })),
  tara: {
    janmaNakshatra: 'Swati',
    transitNakshatra: 'Rohini',
    position: 6,
    name: 'Sadhana',
    quality: 'favourable',
  },
  chandraBala: { houseFromMoon: 8, favourable: false },
  unsupported: [],
};

const KARAKAS = ['atmakaraka', 'amatyakaraka', 'bhratrikaraka', 'matrikaraka', 'putrakaraka', 'gnatikaraka'];
const jaimini = {
  availability: 'computed',
  karakaScheme: 'seven-karaka',
  padaRules: 'BPHS 29',
  karakas: [...KARAKAS, 'darakaraka'].map((karaka, index) => ({
    karaka,
    planet: ['mars', 'mercury', 'moon', 'sun', 'jupiter', 'saturn', 'venus'][index],
    degreesInSign: 29 - index * 3,
  })),
  karakamsaSign: 'Sagittarius',
  karakamsaChart: signChart('Sagittarius'),
  swamsaChart: signChart('Sagittarius'),
  arudhaPadas: SIGNS.map((sign, index) => ({
    pada: `A${index + 1}`,
    house: index + 1,
    sign,
    lord: 'mars',
    exception: false,
  })),
  arudhaChart: signChart('Virgo', {
    Virgo: ['A1', 'A5', 'A9'],
    Libra: ['A2'],
    Pisces: ['A7', 'A12', 'A3', 'A10'],
  }),
};

const upagrahas = {
  availability: 'computed',
  rules: 'BPHS 3',
  upagrahas: ['dhuma', 'vyatipata', 'parivesha', 'indrachapa', 'upaketu'].map((name) => ({
    name,
    basis: 'sun',
    longitude: 143.5,
    sign: 'Leo',
    degree: 23.5,
    nakshatra: 'Purva Phalguni',
    pada: 3,
  })),
  timeBasedReason: 'no-sunrise-or-sunset',
  chart: signChart('Virgo', {
    Leo: ['Dhuma', 'Vyatipata'],
    Virgo: ['Parivesha', 'Indrachapa', 'Upaketu', 'Gulika', 'Mandi'],
  }),
};

const planets = {
  ...planetsWithDrishti,
  ascendant: {
    longitude: 162.3,
    sign: 'Virgo',
    degreeInSign: 12.3,
    nakshatra: 'Hasta',
    pada: 1,
    signLord: 'mercury',
    nakshatraLord: 'moon',
  },
};

async function withKundaliBackend(page: Page) {
  await page.route('**/api/v1/vedic-profiles**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (/\/vedic-profiles\/[0-9a-f-]+$/.test(path)) return route.fulfill({ json: PROFILE_DETAIL });
    return route.fulfill({ json: [PROFILE] });
  });
  await page.route('**/api/v1/kundali/**', (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const json = (body: unknown) => route.fulfill({ json: body });
    if (path.endsWith('/capabilities')) return json(capabilitiesFixture);
    if (path.endsWith('/sections/charts')) {
      const divisions = Number(url.searchParams.get('divisional') ?? 1);
      return json(chart(`D${divisions}`, divisions === 9 ? 'Cancer' : 'Virgo'));
    }
    if (path.endsWith('/sections/planets')) return json(planets);
    if (path.endsWith('/sections/bhavas')) return json(bhavas);
    if (path.endsWith('/sections/gochar')) return json(gochar);
    if (path.endsWith('/sections/transits')) return json(transitsComplete);
    if (path.endsWith('/sections/jaimini')) return json(jaimini);
    if (path.endsWith('/sections/upagrahas')) return json(upagrahas);
    if (path.endsWith('/sections/vargas')) return json(vargasComputed);
    if (path.endsWith('/sections/karakas')) return json(karakas);
    return json({ sections: {}, reason: 'birth-time-unknown' });
  });
}

const SHOT_DIR = process.env.MOBILE_SHOT_DIR;
async function shot(page: Page, name: string, fullPage = true) {
  if (!SHOT_DIR) return;
  await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage });
}

/** Nothing scrolls the page sideways, and every chart's house details box sits inside the screen. */
async function expectWithinViewport(page: Page) {
  const report = await page.evaluate(() => {
    const width = window.innerWidth;
    const scrollWidth = document.scrollingElement?.scrollWidth ?? 0;
    const boxes = Array.from(
      document.querySelectorAll<HTMLElement>('[data-testid="chart-house-detail"], [data-chart-houses]'),
    )
      .filter((element) => element.getClientRects().length > 0)
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left, right: rect.right, scroll: element.scrollWidth - element.clientWidth };
      });
    const outside = boxes.filter((box) => box.left < -0.5 || box.right > width + 0.5 || box.scroll > 1);
    // Nothing on the page reaches past the screen, other than inside a box that scrolls sideways by design.
    const scrolls = (element: Element | null): boolean => {
      for (let node = element?.parentElement; node; node = node.parentElement) {
        if (/(auto|scroll)/.test(getComputedStyle(node).overflowX)) return true;
      }
      return false;
    };
    const past = Array.from(document.querySelectorAll('main *'))
      .filter((element) => element.getClientRects().length > 0 && !scrolls(element))
      .filter((element) => element.getBoundingClientRect().right > width + 0.5)
      .slice(0, 5)
      .map((element) => `${element.tagName}.${element.className}`);
    return { width, scrollWidth, boxes: boxes.length, outside, past };
  });
  expect(report.scrollWidth, 'page scrolls sideways').toBeLessThanOrEqual(report.width);
  expect(report.outside, 'house details outside the screen').toEqual([]);
  expect(report.past, 'elements past the right edge').toEqual([]);
  return report;
}

const SIZES = [
  { width: 390, height: 844 },
  { width: 360, height: 800 },
] as const;

for (const scheme of ['light', 'dark'] as const) {
  for (const size of SIZES) {
    const tag = `${size.width}-${scheme}`;
    test.describe(`phone ${tag}`, () => {
      test.use({ viewport: size, colorScheme: scheme });

      test(`chart tab: every chart's house details stay on screen (${tag})`, async ({ page }) => {
        await withKundaliBackend(page);
        await page.goto(`/kundali?profile=${PROFILE.id}`);
        const panel = page.getByRole('tabpanel');
        await expect(panel.locator('svg[data-testid^="chart-svg"]')).toBeVisible();
        for (const kind of ['D1', 'D9', 'Moon', 'Chalit']) {
          await panel.getByRole('radio', { name: kind, exact: true }).check();
          await expect(panel.locator('svg[data-testid^="chart-svg"]')).toBeVisible();
          // Tap the crowded house (four grahas) or the first one.
          await panel
            .locator('svg[data-testid^="chart-svg"] g[data-sign] polygon')
            .first()
            .dispatchEvent('click');
          await expect(panel.getByTestId('chart-house-detail')).toBeVisible();
          const table = panel.locator('details summary');
          if ((await table.count()) > 0) await table.first().click();
          await shot(page, `chart-${kind.toLowerCase()}-${tag}`);
          await expectWithinViewport(page);
        }
      });

      for (const [view, name] of [
        ['transits', 'transits'],
        ['jaimini', 'jaimini'],
        ['divisional', 'divisional'],
      ] as const) {
        test(`${name}: charts and house details stay on screen (${tag})`, async ({ page }) => {
          await withKundaliBackend(page);
          await page.goto(`/kundali?profile=${PROFILE.id}&view=${view}`);
          const panel = page.getByRole('tabpanel');
          await expect(panel.getByRole('heading', { level: 2 }).first()).toBeVisible();
          await page.waitForLoadState('networkidle');
          if (view === 'jaimini') {
            await expect(panel.getByRole('heading', { name: 'Jaimini', exact: true })).toBeVisible();
            await expect(panel.getByRole('heading', { name: 'Upagrahas', exact: true })).toBeVisible();
          }
          // Open every folded section so all charts are drawn.
          const folded = panel.locator('h2 button[aria-expanded="false"]');
          while ((await folded.count()) > 0) await folded.first().click();
          await expect(panel.locator('svg[data-testid^="chart-svg"]').first()).toBeVisible();
          const charts = panel.locator('svg[data-testid^="chart-svg"]');
          const count = await charts.count();
          for (let index = 0; index < count; index += 1) {
            const target = charts.nth(index).locator('g[data-sign] polygon').first();
            await target.dispatchEvent('click');
          }
          await shot(page, `${name}-${tag}`);
          await expectWithinViewport(page);
        });
      }
    });
  }
}

test.describe('phone menus', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the site menu stays on the Kundali, and the Kundali tabs are in the page under the key facts', async ({
    page,
  }) => {
    await withKundaliBackend(page);
    // Hold the profile list so the first paint, before the Kundali layout mounts, is caught too.
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/api/v1/vedic-profiles', async (route) => {
      await held;
      await route.fulfill({ json: [PROFILE] });
    });
    await page.goto(`/kundali?profile=${PROFILE.id}`);
    const siteBar = page.getByRole('navigation', { name: 'App navigation' });
    await expect(siteBar).toBeVisible();
    await shot(page, 'kundali-first-paint', false);
    release();

    const tabs = page.getByRole('tablist', { name: 'Kundali sections' });
    await expect(tabs).toBeVisible();
    await expect(siteBar).toBeVisible();
    await expect(siteBar.getByRole('button', { name: 'More' })).toBeVisible();
    // In the page, right under the key facts, not a second bar fixed to the bottom.
    const facts = await page.getByRole('group', { name: 'Key facts' }).boundingBox();
    const strip = await tabs.boundingBox();
    expect(strip && facts && strip.y >= facts.y + facts.height - 1).toBe(true);
    expect(await tabs.evaluate((node) => getComputedStyle(node.parentElement as Element).position)).toBe(
      'sticky',
    );
    // The profile chooser is on the page, labelled, with one profile too.
    await expect(page.getByRole('combobox', { name: 'Astro Profile' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Add Astro Profile' })).toBeVisible();
    await shot(page, 'kundali-loaded', false);

    // Scrolled: the tabs stay under the header.
    await page.mouse.wheel(0, 900);
    await expect.poll(async () => (await tabs.boundingBox())?.y ?? 0).toBeLessThan((facts?.y ?? 0) + 1);
    await shot(page, 'kundali-scrolled-sticky-tabs', false);

    await tabs.getByRole('tab', { name: 'More' }).click();
    await expect(page).toHaveURL(/view=more/);
    await shot(page, 'kundali-more', false);
  });

  test('every tab label, in the Kundali strip and the site menu, uses one font', async ({ page }) => {
    await withKundaliBackend(page);
    await page.goto(`/kundali?profile=${PROFILE.id}`);
    const fontOf = (selector: string) =>
      page.$$eval(selector, (nodes) =>
        nodes.map((node) => {
          const style = getComputedStyle(node);
          return `${style.fontFamily}|${style.fontSize}|${style.fontWeight}|${style.textTransform}`;
        }),
      );
    await expect(page.getByRole('tablist', { name: 'Kundali sections' })).toBeVisible();
    const kundali = await fontOf('[role="tablist"] [role="tab"] > span:not([aria-hidden])');
    expect(kundali).toHaveLength(5);
    expect(new Set(kundali).size).toBe(1);
    const site = await fontOf('nav[aria-label="App navigation"] > :is(a, button) > span');
    expect(site).toHaveLength(5);
    // Inactive items only: the current page's item is bold on purpose.
    const inactive = await page.$$eval('nav[aria-label="App navigation"] > :is(a, button)', (nodes) =>
      nodes
        .filter((node) => node.getAttribute('aria-current') !== 'page')
        .map((node) => {
          const style = getComputedStyle(node.querySelector('span') as Element);
          return `${style.fontFamily}|${style.fontSize}|${style.fontWeight}`;
        }),
    );
    expect(new Set(inactive).size).toBe(1);
  });

  test('the Panchang page keeps its menu', async ({ page }) => {
    await page.goto('/calendar');
    await expect(page.getByRole('navigation', { name: 'App navigation' })).toBeVisible();
    await shot(page, 'panchang-calendar', false);
  });

  test('two profiles: the chooser switches the profile in the URL', async ({ page }) => {
    await withKundaliBackend(page);
    const other = {
      ...PROFILE,
      id: '7a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d',
      name: 'Ravi Test',
      relationship: 'Son',
    };
    await page.route('**/api/v1/vedic-profiles', (route) => route.fulfill({ json: [PROFILE, other] }));
    await page.goto(`/kundali?profile=${PROFILE.id}`);
    const chooser = page.getByRole('combobox', { name: 'Astro Profile' });
    await expect(chooser).toBeVisible();
    // The add-profile icon link stays beside the chooser with two profiles too, a 44px square tap target.
    const add = page.getByRole('link', { name: 'Add Astro Profile' });
    await expect(add).toBeVisible();
    const addBox = await add.boundingBox();
    expect(addBox?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(addBox?.height ?? 0).toBeGreaterThanOrEqual(44);
    const box = await chooser.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    await chooser.selectOption({ label: 'Ravi Test' });
    await expect(page).toHaveURL(new RegExp(`profile=${other.id}`));
    await shot(page, 'kundali-profile-chooser', false);
  });
});
