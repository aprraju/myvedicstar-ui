import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import { createInMemoryAuthClient } from '../../shared/auth';
import { AppText } from '../../shared/components';
import { apiRequests, atInstant, renderApp, storeLocation } from '../../test/render';
import { CalendarScreen } from './CalendarScreen';

const auth = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Test User' } });
const months = () =>
  apiRequests.map((url) => url.pathname).filter((path) => path.includes('/panchang/month/'));

describe('Panchang calendar', () => {
  beforeEach(() => atInstant('2026-10-06T10:00:00-05:00'));

  it('shows the month with Tithi, rating and festivals, and the full details of today', async () => {
    await storeLocation();
    await renderApp({ index: CalendarScreen }, { auth: auth() });
    expect(await screen.findByRole('header', { name: 'October 2026' })).toBeTruthy();
    const today = await screen.findByRole('button', {
      name: /^Tuesday, October 6, .*Favorable.*Ekadashi, today$/,
    });
    expect(today.props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole('header', { name: 'Tuesday, October 6' })).toBeTruthy();
    expect(screen.getByText('October 6 Panchang')).toBeTruthy();
    expect(screen.getByText('Auspicious times on October 6')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Times to avoid on October 6' })).toBeTruthy();
  });

  it('opens the tapped day, and steps by day across a month boundary', async () => {
    await storeLocation();
    await renderApp({ index: CalendarScreen }, { auth: auth() });
    await fireEvent.press(await screen.findByRole('button', { name: /^Thursday, October 1,/ }));
    expect(await screen.findByText('October 1 Panchang')).toBeTruthy();
    // Wording about "today" is only for today.
    expect(screen.queryByText('No more recommended times today')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Previous day' }));
    expect(await screen.findByText('September 30 Panchang')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'September 2026' })).toBeTruthy();
    expect(months()).toEqual(['/api/v1/panchang/month/2026/10', '/api/v1/panchang/month/2026/9']);
  });

  it('changes month and returns to today', async () => {
    await storeLocation();
    await renderApp({ index: CalendarScreen }, { auth: auth() });
    await screen.findByText('October 6 Panchang');
    await fireEvent.press(screen.getByRole('button', { name: 'Next month' }));
    expect(await screen.findByRole('header', { name: 'November 2026' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Today' }));
    expect(await screen.findByText('October 6 Panchang')).toBeTruthy();
  });

  it('places the month and the day side by side on a wide window', async () => {
    jest
      .spyOn(ReactNative, 'useWindowDimensions')
      .mockReturnValue({ width: 1100, height: 800, scale: 2, fontScale: 1 });
    await storeLocation();
    await renderApp({ index: CalendarScreen }, { auth: auth() });
    expect(await screen.findByText('October 6 Panchang')).toBeTruthy();
  });

  it('explains a failure and retries', async () => {
    let fail = true;
    await storeLocation();
    await renderApp(
      { index: CalendarScreen },
      {
        auth: auth(),
        fetchOverride: (url) =>
          fail && url.pathname.includes('/panchang/month/')
            ? { status: 500, body: { title: 'x', status: 500 } }
            : undefined,
      },
    );
    expect(await screen.findByText("We couldn't load this month's Panchang.")).toBeTruthy();
    fail = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('October 6 Panchang')).toBeTruthy();
  });

  it('asks visitors to sign in without calling the API', async () => {
    await storeLocation();
    await renderApp({ index: CalendarScreen, login: () => <AppText>Login screen</AppText> });
    await fireEvent.press(await screen.findByRole('button', { name: 'Login' }));
    expect(await screen.findByText('Login screen')).toBeTruthy();
    await waitFor(() => expect(months()).toEqual([]));
  });
});
