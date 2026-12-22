import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../shared/auth';
import { storeSelectedLocation } from '../../test/location-fixtures';
import { apiRequests, scenarios, TEST_API_BASE_URL } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderRoute, renderWithProviders } from '../../test/render';
import { TraditionSelector } from './TraditionSelector';

describe('TraditionSelector', () => {
  it('waits for login before requesting the protected traditions catalog', async () => {
    const auth = createInMemoryAuthClient();
    renderWithProviders(<TraditionSelector />, { auth });
    expect(apiRequests.some((url) => url.pathname.endsWith('/traditions'))).toBe(false);
    await act(() => auth.signIn({ returnTo: '/help', intent: 'login' }));
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(8));
    expect(apiRequests.some((url) => url.pathname.endsWith('/traditions'))).toBe(true);
  });

  it('lists the traditions offered by the backend and defaults to configuration', async () => {
    renderWithProviders(<TraditionSelector showHint />, {
      auth: createInMemoryAuthClient({ user: { id: 'u1' } }),
    });
    const select = screen.getByRole('combobox', { name: 'Tradition' });
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(8));
    expect(select).toHaveValue('all');
    expect(screen.getByRole('option', { name: 'Telugu' })).toBeInTheDocument();
    expect(select).toHaveAccessibleDescription(/doesn’t depend on where you are/);
  });

  it('keeps signed-in choices temporary until Settings is saved', async () => {
    renderWithProviders(<TraditionSelector />, { auth: createInMemoryAuthClient({ user: { id: 'u1' } }) });
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(8));
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Tradition' }), 'tamil');
    expect(screen.getByRole('combobox', { name: 'Tradition' })).toHaveValue('tamil');
    expect(window.localStorage.getItem('mvs.tradition')).toBeNull();
    expect(apiRequests.some((url) => url.pathname.endsWith('/settings') && url.search)).toBe(false);
  });

  it('keeps working when the list cannot be loaded', async () => {
    server.use(scenarios.serverError('/traditions'));
    window.localStorage.setItem('mvs.tradition', '"telugu"');
    renderWithProviders(<TraditionSelector />, { auth: createInMemoryAuthClient({ user: { id: 'u1' } }) });
    expect(await screen.findByText('Traditions are unavailable right now.')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Tradition' })).toHaveValue('telugu');
  });

  it('reloads the Panchang when the tradition changes, independent of location', async () => {
    // The selector is not shown on the public home page: choose on another page, then open Home (the Panchang page).
    storeSelectedLocation();
    renderRoute('/help', { auth: createInMemoryAuthClient({ user: { id: 'u1' } }) });
    const select = await screen.findByRole('combobox', { name: 'Tradition' });
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(8));
    await userEvent.selectOptions(select, 'north-indian');
    await userEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: 'Home' }));

    const month = (u: URL) => /\/panchang\/month\//.test(u.pathname);
    await waitFor(() =>
      expect(apiRequests.some((u) => month(u) && u.searchParams.get('tradition') === 'north-indian')).toBe(
        true,
      ),
    );
    const last = apiRequests.filter(month).at(-1)!;
    expect(last.searchParams.get('latitude')).toBe('30.27');
  });

  it('on a refresh, requests with the account default tradition it had last time, before settings answer', async () => {
    const settingsUrl = `${TEST_API_BASE_URL}/api/v1/settings`;
    server.use(
      http.get(settingsUrl, () =>
        HttpResponse.json({
          defaultTradition: 'tamil',
          defaultLocationId: null,
          defaultLocation: null,
          revision: 1,
          chartStyle: 'south-indian',
          ayanamsa: 'lahiri',
        }),
      ),
    );
    storeSelectedLocation();
    const auth = () => createInMemoryAuthClient({ user: { id: 'u1' } });
    const first = renderRoute('/calendar', { auth: auth() });
    await waitFor(() =>
      expect(apiRequests.some((url) => url.searchParams.get('tradition') === 'tamil')).toBe(true),
    );
    first.unmount();

    server.use(http.get(settingsUrl, () => new Promise<never>(() => undefined)));
    apiRequests.length = 0;
    renderRoute('/calendar', { auth: auth() });
    await waitFor(() =>
      expect(apiRequests.some((url) => url.pathname.includes('/panchang/month/'))).toBe(true),
    );
    expect(
      apiRequests
        .filter((url) => url.pathname.includes('/panchang/'))
        .every((url) => url.searchParams.get('tradition') === 'tamil'),
    ).toBe(true);
  });
});
