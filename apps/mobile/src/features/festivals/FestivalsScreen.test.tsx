import { fireEvent, screen } from '@testing-library/react-native';

import { createInMemoryAuthClient } from '../../shared/auth';
import { apiRequests, atInstant, renderApp, storeLocation } from '../../test/render';
import { FestivalsScreen } from './FestivalsScreen';

const auth = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Test User' } });

describe('Festivals', () => {
  beforeEach(() => atInstant('2026-10-01T10:00:00-05:00'));

  it('highlights the next event, groups the rest by month and reveals the timing', async () => {
    await storeLocation();
    await renderApp({ index: FestivalsScreen }, { auth: auth() });
    expect(await screen.findByText('Coming up next')).toBeTruthy();
    expect(screen.getByText('October 2026')).toBeTruthy();
    expect(screen.getAllByText(/Ekadashi$/).length).toBeGreaterThan(1);
    expect(screen.queryByText(/^Observed at/)).toBeNull();
    await fireEvent.press(
      screen.getByRole('button', { name: 'View observance details: Vijayadashami (Dasara)' }),
    );
    expect(await screen.findByText(/^Observed at/)).toBeTruthy();
  });

  it('filters by category and requests the chosen range', async () => {
    await storeLocation();
    await renderApp({ index: FestivalsScreen }, { auth: auth() });
    await screen.findByText('Coming up next');
    await fireEvent.press(screen.getByRole('radio', { name: 'Festivals' }));
    expect(screen.queryByText(/Pradosham/)).toBeNull();
    expect(screen.getAllByText(/Vijayadashami/).length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('radio', { name: '90 days' }));
    await screen.findByText('Coming up next');
    expect(
      apiRequests
        .filter((url) => url.pathname.endsWith('/festivals/upcoming'))
        .map((url) => url.searchParams.get('days')),
    ).toEqual(['30', '90']);
  });

  it('asks visitors to sign in, and signed-in users without a location to choose one', async () => {
    const visitor = await renderApp({ index: FestivalsScreen });
    expect(await screen.findByText('Please sign in to continue.')).toBeTruthy();
    await visitor.unmount();
    await renderApp({ index: FestivalsScreen }, { auth: auth() });
    expect(await screen.findByRole('button', { name: 'Choose location' })).toBeTruthy();
  });
});
