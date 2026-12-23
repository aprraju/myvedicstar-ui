import type { VedicProfileSummary } from '@myvedicstar/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../shared/auth';
import { TEST_API_BASE_URL } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderRoute } from '../../test/render';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;

/** Every Vedic Profiles endpoint requires a bearer token, so these tests run signed in. */
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });

const summary = (overrides: Partial<VedicProfileSummary> = {}): VedicProfileSummary => ({
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Asha',
  relationship: 'Self',
  customRelationship: null,
  revision: 1,
  ...overrides,
});

const SECOND_ID = '22222222-2222-4222-8222-222222222222';
const FOREIGN_ID = '99999999-9999-4999-8999-999999999999';

/**
 * The real route table at a URL. A bare <KundaliPage /> has no route context, so the profile id in the query string —
 * which is the whole point of KUN-01 — cannot be exercised; renderRoute gives the page its real router.
 */
const renderKundali = (url = '/kundali') => renderRoute(url, { auth: signedIn() });

/**
 * The Ashtakoota comparison is withdrawn from the page for now (owner decision 2026-12-22). An old link that still
 * carries the pair must not bring the picker back.
 */
describe('KundaliPage — profile comparison withdrawn', () => {
  it('renders no comparison picker, even for a link that names two owned profiles', async () => {
    server.use(
      http.get(api('/vedic-profiles'), () =>
        HttpResponse.json([summary(), summary({ id: SECOND_ID, name: 'Ravi', relationship: 'Son' })]),
      ),
    );
    renderKundali(`/kundali?compare=${summary().id}&against=${SECOND_ID}`);

    expect(await screen.findByRole('combobox', { name: /astro profile/i })).toBeInTheDocument();
    expect(screen.queryByTestId('compare-picker')).not.toBeInTheDocument();
    expect(screen.queryByText(/compare two astro profiles/i)).not.toBeInTheDocument();
  });
});

/**
 * Answers every section request the selected-profile body makes (yogas, ashtakavarga, transits, dashas) with the
 * server's "not available" answer. A test whose subject is the profile list must not depend on whether a section
 * request is still in flight when it ends: setup.ts listens with onUnhandledFrame: 'error', so an unanswered one fails
 * a test it has nothing to do with.
 */
const answerSectionsUnavailable = () =>
  server.use(
    http.get(api('/kundali/:profileId/sections/yogas'), () => HttpResponse.json(null, { status: 404 })),
    http.get(api('/kundali/:profileId/sections/ashtakavarga'), () =>
      HttpResponse.json(null, { status: 404 }),
    ),
    http.get(api('/kundali/:profileId/sections/transits'), () => HttpResponse.json(null, { status: 404 })),
    http.get(api('/kundali/:profileId/sections/dashas'), () => HttpResponse.json(null, { status: 404 })),
  );

describe('KundaliPage — shell', () => {
  it('renders the route shell with the Kundali title', async () => {
    server.use(http.get(api('/vedic-profiles'), () => HttpResponse.json([summary()])));
    renderKundali();

    // Plain "Kundali" while the list loads, then "Kundali for <name>" once a profile is chosen.
    expect(await screen.findByRole('heading', { level: 1, name: 'Kundali for Asha' })).toBeInTheDocument();
    // One title: the menu no longer repeats "Kundali for <name>".
    expect(screen.getAllByRole('heading', { name: /^Kundali for/ })).toHaveLength(1);
  });

  it('shows a loading status while the list request is in flight', async () => {
    server.use(http.get(api('/vedic-profiles'), () => new Promise(() => undefined)));
    renderKundali();

    // The router's lazy fallback also carries role="status"; wait for the page's own status text.
    expect(await screen.findByText('Loading profiles…')).toBeInTheDocument();
  });

  it('lists only the profiles the server returned in the selector', async () => {
    server.use(
      http.get(api('/vedic-profiles'), () =>
        HttpResponse.json([summary(), summary({ id: SECOND_ID, name: 'Ravi', relationship: 'Son' })]),
      ),
    );
    renderKundali();

    const select = await screen.findByLabelText('Astro Profile');
    // Exactly the two rows the server returned: the header chooser has no placeholder, it opens on the primary profile.
    await waitFor(() => expect(select.querySelectorAll('option')).toHaveLength(2));
    expect(within(select).getByRole('option', { name: 'Asha' })).toBeInTheDocument();
    expect(within(select).getByRole('option', { name: 'Ravi' })).toBeInTheDocument();
  });

  it('selects a profile and shows its Kundali heading', async () => {
    server.use(
      http.get(api('/vedic-profiles'), () =>
        HttpResponse.json([summary(), summary({ id: SECOND_ID, name: 'Ravi', relationship: 'Son' })]),
      ),
    );
    const user = userEvent.setup();
    const { router } = renderKundali();

    const select = await screen.findByLabelText('Astro Profile');
    await user.selectOptions(select, SECOND_ID);

    expect(await screen.findByRole('heading', { name: 'Kundali for Ravi' })).toBeInTheDocument();
    // Selection lives in the URL, not in hidden component state.
    await waitFor(() => expect(router.state.location.search).toContain(`profile=${SECOND_ID}`));
  });

  it('does not flash the unavailable state while the list is still loading', async () => {
    server.use(http.get(api('/vedic-profiles'), () => new Promise(() => undefined)));
    renderKundali(`/kundali?profile=${SECOND_ID}`);

    expect(await screen.findByText('Loading profiles…')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'This profile is not available' })).not.toBeInTheDocument();
  });
});

