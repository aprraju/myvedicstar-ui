import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CITY_NAMES } from '../../shared/routing/served-routes';
import { atInstant } from '../../test/location-fixtures';
import { server } from '../../test/msw/server';
import { renderRoute } from '../../test/render';
import { cityFor, HOME_CITIES } from './cities';

const files = import.meta.glob<{ timeZone: string; days: { date: string; auspiciousPeriods: unknown[] }[] }>(
  './panchang-data/*.*.json',
  { import: 'default' },
);
const WINTER = Date.parse('2026-12-26T18:00:00Z');
const SUMMER = Date.parse('2027-07-01T18:00:00Z');

describe('cityFor', () => {
  it.each([
    ['America/New_York', WINTER, 'new-york'],
    ['America/Toronto', WINTER, 'new-york'],
    ['America/Chicago', WINTER, 'dallas'],
    ['America/Denver', WINTER, 'denver'],
    ['America/Los_Angeles', WINTER, 'los-angeles'],
    // Arizona has no summer time: its clock follows Denver in winter and Los Angeles in summer.
    ['America/Phoenix', WINTER, 'denver'],
    ['America/Phoenix', SUMMER, 'los-angeles'],
    ['Asia/Calcutta', WINTER, 'hyderabad'],
    ['Asia/Dubai', WINTER, 'hyderabad'],
    ['Europe/London', WINTER, 'hyderabad'],
    ['Europe/London', SUMMER, 'hyderabad'],
    // The hour in which Chicago's clock equals New York's, because only New York has gone back to winter time.
    ['America/Chicago', Date.parse('2027-11-07T06:30:00Z'), 'dallas'],
    ['Etc/Unknown', WINTER, 'new-york'],
    ['UTC', WINTER, 'new-york'],
    ['America/Nowhere', WINTER, 'new-york'],
  ])('%s', (timeZone, now, id) => {
    expect(cityFor({ timeZone }, now).id).toBe(id);
  });

  it('takes the nearest city with the same clock when the place is known', () => {
    const pune = { timeZone: 'Asia/Kolkata', latitude: 18.52, longitude: 73.86 };
    expect(cityFor(pune, WINTER).id).toBe('mumbai');
  });
});

describe('the data files', () => {
  it('hold every day once, for every city, to the same last day', async () => {
    const lengths = await Promise.all(
      HOME_CITIES.map(async (city) => {
        const own = Object.keys(files)
          .filter((file) => file.startsWith(`./panchang-data/${city.id}.`))
          .sort();
        const months = await Promise.all(own.map((file) => files[file]!()));
        expect(new Set(months.map(({ timeZone }) => timeZone))).toEqual(new Set([city.timeZone]));
        const days = months.flatMap((month) => month.days);
        days.forEach((day, index) => {
          if (index > 0)
            expect(Date.parse(day.date) - Date.parse(days[index - 1]!.date), day.date).toBe(86_400_000);
          expect(day.auspiciousPeriods.length, day.date).toBeGreaterThan(0);
        });
        return `${days[0]!.date} ${days.at(-1)!.date}`;
      }),
    );
    expect(new Set(lengths).size).toBe(1);
  });
});

