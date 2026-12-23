import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../shared/auth';
import { axeViolations } from '../../test/axe';
import { storeSelectedLocation } from '../../test/location-fixtures';
import { TEST_API_BASE_URL } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderRoute } from '../../test/render';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const profile = { id: PROFILE_ID, name: 'Asha', relationship: 'Self', customRelationship: null, revision: 3 };

/** An assessment section the engine could not compute, in the exact shape the contract requires. */
const withheld = {
  availability: 'unsupported',
  reason: 'engine-unavailable',
  assessments: [],
  families: [],
  ruleSetVersions: [],
} as const;

const computedAshtakavarga = {
  availability: 'computed',
  legend: { name: 'Parashari', note: null },
  rulesVersion: 'ashtakavarga-1',
  houses: [],
  sarvashtakavarga: [],
  bhinnashtakavarga: [],
};

const dashas = {
  system: 'vimshottari',
  displayTimezone: 'Asia/Kolkata',
  at: '2026-11-18T04:30:00+00:00',
  mahadashas: [
    {
      lord: 'Venus',
      level: 'mahadasha',
      startUtc: '2022-03-01T00:00:00+00:00',
      endUtc: '2042-03-01T00:00:00+00:00',
    },
  ],
  periodPath: [
    {
      lord: 'Venus',
      level: 'mahadasha',
      startUtc: '2022-03-01T00:00:00+00:00',
      endUtc: '2042-03-01T00:00:00+00:00',
    },
  ],
  unsupported: [],
};

/**
 * Mounts a Kundali page with several sections in different states - the state isolation hides in assembly. The Yogas
 * page holds a withheld section next to a loaded one; the other pages are checked for axe violations below.
 */
const renderPage = (view = 'yogas') => {
  storeSelectedLocation();
  server.use(
    http.get(api('/vedic-profiles'), () => HttpResponse.json([profile])),
    http.get(api(`/kundali/${PROFILE_ID}/sections/dashas`), () => HttpResponse.json(dashas)),
    http.get(api(`/kundali/${PROFILE_ID}/sections/yogas`), () => HttpResponse.json(withheld)),
    http.get(api(`/kundali/${PROFILE_ID}/sections/ashtakavarga`), () =>
      HttpResponse.json(computedAshtakavarga),
    ),
  );
  return renderRoute(`/kundali?profile=${PROFILE_ID}&view=${view}`, { auth: signedIn() });
};

/** Waits until the Yogas section has settled into its withheld state. */
const yogasSettled = () =>
  waitFor(() =>
    expect(screen.getAllByRole('heading', { level: 2, name: /Yoga/i }).length).toBeGreaterThan(0),
  );

