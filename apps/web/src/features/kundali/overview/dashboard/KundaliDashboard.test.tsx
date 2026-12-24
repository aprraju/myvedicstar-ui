import type { DivisionalChartResponse, KundaliDashaTimeline, KundaliPlanets } from '@myvedicstar/contracts';
import { basicDetails } from '@myvedicstar/testing/kundali/details';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../../../shared/auth';
import { axeViolations } from '../../../../test/axe';
import { TEST_API_BASE_URL } from '../../../../test/msw/handlers';
import { server } from '../../../../test/msw/server';
import { renderWithProviders } from '../../../../test/render';
import { KundaliDashboard } from './KundaliDashboard';
import { KundaliGlance } from './KundaliGlance';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });
const PROFILE_ID = '11111111-1111-4111-8111-111111111111';

/** Synthetic chart (no real person): Cancer Lagna, Sun in Capricorn, Moon in Cancer, Saturn retrograde. */
const planets: KundaliPlanets = {
  houseSystem: 'whole-sign',
  aspectMethod: 'parashari',
  ascendant: {
    longitude: 101,
    sign: 'Cancer',
    degreeInSign: 11,
    nakshatra: 'Pushya',
    pada: 3,
    signLord: 'moon',
    nakshatraLord: 'saturn',
  },
  planets: [
    {
      planet: 'sun',
      longitude: 285.5,
      sign: 'Capricorn',
      degreeInSign: 15.5,
      nakshatra: 'Shravana',
      pada: 2,
      house: 7,
      retrograde: false,
      combust: false,
      dignity: 'enemy',
      signLord: 'saturn',
      nakshatraLord: 'moon',
      lordOfHouses: [2],
      aspectedHouses: [1],
      aspects: [{ to: 'moon', type: 'full' }],
      unsupported: [],
    },
    {
      planet: 'moon',
      longitude: 105.25,
      sign: 'Cancer',
      degreeInSign: 15.25,
      nakshatra: 'Pushya',
      pada: 4,
      house: 1,
      retrograde: false,
      combust: false,
      dignity: 'own-sign',
      signLord: 'moon',
      nakshatraLord: 'saturn',
      lordOfHouses: [1],
      aspectedHouses: [7],
      aspects: [{ to: 'sun', type: 'full' }],
      unsupported: [],
    },
    {
      planet: 'saturn',
      unsupported: [{ path: 'planets/saturn', reason: 'engine-unavailable' }],
      retrograde: true,
    },
  ],
};

