import { buildPanchangMonth, fixtures } from '@myvedicstar/testing';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../shared/auth';
import { atInstant, storeSelectedLocation } from '../../test/location-fixtures';
import { apiRequests, TEST_API_BASE_URL } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderRoute } from '../../test/render';

const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1' } });
const { austinTelugu } = fixtures.panchang;
const dayRequests = () =>
  apiRequests.map(({ pathname }) => pathname).filter((path) => /\/panchang\/\d{4}-\d{2}-\d{2}$/.test(path));
/** The page banner: its line with the Paksha, the Tithi and the place. */
const banner = async (tithi: string) => {
  const names = await screen.findAllByText(tithi);
  return names.map((name) => name.parentElement).find((line) => line?.textContent?.includes('Austin'));
};

/**
 * Austin, 3:00 AM. In the synthetic months (buildPanchangMonth) each day's first Tithi starts at 6:40 AM and the
 * sun rises at 7:23 AM, so the Tithi in force is still the first one of the day before, until 4:25 AM.
 */
describe('Before sunrise', () => {
  beforeEach(() => {
    storeSelectedLocation();
    server.use(
      http.get(`${TEST_API_BASE_URL}/api/v1/panchang/:date`, ({ request, params }) => {
        const date = String(params.date);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
        apiRequests.push(new URL(request.url));
        const [year, month] = date.split('-').map(Number) as [number, number];
        const response = buildPanchangMonth(austinTelugu, year, month);
        return HttpResponse.json({ ...response, days: response.days.filter((day) => day.date === date) });
      }),
    );
  });

  it('the calendar shows the limbs of the day before, already loaded with the month', async () => {
    await atInstant('2026-09-29T03:00:00-05:00');
    renderRoute('/calendar', { auth: signedIn() });
    const panchang = await screen.findByRole('region', { name: 'September 29 Panchang' });
    await waitFor(() => expect(panchang).toHaveTextContent('Shukla Ashtami'));
    expect(within(panchang).getByText('until 04:25 AM · then Shukla Navami')).toBeInTheDocument();
    expect(await banner('Shukla Ashtami')).toBeTruthy();
    expect(dayRequests()).toEqual([]);
    // The calendar's own tile keeps the Tithi at sunrise.
    expect(screen.getByRole('button', { name: /^Tuesday, September 29,/ })).toHaveAccessibleName(
      /Shukla Navami/,
    );
  });

  it('the calendar loads the last day of the month before on the 1st', async () => {
    await atInstant('2026-10-01T03:00:00-05:00');
    renderRoute('/calendar', { auth: signedIn() });
    const panchang = await screen.findByRole('region', { name: 'October 1 Panchang' });
    await waitFor(() => expect(panchang).toHaveTextContent('Shukla Dashami'));
    expect(dayRequests()).toEqual(['/api/v1/panchang/2026-09-30']);
  });

  it('a limb that has not started is left out when the day before cannot be loaded', async () => {
    server.use(
      http.get(`${TEST_API_BASE_URL}/api/v1/panchang/2026-09-30`, () =>
        HttpResponse.json({ title: 'Bad request' }, { status: 400 }),
      ),
    );
    await atInstant('2026-10-01T03:00:00-05:00');
    renderRoute('/calendar', { auth: signedIn() });
    const panchang = await screen.findByRole('region', { name: 'October 1 Panchang' });
    // The Nakshatra started the evening before; the Tithi only starts at 6:40 AM.
    expect(panchang).toHaveTextContent('Bharani');
    expect(panchang).not.toHaveTextContent('Shukla Ekadashi');
  });

  it('Upcoming Events shows the Tithi of the day before', async () => {
    await atInstant('2026-09-29T03:00:00-05:00');
    renderRoute('/festivals', { auth: signedIn() });
    expect(await banner('Shukla Ashtami')).toBeTruthy();
    expect(dayRequests()).toEqual(['/api/v1/panchang/2026-09-28']);
  });

  it('Find a Good Time shows the Tithi of the day before', async () => {
    await atInstant('2026-09-29T03:00:00-05:00');
    renderRoute('/good-time', { auth: signedIn() });
    expect(await banner('Shukla Ashtami')).toBeTruthy();
    expect(dayRequests()).toEqual([]);
  });

  it('after sunrise nothing more is requested', async () => {
    await atInstant('2026-10-01T10:00:00-05:00');
    renderRoute('/calendar', { auth: signedIn() });
    const panchang = await screen.findByRole('region', { name: 'October 1 Panchang' });
    expect(panchang).toHaveTextContent('Shukla Ekadashi');
    expect(dayRequests()).toEqual([]);
  });
});