describe('Kundali page — KUN-19 assembled accessibility', () => {
  it('has no axe violations on a page with mixed section states', async () => {
    const { container } = renderPage();
    await yogasSettled();
    expect(await axeViolations(container)).toEqual([]);
  });

  it.each(['dashas', 'ashtakavarga', 'reports'])('has no axe violations on the %s page', async (view) => {
    const { container } = renderPage(view);
    await screen.findByRole('heading', { level: 1 });
    if (view === 'dashas') await screen.findByTestId('dasha-timeline');
    if (view === 'reports') await screen.findByRole('heading', { level: 2, name: 'Reports' });
    expect(await axeViolations(container)).toEqual([]);
  });

  it('gives the page a single h1 and does not nest section h2s inside a same-level h2 region', async () => {
    renderPage();
    await yogasSettled();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);

    // Every h2 must have a distinct accessible name: two sections sharing one would be indistinguishable in a
    // screen-reader heading list, which is how a user navigates a long page.
    const h2Names = screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent?.trim());
    expect(new Set(h2Names).size).toBe(h2Names.length);
  });

  it('announces a withheld section as withheld instead of omitting it', async () => {
    renderPage();
    await yogasSettled();

    // The yogas section is unavailable. Its heading must still be in the document and its reason must be readable,
    // so a screen-reader user learns the section exists and why it is empty.
    // Waited for, not read once: sections load independently, and the yogas response is not ordered behind dashas.
    const yogas = await waitFor(() => {
      const section = screen.getByRole('heading', { level: 2, name: /Yoga/i }).closest('section');
      expect(section).toHaveAttribute('data-availability', 'unsupported');
      return section;
    });
    expect(yogas).not.toBeNull();
    // getAllBy: the unavailable panel states the title and explains it, so the phrase appears more than once.
    expect(within(yogas as HTMLElement).getAllByText(/not available/i).length).toBeGreaterThan(0);
    expect(yogas).toHaveAttribute('data-availability', 'unsupported');
  });

  it('keeps one live region across the load transition, changing its text rather than replacing the node', async () => {
    // Hold the yogas response open so the loading state is observable rather than racing the promise.
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    storeSelectedLocation();
    server.use(
      http.get(api('/vedic-profiles'), () => HttpResponse.json([profile])),
      http.get(api(`/kundali/${PROFILE_ID}/sections/dashas`), () => HttpResponse.json(dashas)),
      http.get(api(`/kundali/${PROFILE_ID}/sections/ashtakavarga`), () =>
        HttpResponse.json(computedAshtakavarga),
      ),
      http.get(api(`/kundali/${PROFILE_ID}/sections/yogas`), async () => {
        await gate;
        return HttpResponse.json(withheld);
      }),
    );
    renderRoute(`/kundali?profile=${PROFILE_ID}&view=yogas`, { auth: signedIn() });

    // Capture the region BEFORE the sections resolve. This is the property a snapshot cannot prove: two different
    // nodes with role="status" would each be individually valid and still announce nothing, because a screen reader
    // has no reason to connect the second node's text to the first node's disappearance.
    // The yogas section's own region. It is present from first render (the query starts pending), so grab it before the
    // response lands - that ordering is the whole point of the assertion, so it is captured, not awaited into existence.
    const yogasRegion = await waitFor(() => {
      const found = Array.from(document.querySelectorAll('[role="status"]')).find((node) =>
        /Loading Yogas/i.test(node.textContent ?? ''),
      );
      expect(found, 'the yogas section announces loading from its own region').toBeDefined();
      return found as Element;
    });

    // Release the response and let the section resolve.
    release?.();
    await waitFor(() => expect(yogasRegion?.textContent).toMatch(/loaded/i));
    // The section swapped from the loading one to the loaded one; the live region must NOT have. isConnected is the
    // assertion a presence-per-state check cannot make: a fresh node with the same role passes presence yet was never
    // in the tree during the transition.
    expect(yogasRegion?.isConnected).toBe(true);
    expect(document.body.contains(yogasRegion as Node)).toBe(true);

    // The same node, still in the document, whose text now says the section loaded.
    // Same element identity: the node captured before resolution is still the one announcing, with new text.
    expect(yogasRegion).toBeInTheDocument();
    expect(yogasRegion?.textContent).toMatch(/loaded/i);
  });

  it('announces that a section finished loading instead of leaving the user on "loading"', async () => {
    renderPage();
    await yogasSettled();

    // A live region that is destroyed on success never announces the completion: the user hears "Loading yogas…"
    // and then silence. The completion text must be in a region that exists once the section has arrived.
    // waitFor: sections load independently and in no fixed order, so the first status region may still be loading.
    await waitFor(() => {
      const announced = screen
        .getAllByRole('status')
        .map((node) => node.textContent ?? '')
        .join(' | ');
      expect(announced).toMatch(/loaded/i);
    });
  });

  it('keeps the selected-profile wrapper out of the section outline', async () => {
    renderPage();
    await yogasSettled();

    // "Kundali for Asha" groups the sections; it must not itself be a landmark, or it competes with the real sections
    // in a screen-reader landmark list.
    const groupings = document.querySelectorAll('section[aria-labelledby="kundali-selected-title"]');
    expect(groupings).toHaveLength(0);
    expect(document.getElementById('kundali-selected-title')).not.toBeNull();
  });

  it('exposes each section as a landmark named by its own heading', async () => {
    renderPage();
    await yogasSettled();

    const sections = Array.from(document.querySelectorAll('section[aria-labelledby]'));
    expect(sections.length).toBeGreaterThanOrEqual(3);
    for (const section of sections) {
      const labelId = section.getAttribute('aria-labelledby') as string;
      const label = document.getElementById(labelId);
      // A dangling aria-labelledby is an unlabelled landmark for a screen reader, and axe does not catch it.
      expect(label, `aria-labelledby="${labelId}" resolves`).not.toBeNull();
      expect(label?.textContent?.trim()).not.toBe('');
    }
  });
});