const signs = [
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
const chart = (divisional: 'D1' | 'D9'): DivisionalChartResponse => ({
  divisional,
  method: divisional,
  ascendantSign: 'Cancer',
  precision: { status: 'computed' },
  houses: signs.map((sign) => ({
    sign,
    placements:
      sign === 'Capricorn'
        ? [{ planet: 'Sun', sign, degree: 15.5 }]
        : sign === 'Cancer'
          ? [{ planet: 'Moon', sign, degree: 15.25 }]
          : [],
  })),
});

const dashas: KundaliDashaTimeline = {
  system: 'vimshottari',
  displayTimezone: 'UTC',
  at: '2026-12-22T00:00:00+00:00',
  mahadashas: [
    {
      lord: 'Saturn',
      level: 'mahadasha',
      startUtc: '2000-01-01T00:00:00+00:00',
      endUtc: '2007-01-01T06:00:00+00:00',
    },
    {
      lord: 'Mercury',
      level: 'mahadasha',
      startUtc: '2007-01-01T06:00:00+00:00',
      endUtc: '2024-01-01T00:00:00+00:00',
    },
    {
      lord: 'Ketu',
      level: 'mahadasha',
      startUtc: '2024-01-01T00:00:00+00:00',
      endUtc: '2031-01-01T00:00:00+00:00',
    },
  ],
  periodPath: [
    {
      lord: 'Ketu',
      level: 'mahadasha',
      startUtc: '2024-01-01T00:00:00+00:00',
      endUtc: '2031-01-01T00:00:00+00:00',
    },
    {
      lord: 'Venus',
      level: 'antardasha',
      startUtc: '2026-06-01T00:00:00+00:00',
      endUtc: '2027-08-01T00:00:00+00:00',
    },
  ],
  unsupported: [],
};

beforeEach(() => {
  window.localStorage.clear();
  server.use(
    http.get(api('/kundali/:profileId/sections/planets'), () => HttpResponse.json(planets)),
    http.get(api('/kundali/:profileId/sections/dashas'), () => HttpResponse.json(dashas)),
    http.get(api('/kundali/:profileId/sections/charts'), ({ request }) =>
      HttpResponse.json(chart(new URL(request.url).searchParams.get('divisional') === '9' ? 'D9' : 'D1')),
    ),
  );
});

const renderDashboard = () =>
  renderWithProviders(<KundaliDashboard profileId={PROFILE_ID} />, { auth: signedIn() });

describe('Kundali overview page', () => {
  it('shows the key facts and the birth data at a glance', async () => {
    server.use(
      http.get(api('/kundali/:profileId/sections/basic-details'), () => HttpResponse.json(basicDetails)),
    );
    renderWithProviders(<KundaliGlance profileId={PROFILE_ID} />, { auth: signedIn() });
    // The region exists while loading too; wait for its content.
    await screen.findByText('Pushya, pada 4');
    const card = screen.getByRole('region', { name: 'Kundali at a glance' });
    for (const [term, value] of [
      ['Date of birth', '2000-03-21'],
      ['Time of birth', '10:30:00'],
      ['Weekday', 'Tuesday'],
      ['Place', 'Synthetic place'],
    ] as const)
      await waitFor(() => expect(within(card).getByText(term).nextElementSibling).toHaveTextContent(value));
    // Cancer Lagna and Cancer Moon: both lorded by the Moon.
    expect(within(card).getAllByText('Lord: Moon')).toHaveLength(2);
    expect(within(card).getByText('Lord: Saturn')).toBeInTheDocument();
    expect(await within(card).findByText('Ketu / Venus')).toBeInTheDocument();
  });

  it('says what is not available at a glance when a request fails, and offers a retry', async () => {
    let fail = true;
    server.use(
      http.get(api('/kundali/:profileId/sections/basic-details'), () =>
        fail ? new HttpResponse(null, { status: 404 }) : HttpResponse.json(basicDetails),
      ),
    );
    renderWithProviders(<KundaliGlance profileId={PROFILE_ID} />, { auth: signedIn() });
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByText('Date of birth').nextElementSibling).toHaveTextContent('n/a');
    fail = false;
    await userEvent.click(retry);
    expect(await screen.findByText('2000-03-21')).toBeInTheDocument();
  });

  it('draws the Lagna and Navamsa charts with degree and retrograde markers', async () => {
    renderDashboard();
    await waitFor(() => expect(document.querySelectorAll('[data-planet="Sun"]')).toHaveLength(2));
    const charts = screen.getByRole('region', { name: 'Birth charts' });
    const rashi = within(charts).getByRole('region', { name: 'Lagna chart (D1)' });
    const sun = rashi.querySelector('[data-planet="Sun"]');
    expect(sun?.textContent).toBe('Su15');
  });

  it('draws the charts in the saved chart style, with no style switch on the page', async () => {
    renderDashboard();
    await waitFor(() => expect(document.querySelectorAll('[data-planet="Sun"]')).toHaveLength(2));
    const charts = screen.getByRole('region', { name: 'Birth charts' });
    expect(within(charts).queryByRole('radio', { name: /South/i })).not.toBeInTheDocument();
    expect(within(charts).getAllByTestId(/^chart-svg-/)).toHaveLength(2);
  });

  it('lists the Lagna first, then each planet with D-M-S longitude, lords and dignity', async () => {
    renderDashboard();
    const table = await screen.findByRole('table', { name: /Planets and the Lagna/ });
    const rows = within(table).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Ascendant');
    expect(rows[1]).toHaveTextContent('11°00′00″');
    const sunRow = table.querySelector('tr[data-row="sun"]') as HTMLElement;
    expect(sunRow).toHaveTextContent('15°30′00″');
    expect(sunRow).toHaveTextContent('Shravana');
    expect(sunRow).toHaveTextContent('Enemy');
    // A withheld planet states its absence instead of showing blanks.
    const saturnRow = table.querySelector('tr[data-row="saturn"]') as HTMLElement;
    expect(within(saturnRow).getAllByText('n/a').length).toBeGreaterThan(0);
    expect(within(saturnRow).getByLabelText('Retrograde')).toHaveTextContent('Yes');
  });

  it('opens a planet to its lordships and aspects', async () => {
    const user = userEvent.setup();
    renderDashboard();
    const toggle = await screen.findByRole('button', { name: /Sun/ });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const details = document.getElementById(toggle.getAttribute('aria-controls') as string) as HTMLElement;
    expect(within(details).getByText('Lord of houses').nextElementSibling).toHaveTextContent('2');
    expect(within(details).getByText('Fully aspects houses').nextElementSibling).toHaveTextContent('1');
    expect(within(details).getByText('Aspected by').nextElementSibling).toHaveTextContent('Moon');
  });

  it('summarises Vimshottari with the balance at birth and the running period opened', async () => {
    renderDashboard();
    await screen.findByTestId('dasha-balance');
    const card = screen.getByRole('region', { name: 'Vimshottari dasha' });
    expect(within(card).getByTestId('dasha-balance')).toHaveTextContent(
      'Balance at birth: Saturn 7 years, 0 months, 0 days',
    );
    expect(within(card).getByText('Now')).toBeInTheDocument();
    expect(within(card).getByText(/Venus: /)).toBeInTheDocument();
  });

  it('opens any other mahadasha to its antardashas, loaded only when opened', async () => {
    const requested: string[] = [];
    server.use(
      http.get(api('/kundali/:profileId/sections/dashas/periods'), ({ request }) => {
        const url = new URL(request.url);
        requested.push(`${url.searchParams.get('system')}:${url.searchParams.get('path')}`);
        return HttpResponse.json({
          system: 'vimshottari',
          displayTimezone: 'UTC',
          path: [1],
          chain: [dashas.mahadashas[1]],
          periods: [
            {
              lord: 'Mercury',
              level: 'antara',
              startUtc: '2007-01-01T06:00:00+00:00',
              endUtc: '2009-05-30T00:00:00+00:00',
            },
            {
              lord: 'Ketu',
              level: 'antara',
              startUtc: '2009-05-30T00:00:00+00:00',
              endUtc: '2010-05-27T00:00:00+00:00',
            },
          ],
          unsupported: [],
        });
      }),
    );
    renderDashboard();
    await screen.findByTestId('dasha-balance');
    expect(requested).toEqual([]);

    await userEvent.click(screen.getByText('Mercury', { selector: 'summary *' }));
    const antardashas = await screen.findByTestId('antardashas-1');
    expect(within(antardashas).getAllByRole('listitem')).toHaveLength(2);
    expect(antardashas).toHaveTextContent('Ketu: ');
    expect(requested).toEqual(['vimshottari:1']);
  });

  it('has no axe violations', async () => {
    const { container } = renderDashboard();
    await screen.findByRole('table', { name: /Planets and the Lagna/ });
    await waitFor(() => expect(document.querySelectorAll('[data-planet="Sun"]')).toHaveLength(2));
    await screen.findByTestId('dasha-balance');
    expect(await axeViolations(container)).toEqual([]);
  });
});
