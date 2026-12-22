import { queryKeys } from '@myvedicstar/api-client';
import { chartStyleValues } from '@myvedicstar/contracts';
import { scopedKey } from '@myvedicstar/query-cache';
import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type AuthClient, createInMemoryAuthClient } from '../auth/auth-client';
import { installSessionQuerySnapshot } from './session-query-snapshot';

const KEY = 'mvs.query.session';
const CHART_STYLE = chartStyleValues[0];
const settings = {
  defaultTradition: 'telugu',
  defaultLocationId: null,
  revision: 3,
  defaultLocation: null,
  chartStyle: CHART_STYLE,
  ayanamsa: 'lahiri',
};
const traditions = { language: 'en', traditions: [{ key: 'telugu', name: 'Telugu', description: null }] };

function signedIn(id = 'user-a'): AuthClient {
  return createInMemoryAuthClient({ user: { id } });
}

function stored() {
  const raw = window.sessionStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as { owner: string; state: { queries: { queryKey: unknown[] }[] } }) : null;
}

describe('session query snapshot', () => {
  const stops: (() => void)[] = [];
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    stops.splice(0).forEach((stop) => stop());
    vi.useRealTimers();
  });

  function install(client: QueryClient, auth: AuthClient) {
    stops.push(installSessionQuerySnapshot(client, auth, window.sessionStorage));
  }

  it("writes only the signed-in account's reference data, to sessionStorage", async () => {
    const client = new QueryClient();
    install(client, signedIn());
    client.setQueryData(['auth', 'settings', 'user-a'], settings);
    client.setQueryData(['auth', 'settings', 'user-b'], settings);
    client.setQueryData(['kundali', 'overview', 'user-a', 'p1'], { secret: true });
    client.setQueryData(['vedic-profiles', 'user-a'], [{ birth: '2000-01-01' }]);
    await vi.advanceTimersByTimeAsync(1000);
    const snapshot = stored();
    expect(snapshot?.owner).toBe('user-a');
    expect(snapshot?.state.queries.map((query) => query.queryKey)).toEqual([['auth', 'settings', 'user-a']]);
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it('restores valid entries as stale data before the first render, for the same account', async () => {
    const first = new QueryClient();
    install(first, signedIn());
    const traditionsKey = scopedKey(queryKeys.traditions.list('en'), 'user-a');
    first.setQueryData(traditionsKey, traditions);
    first.setQueryData(['auth', 'settings', 'user-a'], settings);
    await vi.advanceTimersByTimeAsync(1000);
    stops.splice(0).forEach((stop) => stop());

    const reloaded = new QueryClient();
    install(reloaded, signedIn());
    expect(reloaded.getQueryData(['auth', 'settings', 'user-a'])).toEqual(settings);
    expect(reloaded.getQueryData(traditionsKey)).toEqual(traditions);
    // Stale-while-revalidate: a page that uses it refetches in the background.
    expect(reloaded.getQueryState(['auth', 'settings', 'user-a'])?.isInvalidated).toBe(true);
  });

  it('drops a restored account that is not the one signed in, and clears storage when signed out', async () => {
    const first = new QueryClient();
    install(first, signedIn('user-a'));
    first.setQueryData(['auth', 'settings', 'user-a'], settings);
    await vi.advanceTimersByTimeAsync(1000);
    stops.splice(0).forEach((stop) => stop());

    const other = new QueryClient();
    install(other, createInMemoryAuthClient({ user: null }));
    await vi.advanceTimersByTimeAsync(0);
    expect(other.getQueryData(['auth', 'settings', 'user-a'])).toBeUndefined();
    expect(stored()).toBeNull();
  });

  it('keeps the snapshot while the session is still being restored, and clears it on sign-out', async () => {
    const auth = signedIn();
    const client = new QueryClient();
    install(client, auth);
    client.setQueryData(['auth', 'settings', 'user-a'], settings);
    await vi.advanceTimersByTimeAsync(1000);
    expect(stored()).not.toBeNull();
    await auth.signOut();
    expect(stored()).toBeNull();
  });

  it('ignores tampered, expired or invalid snapshots', () => {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({
        v: 1,
        owner: 'user-a',
        savedAt: Date.now(),
        state: {
          mutations: [],
          queries: [
            {
              queryKey: ['auth', 'settings', 'user-a'],
              queryHash: 'x',
              state: { status: 'success', data: { defaultTradition: 42 }, dataUpdatedAt: Date.now() },
            },
          ],
        },
      }),
    );
    const client = new QueryClient();
    install(client, signedIn());
    expect(client.getQueryData(['auth', 'settings', 'user-a'])).toBeUndefined();

    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ v: 1, owner: 'user-a', savedAt: 0, state: { queries: [] } }),
    );
    const expired = new QueryClient();
    install(expired, signedIn());
    expect(window.sessionStorage.getItem(KEY)).toBeNull();
  });
});
