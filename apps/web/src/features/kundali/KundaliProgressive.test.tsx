import type { VedicProfileSummary } from '@myvedicstar/contracts';
import { act, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../shared/auth';
import { TEST_API_BASE_URL } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderRoute } from '../../test/render';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;
const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const profile: VedicProfileSummary = {
  id: PROFILE_ID,
  name: 'Asha',
  relationship: 'Self',
  customRelationship: null,
  revision: 1,
};

/** Resolves once every name in `names` is in `events`; a safety timeout keeps a regression from hanging the test. */
const seen = (events: readonly string[], names: readonly string[]) =>
  new Promise<void>((resolve) => {
    const started = Date.now();
    const poll = () => {
      if (names.every((name) => events.includes(name)) || Date.now() - started > 3000) resolve();
      else setTimeout(poll, 5);
    };
    poll();
  });

/** Records the start of every Kundali request; each section answers "not found", which is all these tests need. */
const recordSections = (events: string[]) =>
  http.get(api('/kundali/:profileId/*'), ({ request }) => {
    const url = new URL(request.url);
    const section = url.pathname.split('/').at(-1) ?? '';
    events.push(
      `${section}${url.searchParams.has('divisional') ? `:D${url.searchParams.get('divisional')}` : ''}`,
    );
    return HttpResponse.json(null, { status: 404 });
  });

describe('Kundali — progressive loading (500 ms page budget)', () => {
  it("requests the linked profile's sections alongside the profile list, not after it", async () => {
    const events: string[] = [];
    const sections = ['overview', 'planets', 'charts:D1', 'bala', 'yogas', 'dashas'];
    server.use(
      http.get(api('/kundali/capabilities'), () => HttpResponse.json(null, { status: 503 })),
      recordSections(events),
      http.get(api('/vedic-profiles'), async () => {
        events.push('list:start');
        // The list answers only once the section requests are out: parallel, not serial.
        await seen(events, sections);
        events.push('list:end');
        return HttpResponse.json([profile]);
      }),
    );
    renderRoute(`/kundali?profile=${PROFILE_ID}`, {
      auth: createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } }),
    });

    expect(await screen.findByRole('heading', { name: 'Kundali for Asha' })).toBeInTheDocument();
    for (const section of sections) {
      expect(events.indexOf(section), section).toBeGreaterThanOrEqual(0);
      expect(events.indexOf(section), section).toBeLessThan(events.indexOf('list:end'));
    }
  });

  it('requests the default Rashi chart while the capability boundary is still loading', async () => {
    const events: string[] = [];
    server.use(
      http.get(api('/kundali/capabilities'), async () => {
        events.push('capabilities:start');
        await seen(events, ['charts:D1']);
        events.push('capabilities:end');
        return HttpResponse.json(null, { status: 503 });
      }),
      recordSections(events),
      http.get(api('/vedic-profiles'), () => HttpResponse.json([profile])),
    );
    // The Charts page is the one that waits on the capability boundary.
    renderRoute(`/kundali?profile=${PROFILE_ID}&view=charts`, {
      auth: createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } }),
    });

    expect(await screen.findByRole('heading', { name: 'Kundali for Asha' })).toBeInTheDocument();
    await seen(events, ['capabilities:end']);
    expect(events.indexOf('charts:D1')).toBeGreaterThanOrEqual(0);
    expect(events.indexOf('charts:D1')).toBeLessThan(events.indexOf('capabilities:end'));
  });

  it('never shows the sections for an id the list does not confirm', async () => {
    const events: string[] = [];
    server.use(
      http.get(api('/kundali/capabilities'), () => HttpResponse.json(null, { status: 503 })),
      recordSections(events),
      http.get(api('/vedic-profiles'), () => HttpResponse.json([profile])),
    );
    const FOREIGN_ID = '99999999-9999-4999-8999-999999999999';
    renderRoute(`/kundali?profile=${FOREIGN_ID}`, {
      auth: createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } }),
    });

    expect(await screen.findByRole('heading', { name: /not available/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /^Kundali for/ })).not.toBeInTheDocument();
  });

  it('shows the profile list it already has on a revisit while confirming it in the background', async () => {
    const events: string[] = [];
    server.use(
      http.get(api('/kundali/capabilities'), () => HttpResponse.json(null, { status: 503 })),
      recordSections(events),
      http.get(api('/vedic-profiles'), () => HttpResponse.json([profile])),
    );
    const { router } = renderRoute(`/kundali?profile=${PROFILE_ID}`, {
      auth: createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } }),
    });
    expect(await screen.findByRole('heading', { name: 'Kundali for Asha' })).toBeInTheDocument();

    await act(() => router.navigate('/help'));
    // The list now never answers: the revisit must not wait for it.
    let asked = 0;
    server.use(
      http.get(api('/vedic-profiles'), () => {
        asked += 1;
        return new Promise<never>(() => undefined);
      }),
    );
    await act(() => router.navigate(`/kundali?profile=${PROFILE_ID}`));
    expect(await screen.findByRole('heading', { name: 'Kundali for Asha' })).toBeInTheDocument();
    await waitFor(() => expect(asked).toBe(1));
  });
});
