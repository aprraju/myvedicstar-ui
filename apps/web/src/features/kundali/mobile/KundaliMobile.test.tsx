import type { DivisionalChartResponse, KundaliPlanets, VedicProfileSummary } from '@myvedicstar/contracts';
import { moreViews, tabOfView, VIEW_OF_TAB } from '@myvedicstar/kundali-model/mobile-tabs';
import { chartWithLagna } from '@myvedicstar/testing/kundali/charts';
import { planetsWithDrishti } from '@myvedicstar/testing/kundali/planets';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../../shared/auth';
import { axeViolations } from '../../../test/axe';
import { TEST_API_BASE_URL } from '../../../test/msw/handlers';
import { server } from '../../../test/msw/server';
import { renderRoute } from '../../../test/render';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const profiles: VedicProfileSummary[] = [
  { id: PROFILE_ID, name: 'Asha', relationship: 'Self', customRelationship: null, revision: 1 },
  {
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Ravi',
    relationship: 'Son',
    customRelationship: null,
    revision: 1,
  },
];

// Synthetic: Lagna Leo, Moon in Taurus (Rohini 2).
const planets: KundaliPlanets = {
  ...planetsWithDrishti,
  ascendant: {
    longitude: 132.3,
    sign: 'Leo',
    degreeInSign: 12.3,
    nakshatra: 'Magha',
    pada: 4,
    signLord: 'sun',
    nakshatraLord: 'ketu',
  },
  planets: [
    ...planetsWithDrishti.planets,
    {
      planet: 'moon',
      longitude: 44.6,
      sign: 'Taurus',
      degreeInSign: 14.6,
      nakshatra: 'Rohini',
      pada: 2,
      house: 10,
      retrograde: false,
      combust: false,
      dignity: 'exalted',
      signLord: 'venus',
      nakshatraLord: 'moon',
      unsupported: [],
    },
  ],
};

const navamsa: DivisionalChartResponse = { ...chartWithLagna, divisional: 'D9', ascendantSign: 'Cancer' };

const dashas = {
  system: 'vimshottari',
  displayTimezone: 'UTC',
  at: '2026-11-18T04:30:00+00:00',
  mahadashas: [
    {
      lord: 'Ketu',
      level: 'mahadasha',
      startUtc: '2015-03-01T00:00:00+00:00',
      endUtc: '2022-03-01T00:00:00+00:00',
    },
    {
      lord: 'Venus',
      level: 'mahadasha',
      startUtc: '2022-03-01T00:00:00+00:00',
      endUtc: '2042-03-01T00:00:00+00:00',
    },
  ],
  periodPath: [
    {
      lord: 'Venus',
      level: 'mahadasha',
      startUtc: '2022-03-01T00:00:00+00:00',
      endUtc: '2042-03-01T00:00:00+00:00',
    },
    {
      lord: 'Jupiter',
      level: 'antardasha',
      startUtc: '2026-03-01T00:00:00+00:00',
      endUtc: '2028-03-01T00:00:00+00:00',
    },
    {
      lord: 'Mercury',
      level: 'pratyantardasha',
      startUtc: '2026-07-01T00:00:00+00:00',
      endUtc: '2026-12-15T00:00:00+00:00',
    },
  ],
  unsupported: [],
};

const dashaPeriods = {
  system: 'vimshottari',
  displayTimezone: 'UTC',
  path: [1],
  chain: [dashas.mahadashas[1]],
  periods: [
    {
      lord: 'Jupiter',
      level: 'antardasha',
      startUtc: '2026-03-01T00:00:00+00:00',
      endUtc: '2028-03-01T00:00:00+00:00',
    },
    {
      lord: 'Saturn',
      level: 'antardasha',
      startUtc: '2028-03-01T00:00:00+00:00',
      endUtc: '2031-03-01T00:00:00+00:00',
    },
  ],
  unsupported: [],
};

/** Every Kundali read the phone pages make; anything else answers "not found", so no request is left unanswered. */
const backend = (requests: URL[] = []) =>
  server.use(
    http.get(api('/vedic-profiles'), () => HttpResponse.json(profiles)),
    http.get(api('/kundali/:profileId/sections/planets'), () => HttpResponse.json(planets)),
    http.get(api('/kundali/:profileId/sections/charts'), ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);
      return HttpResponse.json(url.searchParams.get('divisional') === '9' ? navamsa : chartWithLagna);
    }),
    http.get(api('/kundali/:profileId/sections/dashas/periods'), () => HttpResponse.json(dashaPeriods)),
    http.get(api('/kundali/:profileId/sections/dashas'), () => HttpResponse.json(dashas)),
    http.get(api('/kundali/*'), () => HttpResponse.json(null, { status: 404 })),
  );

const setWidth = (width: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
};

