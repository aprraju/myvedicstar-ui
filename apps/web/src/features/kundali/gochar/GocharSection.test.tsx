import { transitChart } from '@myvedicstar/kundali-model/derived-charts';
import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../../shared/auth';
import { axeViolations } from '../../../test/axe';
import { TEST_API_BASE_URL } from '../../../test/msw/handlers';
import { server } from '../../../test/msw/server';
import { renderWithProviders } from '../../../test/render';
import { GocharSection } from './GocharSection';

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });

/** A synthetic gochar payload: two grahas, with and without bindus. */
const gochar = {
  at: '2026-12-22T06:00:00+00:00',
  displayTimezone: 'Asia/Kolkata',
  rulesVersion: 'gochar-2',
  natalLagnaSign: 'Pisces',
  natalMoonSign: 'Libra',
  grahas: [
    {
      graha: 'Jupiter',
      sign: 'Taurus',
      longitude: 45.5,
      nakshatra: 'Rohini',
      pada: 2,
      isRetrograde: true,
      houseFromLagna: 3,
      houseFromMoon: 8,
      savBindus: 31,
      bavBindus: 5,
    },
    {
      graha: 'Rahu',
      sign: 'Aquarius',
      longitude: 320.25,
      nakshatra: 'Purva Bhadrapada',
      pada: 1,
      isRetrograde: true,
      houseFromLagna: 12,
      houseFromMoon: 5,
      savBindus: 24,
    },
  ],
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

const handlers = () =>
  server.use(
    http.get(api(`/kundali/${PROFILE_ID}/sections/gochar`), () => HttpResponse.json(gochar)),
    http.get(api(`/kundali/${PROFILE_ID}/sections/charts`), () =>
      HttpResponse.json({
        divisional: 'D1',
        method: 'parashara',
        houses: [],
        precision: { status: 'computed' },
      }),
    ),
  );

describe('Gochar — transits against the birth chart', () => {
  it('lists each graha with its nakshatra, houses from Lagna and Moon, and bindus', async () => {
    handlers();
    renderWithProviders(<GocharSection profileId={PROFILE_ID} />, { auth: signedIn() });

    const jupiter = await screen.findByTestId('gochar-row-Jupiter');
    expect(jupiter).toHaveTextContent('Taurus');
    expect(jupiter).toHaveTextContent('15°30′');
    expect(jupiter).toHaveTextContent('Rohini (2)');
    expect(jupiter).toHaveTextContent('Retrograde');
    expect(
      within(jupiter)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Taurus', '15°30′', 'Rohini (2)', 'Retrograde', '3', '8', '31', '5']);
    // The nodes have no Bhinnashtakavarga of their own: an absent value is a dash, never a zero.
    expect(within(screen.getByTestId('gochar-row-Rahu')).getAllByRole('cell')[7]).toHaveTextContent('—');
  });

  it('states Tarabala and Chandrabala for the transit Moon', async () => {
    handlers();
    renderWithProviders(<GocharSection profileId={PROFILE_ID} />, { auth: signedIn() });

    expect(await screen.findByTestId('gochar-tara')).toHaveTextContent('6 · Sadhana');
    expect(screen.getByTestId('gochar-tara')).toHaveTextContent('Favourable');
    expect(screen.getByTestId('gochar-chandrabala')).toHaveTextContent('House 8 from the birth Moon');
    expect(screen.getByTestId('gochar-chandrabala')).toHaveTextContent('Unfavourable');
  });

  it('draws the transit chart from the natal Lagna with each graha in the sign it transits', () => {
    const chart = transitChart(gochar as Parameters<typeof transitChart>[0]);
    expect(chart.ascendantSign).toBe('Pisces');
    expect(chart.houses).toHaveLength(12);
    expect(chart.houses[1]?.placements.map((placement) => placement.planet)).toEqual(['Jupiter']);
  });

  it('has no axe violations', async () => {
    handlers();
    const { container } = renderWithProviders(<GocharSection profileId={PROFILE_ID} />, {
      auth: signedIn(),
    });
    await screen.findByTestId('gochar-table');
    expect(await axeViolations(container)).toEqual([]);
  });
});