describe('KundaliPage — ownership (KUN-01)', () => {
  it('shows the unavailable state for a profile id that is not in the owned list', async () => {
    server.use(http.get(api('/vedic-profiles'), () => HttpResponse.json([summary()])));
    renderKundali(`/kundali?profile=${FOREIGN_ID}`);

    expect(await screen.findByRole('heading', { name: 'This profile is not available' })).toBeInTheDocument();
    // The offending id must never be echoed back into the page.
    expect(screen.queryByText(/99999999/)).not.toBeInTheDocument();
  });

  it('recovers from the unavailable state by selecting an owned profile', async () => {
    server.use(
      http.get(api('/vedic-profiles'), () =>
        HttpResponse.json([summary(), summary({ id: SECOND_ID, name: 'Ravi', relationship: 'Son' })]),
      ),
    );
    const user = userEvent.setup();
    renderKundali(`/kundali?profile=${FOREIGN_ID}`);

    await screen.findByRole('heading', { name: 'This profile is not available' });
    await user.click(screen.getByRole('button', { name: 'Choose another profile' }));

    expect(await screen.findByRole('heading', { name: 'Kundali for Asha' })).toBeInTheDocument();
  });
});

describe('KundaliPage — zero profile guidance (KUN-02)', () => {
  it('guides the user to create their first Astro Profile when the list is empty', async () => {
    server.use(http.get(api('/vedic-profiles'), () => HttpResponse.json([])));
    renderKundali();

    expect(
      await screen.findByRole('heading', { name: 'Create your first Astro Profile' }),
    ).toBeInTheDocument();
    // Reuses the existing create flow and carries the return path back to Kundali.
    expect(screen.getByRole('link', { name: 'Create Astro Profile' })).toHaveAttribute(
      'href',
      '/astro-profiles?from=%2Fkundali',
    );
  });

  it('leaves the page when Cancel is pressed, and creates nothing (KUN-02 AC1)', async () => {
    let created = 0;
    server.use(
      http.get(api('/vedic-profiles'), () => HttpResponse.json([])),
      http.post(api('/vedic-profiles'), () => {
        created += 1;
        return HttpResponse.json(null, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    const { router } = renderKundali('/kundali');

    await screen.findByRole('heading', { name: 'Create your first Astro Profile' });
    // The control must be a real button. Prose describing a Cancel action is not evidence.
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/calendar'));
    expect(created).toBe(0);
  });

  it('announces the loading state through a live region', async () => {
    // Held, not left hanging forever: an in-flight request that outlives this test is inherited by the NEXT test,
    // which then sees a second list call it never made and can miss the error state it is asserting. Releasing it
    // before the test ends keeps the property under test (the live region announces loading) and leaks nothing.
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(api('/vedic-profiles'), async () => {
        await held;
        return HttpResponse.json([]);
      }),
    );
    renderKundali();
    // The router's lazy fallback is also a status region, so wait for the page's own live region text.
    // getAllByRole joins all status texts, which is enough to prove ours is present and announced.
    await waitFor(() => {
      const statuses = screen.getAllByRole('status').map((node) => node.textContent ?? '');
      expect(statuses.join(' ')).toContain('Loading profiles…');
    });
    // Settle the request this test started before it ends, so nothing is left in flight for the next one.
    release();
    expect(
      await screen.findByRole('heading', { name: 'Create your first Astro Profile' }),
    ).toBeInTheDocument();
  });

  it('shows an error with retry instead of the zero-profile prompt when the list request fails', async () => {
    server.use(http.get(api('/vedic-profiles'), () => HttpResponse.json(null, { status: 500 })));
    renderKundali();

    expect(await screen.findByRole('heading', { name: 'Profiles could not be loaded' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Create your first Astro Profile' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('retries the list after a failure and then shows the profiles', async () => {
    let attempt = 0;
    // The retry succeeds, so the page mounts its sections (KUN-10/KUN-11) and each fires its own request. They answer
    // "not available" here because this test is about the list recovering, not about any section: an answer that paints
    // nothing cannot mask the selector the assertion below waits for.
    answerSectionsUnavailable();
    server.use(
      http.get(api('/vedic-profiles'), () => {
        attempt += 1;
        return attempt === 1 ? HttpResponse.json(null, { status: 500 }) : HttpResponse.json([summary()]);
      }),
    );
    const user = userEvent.setup();
    renderKundali();

    // This asserts the INVARIANT, not the transient. The error card is a state the machine is allowed to pass through
    // and finish: the first failure surfaces an error, the retry that follows recovers, and the recovered list is what
    // the user ends up with. Waiting for the card as a required intermediate state made this depend on shuffle order,
    // because whichever of the two requests commits first decides whether the card is ever painted.
    await waitFor(() => expect(attempt).toBeGreaterThanOrEqual(1));
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    const selector = await screen.findByLabelText('Astro Profile');
    expect(selector).toBeInTheDocument();
    // The retry really happened: a fix that dropped it would satisfy nothing.
    expect(attempt).toBeGreaterThanOrEqual(2);
    expect(screen.queryByRole('heading', { name: 'Profiles could not be loaded' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Create your first Astro Profile' }),
    ).not.toBeInTheDocument();
  });
});

/**
 * KUN-PROD-1 (ui#175). The page used to print "Chart sections are being delivered in a later release" for EVERY ready
 * profile, directly above sections that were already rendering. Both directions are asserted here: the absent case is
 * the one that failed, so a test that only checked the empty state would have passed with the bug still in place.
 */
describe('KundaliPage — no false "later release" promise (KUN-PROD-1)', () => {
  const PENDING_COPY = /delivered in a later release/i;

  it('does not claim sections are unreleased when the selected profile has sections rendering', async () => {
    server.use(http.get(api('/vedic-profiles'), () => HttpResponse.json([summary()])));
    renderKundali(`/kundali?profile=${summary().id}`);

    // The sections are mounted, so the promise would be a visible contradiction of the page itself.
    expect(await screen.findByRole('heading', { name: 'Kundali for Asha' })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector('#kundali-selected-title')).not.toBeNull());
    expect(screen.queryByText(PENDING_COPY)).not.toBeInTheDocument();
  });

  it('opens a link without a profile on the primary (Self) profile, chosen in the header', async () => {
    server.use(
      http.get(api('/vedic-profiles'), () =>
        HttpResponse.json([summary({ id: SECOND_ID, name: 'Ravi', relationship: 'Son' }), summary()]),
      ),
    );
    const { router } = renderKundali('/kundali');

    expect(await screen.findByRole('heading', { name: 'Kundali for Asha' })).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toContain(`profile=${summary().id}`));
    const header = document.querySelector('header') as HTMLElement;
    expect(within(header).getByLabelText('Astro Profile')).toHaveValue(summary().id);
    // The header shows the profile chooser in place of the app-wide location chooser on this page.
    expect(within(header).queryByRole('button', { name: /location/i })).not.toBeInTheDocument();
    expect(screen.queryByText(PENDING_COPY)).not.toBeInTheDocument();
  });

  it('still explains the zero-profile state accurately, without the release promise', async () => {
    server.use(http.get(api('/vedic-profiles'), () => HttpResponse.json([])));
    renderKundali('/kundali');

    expect(
      await screen.findByRole('heading', { name: 'Create your first Astro Profile' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(PENDING_COPY)).not.toBeInTheDocument();
  });
});
