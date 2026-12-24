import { DEFAULT_VIEW, resolveView } from '@myvedicstar/kundali-model/views';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../../shared/auth';
import { TEST_API_BASE_URL } from '../../../test/msw/handlers';
import { server } from '../../../test/msw/server';
import { renderRoute } from '../../../test/render';
import { availableKundaliViews, KUNDALI_VIEW_CONTENT } from './KundaliViewContent';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });
const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const profile = { id: PROFILE_ID, name: 'Asha', relationship: 'Self', customRelationship: null, revision: 1 };

const renderAt = (query: string) => {
  server.use(http.get(api('/vedic-profiles'), () => HttpResponse.json([profile])));
  return renderRoute(`/kundali?profile=${PROFILE_ID}${query}`, { auth: signedIn() });
};

describe('Kundali sub-navigation', () => {
  it('lists only pages that have content, and the default first', () => {
    expect(availableKundaliViews[0]).toBe(DEFAULT_VIEW);
    for (const view of availableKundaliViews) {
      expect(KUNDALI_VIEW_CONTENT[view], view).toBeDefined();
    }
  });

  it('resolves an unknown or unbuilt view to the default rather than an empty page', () => {
    expect(resolveView(null, availableKundaliViews)).toBe(DEFAULT_VIEW);
    expect(resolveView('no-such-page', availableKundaliViews)).toBe(DEFAULT_VIEW);
    expect(resolveView('dashas', availableKundaliViews)).toBe('dashas');
  });

  it('no longer offers the one-page view, and an old link to it opens the reports', async () => {
    expect(availableKundaliViews).not.toContain('all');
    expect(resolveView('all', availableKundaliViews)).toBe('reports');

    renderAt('&view=all');
    const nav = await screen.findByRole('navigation', { name: 'Kundali pages' });
    expect(within(nav).getByRole('link', { name: 'Reports' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).queryByRole('link', { name: /one page/i })).not.toBeInTheDocument();
    expect(within(nav).getAllByRole('link').at(-1)).toHaveTextContent('Reports');
  });

  it('lists the pages in menu order, each with a decorative coloured icon', async () => {
    renderAt('');
    const nav = await screen.findByRole('navigation', { name: 'Kundali pages' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Overview',
      'Basic details',
      'Dashas',
      'Divisional charts',
      'Charts',
      'Planets & tables',
      'Strength',
      'Ashtakavarga',
      'Transits & annual chart',
      'KP',
      'Jaimini & special points',
      'Yogas, doshas & remedies',
      'Readings',
      'Reports',
    ]);
    for (const link of links) {
      expect(link.querySelector('[data-accent]')).toHaveAttribute('aria-hidden', 'true');
    }
  });

  it('opens on the overview and marks it as the current page', async () => {
    renderAt('');
    const nav = await screen.findByRole('navigation', { name: 'Kundali pages' });
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Dashas' })).not.toHaveAttribute('aria-current');
  });

  it('deep-links to a page and keeps the profile in every link', async () => {
    renderAt('&view=dashas');
    const nav = await screen.findByRole('navigation', { name: 'Kundali pages' });
    expect(within(nav).getByRole('link', { name: 'Dashas' })).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByRole('heading', { level: 2, name: /Dasha/i })).toBeInTheDocument();
    for (const link of within(nav).getAllByRole('link')) {
      expect(link.getAttribute('href')).toContain(`profile=${PROFILE_ID}`);
    }
  });

  it('switches page through the URL', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('');
    const nav = await screen.findByRole('navigation', { name: 'Kundali pages' });
    await user.click(within(nav).getByRole('link', { name: 'Reports' }));
    await waitFor(() => expect(router.state.location.search).toContain('view=reports'));
    expect(within(nav).getByRole('link', { name: 'Reports' })).toHaveAttribute('aria-current', 'page');

    await user.click(within(nav).getByRole('link', { name: 'Overview' }));
    // The default page keeps the URL clean.
    await waitFor(() => expect(router.state.location.search).not.toContain('view='));
  });
});
