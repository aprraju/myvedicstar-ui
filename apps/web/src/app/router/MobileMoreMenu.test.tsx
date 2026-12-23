import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../shared/auth';
import { renderRoute } from '../../test/render';

/**
 * ui#164 — the falsifier for the missing More menu.
 *
 * Owner decision on #79 is More-first: Kundali is not a bottom tab. The decision was implemented only as a comment,
 * so on a phone there was no control that reached `routes.kundali` at all. This test drives that path at the mobile
 * breakpoint and asserts the Kundali page actually renders — not that a button exists.
 *
 * It cannot pass on main: there is no More control to click.
 */
const MOBILE_VIEWPORT = { width: 390, height: 844 };

const setMobileViewport = () => {
  // matchMedia is what the app's responsive branches read; jsdom does not implement it from a viewport guess.
  window.matchMedia = ((query: string) => ({
    matches: /max-width/.test(query),
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: MOBILE_VIEWPORT.width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: MOBILE_VIEWPORT.height });
};

describe('mobile navigation — Kundali is reachable through More (ui#164)', () => {
  it('goes More -> Kundali and renders the Kundali page', async () => {
    setMobileViewport();
    const user = userEvent.setup();
    const { router } = renderRoute('/calendar', {
      auth: createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } }),
    });

    // The bottom bar exists and offers More.
    const more = await screen.findByRole('button', { name: /more/i });
    expect(more).toBeInTheDocument();

    await user.click(more);

    // More opens a real dialog listing the non-tab destinations, Kundali among them.
    const sheet = await screen.findByRole('dialog', { name: /more/i });
    const kundaliLink = within(sheet).getByRole('link', { name: /kundali/i });
    expect(kundaliLink).toHaveAttribute('href', '/kundali');

    await user.click(kundaliLink);

    // The assertion that matters: the Kundali page itself renders, and the router moved.
    expect(await screen.findByRole('heading', { level: 1, name: /^Kundali/ })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/kundali');
  });
});