describe('a city page', () => {
  it('exists for every city, under its own name', () => {
    expect(Object.entries(CITY_NAMES)).toEqual(HOME_CITIES.map(({ id, name }) => [id, name]));
  });

  it('shows the times to avoid, the good times and the Panchang of its own city', async () => {
    await atInstant('2026-12-26T18:00:00Z');
    window.localStorage.setItem('mvs.home-city', '"mumbai"');
    renderRoute('/panchang-today/dallas');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Panchang Today in Dallas' }),
    ).toBeInTheDocument();
    const avoid = await screen.findByRole('region', { name: 'Times to avoid on December 26' });
    expect(within(avoid).getByText('Rahu Kalam')).toBeInTheDocument();
    expect(within(avoid).getByText(/09:57 AM – 11:12 AM/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Auspicious times on December 26' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'City' })).not.toBeInTheDocument();
    const others = screen.getByRole('navigation', { name: 'Panchang in other cities' });
    expect(within(others).getAllByRole('link')).toHaveLength(7);
  });
});

describe('home page tiles', () => {
  afterEach(() => vi.restoreAllMocks());

  it("show today's times for the chosen city, and remember the choice", async () => {
    await atInstant('2026-12-26T18:00:00Z');
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    const { unmount } = renderRoute('/');
    const tiles = await screen.findByRole('region', { name: "Today's Panchang and auspicious times" });
    await user.selectOptions(within(tiles).getByRole('combobox', { name: 'City' }), 'Dallas (Central)');

    const good = await within(tiles).findByRole('region', { name: 'Auspicious times on December 26' });
    expect(within(good).getByText('Abhijit Muhurta')).toBeInTheDocument();
    expect(within(good).getByText(/12:07 PM – 12:47 PM/)).toBeInTheDocument();
    const panchang = within(tiles).getByRole('region', { name: 'December 26 Panchang' });
    expect(within(panchang).getByText('Krishna Paksha')).toBeInTheDocument();
    expect(within(panchang).getByText('Next sunrise 07:28 AM')).toBeInTheDocument();

    // In India it is still the 26th, and a good time that a time to avoid overlaps says so.
    await user.selectOptions(within(tiles).getByRole('combobox', { name: 'City' }), 'Hyderabad');
    expect(await within(tiles).findByText(/Overlaps with Yamagandam/)).toBeInTheDocument();
    unmount();

    renderRoute('/');
    expect(await screen.findByRole('combobox', { name: 'City' })).toHaveValue('hyderabad');
  });

  it('show the Tithi of the day before until sunrise', async () => {
    // 3:00 AM on December 27 in Dallas: Krishna Panchami only starts at 5:42 AM.
    await atInstant('2026-12-27T09:00:00Z');
    window.localStorage.setItem('mvs.home-city', '"dallas"');
    renderRoute('/');
    const panchang = await screen.findByRole('region', { name: 'December 27 Panchang' });
    expect(within(panchang).getByText('Krishna Chaturthi')).toBeInTheDocument();
    expect(within(panchang).getByText('until 05:42 AM · then Krishna Panchami')).toBeInTheDocument();
  });

  it('name what follows before sunrise when it only starts after sunrise', async () => {
    await atInstant('2026-12-26T09:00:00Z');
    window.localStorage.setItem('mvs.home-city', '"dallas"');
    renderRoute('/');
    const panchang = await screen.findByRole('region', { name: 'December 26 Panchang' });
    expect(within(panchang).getByText('until 08:34 AM · then Krishna Chaturthi')).toBeInTheDocument();
  });

  it('keep the page and the city list when a file cannot be loaded, and try again', async () => {
    await atInstant('2026-12-26T18:00:00Z');
    window.localStorage.setItem('mvs.home-city', '"mumbai"');
    server.use(http.get(/mumbai/, () => HttpResponse.error(), { once: true }));
    renderRoute('/');
    expect(await screen.findByText(/couldn’t load these times/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'City' })).toHaveValue('mumbai');
    screen.getByRole('button', { name: 'Try again' }).click();
    expect(await screen.findByRole('region', { name: 'December 26 Panchang' })).toBeInTheDocument();
  });

  it('do not take the page down when the browser does not know its time zone', async () => {
    await atInstant('2026-12-26T18:00:00Z');
    const resolved = Intl.DateTimeFormat.prototype.resolvedOptions;
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (
      this: Intl.DateTimeFormat,
    ) {
      return { ...resolved.call(this), timeZone: 'Etc/Unknown' };
    });
    renderRoute('/');
    expect(await screen.findByRole('combobox', { name: 'City' })).toHaveValue('new-york');
  });

  it('are left out after the last day of the data', async () => {
    await atInstant('2031-01-01T18:00:00Z');
    renderRoute('/');
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('combobox', { name: 'City' })).not.toBeInTheDocument());
  });
});