const originalWidth = window.innerWidth;
const renderKundali = (query = '') =>
  renderRoute(`/kundali?profile=${PROFILE_ID}${query}`, { auth: signedIn() });

describe('Kundali tab mapping', () => {
  it('puts every page under exactly one tab, and each tab opens a page under it', () => {
    expect(tabOfView('overview')).toBe('chart');
    expect(tabOfView('charts')).toBe('chart');
    expect(tabOfView('basic')).toBe('basic');
    expect(tabOfView('dashas')).toBe('dasha');
    expect(tabOfView('divisional')).toBe('divisional');
    // Planets, Strength and Ashtakavarga moved under More; their links still open them.
    for (const view of ['planets', 'strength', 'ashtakavarga'] as const) expect(tabOfView(view)).toBe('more');
    expect(moreViews).toEqual([
      'planets',
      'strength',
      'ashtakavarga',
      'transits',
      'kp',
      'jaimini',
      'yogas',
      'readings',
      'reports',
    ]);
    for (const view of moreViews) expect(tabOfView(view)).toBe('more');
    for (const [tab, view] of Object.entries(VIEW_OF_TAB)) expect(tabOfView(view)).toBe(tab);
  });
});

describe('Kundali on a phone', () => {
  beforeEach(() => setWidth(390));
  afterEach(() => setWidth(originalWidth));

  it('shows the profile chooser, the key facts and five tabs, with Chart selected on the overview', async () => {
    backend();
    const { container } = renderKundali();

    const tabs = await screen.findByRole('tablist', { name: 'Kundali sections' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((tab) => tab.textContent),
    ).toEqual(['Chart', 'Basic details', 'Dasha', 'Divisional', 'More']);
    expect(within(tabs).getByRole('tab', { name: 'Chart' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'kundali-tab-chart');

    // The title on its banner, then a labelled profile chooser; the desktop menu is gone.
    const chooser = await screen.findByRole('combobox', { name: 'Astro Profile' });
    expect(chooser).toHaveValue(PROFILE_ID);
    // Adding a profile is an icon link beside the chooser, named for screen readers and with a tooltip.
    const add = screen.getByRole('link', { name: 'Add Astro Profile' });
    expect(add).toHaveAttribute('href', '/astro-profiles');
    expect(add).toHaveAttribute('title', 'Add Astro Profile');
    expect(add).toHaveTextContent('');
    expect(screen.getByRole('heading', { level: 1, name: 'Kundali for Asha' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Kundali pages' })).not.toBeInTheDocument();

    const facts = screen.getByTestId('kundali-key-facts');
    // In the page in reading order: chooser, key facts, then the tabs and their panel.
    expect(chooser.compareDocumentPosition(facts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(facts.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await waitFor(() => expect(facts).toHaveTextContent('LagnaLeo'));
    expect(facts).toHaveTextContent('RashiTaurus');
    expect(facts).toHaveTextContent('NakshatraRohini 2');
    await waitFor(() => expect(facts).toHaveTextContent('DashaVenus › Jupiter'));

    await screen.findByTestId('chart-lagna');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('switches the Astro Profile from the chooser, which stays shown with a single profile', async () => {
    backend();
    const user = userEvent.setup();
    const { router } = renderKundali();
    const chooser = await screen.findByRole('combobox', { name: 'Astro Profile' });
    await user.selectOptions(chooser, 'Ravi');
    await waitFor(() =>
      expect(router.state.location.search).toContain('profile=22222222-2222-4222-8222-222222222222'),
    );
  });

  it('shows the chooser and a way to add a profile when there is only one', async () => {
    backend();
    server.use(http.get(api('/vedic-profiles'), () => HttpResponse.json(profiles.slice(0, 1))));
    renderKundali();
    expect(await screen.findByRole('combobox', { name: 'Astro Profile' })).toHaveValue(PROFILE_ID);
    expect(screen.getByRole('link', { name: 'Add Astro Profile' })).toHaveAttribute(
      'href',
      '/astro-profiles',
    );
  });

  it('keeps the view in the URL: a tab opens its page, and deep links select their tab', async () => {
    backend();
    const user = userEvent.setup();
    const { router } = renderKundali('&view=ashtakavarga');

    // A deep link to a page under More selects More and offers the way back to the list.
    expect(await screen.findByRole('tab', { name: 'More' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('link', { name: /More/ })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Basic details' }));
    await waitFor(() => expect(router.state.location.search).toContain('view=basic'));
    expect(screen.getByRole('tab', { name: 'Basic details' })).toHaveAttribute('aria-selected', 'true');
    // Basic details has a tab of its own: no back link to More.
    expect(screen.queryByRole('link', { name: 'More' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Divisional' }));
    await waitFor(() => expect(router.state.location.search).toContain('view=divisional'));
    expect(screen.getByRole('tab', { name: 'Divisional' })).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('tab', { name: 'More' }));
    const more = await screen.findByRole('navigation', { name: 'More Kundali pages' });
    expect(
      within(more)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Planets & tables',
      'Strength',
      'Ashtakavarga',
      'Transits & annual chart',
      'KP',
      'Jaimini & special points',
      'Yogas, doshas & remedies',
      'Readings',
      'Reports',
    ]);
    // Each item has a decorative coloured icon; the text names the page.
    for (const icon of more.querySelectorAll('[data-accent]'))
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    await user.click(within(more).getByRole('link', { name: 'KP' }));
    await waitFor(() => expect(router.state.location.search).toContain('view=kp'));
    expect(screen.getByRole('tab', { name: 'More' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('link', { name: /More/ })).toBeInTheDocument();
  });

  it('moves between tabs with the arrow keys, one tab stop for the bar', async () => {
    backend();
    renderKundali();
    const chart = await screen.findByRole('tab', { name: 'Chart' });
    expect(chart).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'Basic details' })).toHaveAttribute('tabindex', '-1');
    chart.focus();
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Basic details' })).toHaveFocus();
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Basic details' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'More' })).toHaveFocus();
  });

  it('shows one chart at a time, switches it with the segmented control, and opens a tapped house', async () => {
    const requests: URL[] = [];
    backend(requests);
    const user = userEvent.setup();
    const { container } = renderKundali();

    expect(await screen.findByRole('heading', { name: 'Lagna chart (D1)' })).toBeInTheDocument();
    await waitFor(() => expect(container.querySelectorAll('svg[data-testid^="chart-svg"]')).toHaveLength(1));

    const leo = container.querySelector('svg[data-selectable] g[data-sign="Leo"] polygon') as Element;
    await user.click(leo);
    const detail = await screen.findByTestId('chart-house-detail');
    expect(detail).toHaveTextContent('House 1 · Leo');
    expect(detail).toHaveTextContent('Sun at 21.25°');

    await user.click(screen.getByRole('radio', { name: 'D9' }));
    expect(await screen.findByRole('heading', { name: 'Navamsa (D9)' })).toBeInTheDocument();
    expect(requests.some((url) => url.searchParams.get('divisional') === '9')).toBe(true);

    await user.click(screen.getByRole('radio', { name: 'Moon' }));
    expect(await screen.findByRole('heading', { name: 'Moon chart' })).toBeInTheDocument();
  });

  it('reads the planets as cards, the Ascendant first, with status chips and details on tap', async () => {
    backend();
    const user = userEvent.setup();
    const { container } = renderKundali('&view=planets');

    const list = await screen.findByTestId('planet-cards');
    const cards = within(list).getAllByRole('listitem');
    expect(cards[0]).toHaveAttribute('data-testid', 'planet-card-ascendant');
    expect(cards[0]).toHaveTextContent('Leo 12°18′00″');
    expect(screen.queryByTestId('planets-table')).not.toBeInTheDocument();

    const mercury = screen.getByTestId('planet-card-mercury');
    expect(mercury).toHaveTextContent('Combust');
    expect(mercury).toHaveTextContent('Ashlesha 2 · House 4 · Enemy sign');
    expect(screen.getByTestId('planet-card-saturn')).toHaveTextContent('Own sign');

    const toggle = within(mercury).getByRole('button');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(mercury).toHaveTextContent('Sign lordMoon');
    expect(mercury).toHaveTextContent('Aspected bySaturn');
    expect(mercury).toHaveTextContent('Distance from Sun10.0°');

    expect(await axeViolations(container)).toEqual([]);
  });

  it('puts the running dasha first: the chain, when it ends and what follows', async () => {
    backend();
    renderKundali('&view=dashas');
    const now = await screen.findByTestId('dasha-now');
    expect(now).toHaveTextContent('Venus › Jupiter › Mercury');
    expect(now).toHaveTextContent('Until Mar 1, 2028');
    await waitFor(() => expect(now).toHaveTextContent('Next: Venus › Saturn from Mar 1, 2028'));
  });
});

describe('Kundali on a wide screen', () => {
  it('keeps the side menu and the overview, with no tab bar', async () => {
    backend();
    renderKundali();
    expect(await screen.findByRole('navigation', { name: 'Kundali pages' })).toBeInTheDocument();
    // The page title names the profile; the menu has no second "Kundali for …".
    expect(screen.getByRole('heading', { level: 1, name: 'Kundali for Asha' })).toBeVisible();
    expect(screen.getAllByRole('heading', { name: /^Kundali for/ })).toHaveLength(1);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByTestId('kundali-key-facts')).not.toBeInTheDocument();
  });
});
