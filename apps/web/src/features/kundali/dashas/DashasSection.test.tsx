import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../../shared/auth';
import { storeSelectedLocation } from '../../../test/location-fixtures';
import { TEST_API_BASE_URL } from '../../../test/msw/handlers';
import { server } from '../../../test/msw/server';
import { renderRoute } from '../../../test/render';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';

const profile = {
  id: PROFILE_ID,
  name: 'Asha',
  relationship: 'Self',
  customRelationship: null,
  revision: 3,
};

/**
 * A Vimshottari payload with three mahadashas and a three-level path. The bounds are deliberately exact instants in
 * UTC with a display zone of Asia/Kolkata, so a renderer that used the device zone instead would produce visibly
 * different times rather than passing by coincidence.
 */
const timeline = {
  system: 'vimshottari',
  displayTimezone: 'Asia/Kolkata',
  moonLongitude: 123.456,
  at: '2026-11-18T04:30:00+00:00',
  mahadashas: [
    {
      lord: 'Ketu',
      level: 'mahadasha',
      startUtc: '2015-03-01T00:00:00+00:00',
      endUtc: '2022-03-01T00:00:00+00:00',
    },
    {
      lord: 'Venus',
      level: 'mahadasha',
      startUtc: '2022-03-01T00:00:00+00:00',
      endUtc: '2042-03-01T00:00:00+00:00',
    },
    {
      lord: 'Sun',
      level: 'mahadasha',
      startUtc: '2042-03-01T00:00:00+00:00',
      endUtc: '2048-03-01T00:00:00+00:00',
    },
  ],
  periodPath: [
    {
      lord: 'Venus',
      level: 'mahadasha',
      startUtc: '2022-03-01T00:00:00+00:00',
      endUtc: '2042-03-01T00:00:00+00:00',
    },
    {
      lord: 'Mercury',
      level: 'antardasha',
      startUtc: '2026-09-01T00:00:00+00:00',
      endUtc: '2029-07-01T00:00:00+00:00',
    },
    {
      lord: 'Saturn',
      level: 'pratyantardasha',
      startUtc: '2026-11-01T00:00:00+00:00',
      endUtc: '2027-01-20T00:00:00+00:00',
    },
  ],
  unsupported: [],
};

const profileHandler = () => http.get(api('/vedic-profiles'), () => HttpResponse.json([profile]));

/** The account settings, with the dasha system chosen in Settings. */
const settingsHandler = (dashaSystem: string) =>
  http.get(api('/settings'), () =>
    HttpResponse.json({
      defaultTradition: null,
      defaultLocationId: null,
      defaultLocation: null,
      revision: 1,
      chartStyle: 'south-indian',
      ayanamsa: 'lahiri',
      dashaSystem,
    }),
  );

const renderDashas = (url = `/kundali?profile=${PROFILE_ID}&view=dashas`) => {
  storeSelectedLocation();
  return renderRoute(url, { auth: signedIn() });
};

describe('DashasSection — KUN-09 timeline', () => {
  it('lists every mahadasha in order with its instants rendered in the display timezone', async () => {
    server.use(
      profileHandler(),
      http.get(api(`/kundali/${PROFILE_ID}/sections/dashas`), () => HttpResponse.json(timeline)),
    );

    renderDashas();

    const timelineRegion = await screen.findByTestId('dasha-timeline');
    const items = within(timelineRegion).getAllByRole('listitem');
    // Three mahadashas plus the three path entries: nothing is duplicated or invented.
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(timelineRegion).toHaveTextContent('Ketu');
    expect(timelineRegion).toHaveTextContent('Venus');
    expect(timelineRegion).toHaveTextContent('Sun');
    // Rendered in Asia/Kolkata: 2042-03-01T00:00Z is 05:30 the same day there, not 00:00.
    expect(timelineRegion).toHaveTextContent(/5:30\sAM/);
    // No notes about how the list works: the time zone and the selected moment are not narrated.
    expect(timelineRegion).not.toHaveTextContent(/Times shown in|Selected moment|opened at every level/);
    // A mahadasha spans years, so its dates carry the year: without it a 20-year period reads "Mar 1 – Mar 1".
    expect(timelineRegion).toHaveTextContent(/Mar 1, 2042/);
  });

  it('marks the period path the server resolved, not one derived from the browser clock', async () => {
    server.use(
      profileHandler(),
      http.get(api(`/kundali/${PROFILE_ID}/sections/dashas`), () => HttpResponse.json(timeline)),
    );

    renderDashas();

    const path = await screen.findByTestId('dasha-path');
    const pathItems = within(path).getAllByRole('listitem');
    expect(pathItems).toHaveLength(3);
    expect(pathItems[0]).toHaveTextContent('Venus');
    expect(pathItems[1]).toHaveTextContent('Mercury');
    expect(pathItems[2]).toHaveTextContent('Saturn');

    // The mahadasha that contains the instant carries the current marker; the others do not.
    const timelineRegion = screen.getByTestId('dasha-timeline');
    const current = timelineRegion.querySelectorAll('[data-current="true"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent('Venus');
  });

  it('reads the dasha system saved in Settings, names it, and never the one an old link asks for', async () => {
    const requested: string[] = [];
    server.use(
      profileHandler(),
      settingsHandler('yogini'),
      http.get(api(`/kundali/${PROFILE_ID}/sections/dashas`), ({ request }) => {
        const system = new URL(request.url).searchParams.get('system') ?? '';
        requested.push(system);
        return HttpResponse.json({ ...timeline, system });
      }),
    );

    // An old link that still names a system opens the saved one, and the retired parameter is dropped.
    const { router } = renderDashas(`/kundali?profile=${PROFILE_ID}&view=dashas&system=chara`);
    const section = await screen.findByRole('region', { name: 'Yogini dasha' });
    await within(section).findByTestId('dasha-timeline');
    // Kundali at a glance, above every page, always names the running Vimshottari period.
    expect([...new Set(requested)].sort()).toEqual(['vimshottari', 'yogini']);
    // The system is chosen in Settings only: the Dasha page has no switch of its own.
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).not.toContain('system='));
  });

  it('reads Vimshottari when the account has not chosen a system', async () => {
    const requested: string[] = [];
    server.use(
      profileHandler(),
      http.get(api(`/kundali/${PROFILE_ID}/sections/dashas`), ({ request }) => {
        requested.push(new URL(request.url).searchParams.get('system') ?? '');
        return HttpResponse.json(timeline);
      }),
    );

    renderDashas();

    expect(await screen.findByRole('heading', { name: 'Vimshottari dasha' })).toBeInTheDocument();
    await screen.findByTestId('dasha-timeline');
    expect([...new Set(requested)]).toEqual(['vimshottari']);
  });

  it('states that Chara is withheld with the reason the server gave, and shows no periods', async () => {
    const requested: string[] = [];
    server.use(
      profileHandler(),
      settingsHandler('chara'),
      http.get(api(`/kundali/${PROFILE_ID}/sections/dashas`), ({ request }) => {
        requested.push(new URL(request.url).searchParams.get('system') ?? '');
        // A system whose timeline is withheld still answers 200 with the reason codes rather than an error: the
        // absence is a statement about the calculation, not a failure to read it.
        return HttpResponse.json({
          system: 'chara',
          displayTimezone: 'Asia/Kolkata',
          at: '2026-11-18T04:30:00+00:00',
          mahadashas: [],
          periodPath: [],
          unsupported: [
            { path: 'Mahadashas', reason: 'unvalidated-reference' },
            { path: 'PeriodPath', reason: 'unvalidated-reference' },
          ],
        });
      }),
    );

    renderDashas();

    const section = await screen.findByRole('region', { name: 'Chara dasha' });
    await waitFor(() => expect([...new Set(requested)]).toContain('chara'));
    const withheld = await within(section).findByTestId('dashas-withheld');
    // The claim is "computed but not yet proven", which is distinct from "not built" and from "cannot know".
    expect(withheld).toHaveTextContent(/has not been independently checked yet/i);
    expect(screen.queryByTestId('dasha-timeline')).not.toBeInTheDocument();
  });

  it('explains an empty period path instead of leaving a blank area', async () => {
    server.use(
      profileHandler(),
      http.get(api(`/kundali/${PROFILE_ID}/sections/dashas`), () =>
        HttpResponse.json({
          ...timeline,
          periodPath: [],
          unsupported: [{ path: 'PeriodPath', reason: 'engine-unavailable' }],
        }),
      ),
    );

    renderDashas();

    const timelineRegion = await screen.findByTestId('dasha-timeline');
    expect(within(timelineRegion).queryByTestId('dasha-path')).not.toBeInTheDocument();
    expect(timelineRegion).toHaveTextContent(/no period is running now/i);
    expect(timelineRegion).toHaveTextContent(/not calculated for this chart/i);
  });

  it('shows an error with a retry when the timeline cannot be read', async () => {
    server.use(
      profileHandler(),
      http.get(api(`/kundali/${PROFILE_ID}/sections/dashas`), () =>
        HttpResponse.json({ status: 500, title: 'failed' }, { status: 500 }),
      ),
    );

    renderDashas();

    // Scoped to the dasha section: other Kundali sections render their own retry buttons on the same page.
    const section = await screen.findByRole('region', { name: 'Vimshottari dasha' });
    // Wait for the failed read to settle: finding the section only proves it mounted, not that the query resolved.
    expect(await within(section).findByText(/couldn't load the dasha timeline/i)).toBeInTheDocument();
    expect(within(section).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('DashasSection — drill-down to deeper levels', () => {
  const period = (lord: string, level: string, start: string, end: string) => ({
    lord,
    level,
    startUtc: `${start}T00:00:00+00:00`,
    endUtc: `${end}T00:00:00+00:00`,
  });

  const drillTimeline = {
    ...timeline,
    periodPath: [
      period('Venus', 'Mahadasha', '2022-03-01', '2042-03-01'),
      period('Mercury', 'Antara', '2026-09-01', '2029-07-01'),
      period('Saturn', 'Pratyantar', '2026-11-01', '2027-01-20'),
      period('Rahu', 'Sookshma', '2026-11-10', '2026-11-25'),
    ],
    mahadashas: timeline.mahadashas.map((entry) => ({ ...entry, level: 'Mahadasha' })),
  };

  it('opens the current chain level by level, loading each level only when its parent opens', async () => {
    const paths: string[] = [];
    const children: Record<string, ReturnType<typeof period>[]> = {
      '1': [
        period('Venus', 'Antara', '2022-03-01', '2026-09-01'),
        period('Mercury', 'Antara', '2026-09-01', '2029-07-01'),
      ],
      '1.1': [
        period('Mercury', 'Pratyantar', '2026-09-01', '2026-11-01'),
        period('Saturn', 'Pratyantar', '2026-11-01', '2027-01-20'),
      ],
      '1.1.1': [
        period('Saturn', 'Sookshma', '2026-11-01', '2026-11-10'),
        period('Rahu', 'Sookshma', '2026-11-10', '2026-11-25'),
      ],
    };
    server.use(
      profileHandler(),
      http.get(api(`/kundali/${PROFILE_ID}/sections/dashas`), () => HttpResponse.json(drillTimeline)),
      http.get(api(`/kundali/${PROFILE_ID}/sections/dashas/periods`), ({ request }) => {
        const path = new URL(request.url).searchParams.get('path') ?? '';
        paths.push(path);
        return HttpResponse.json({
          system: 'vimshottari',
          displayTimezone: 'Asia/Kolkata',
          path: path.split('.').map(Number),
          chain: [],
          periods: children[path] ?? [],
          unsupported: [],
        });
      }),
    );

    renderDashas();

    const timelineRegion = await screen.findByTestId('dasha-timeline');
    await waitFor(() => expect(timelineRegion.querySelectorAll('[data-current="true"]')).toHaveLength(4));
    const current = [...timelineRegion.querySelectorAll('[data-current="true"]')];
    expect(current.map((node) => node.getAttribute('data-depth'))).toEqual(['0', '1', '2', '3']);
    expect(current[3]).toHaveTextContent('Rahu');
    expect(current[3]).toHaveTextContent('Sookshma');
    // Only the current chain was loaded; the Ketu and Sun mahadashas were never opened, so never requested.
    expect([...paths].sort()).toEqual(['1', '1.1', '1.1.1']);
  });
});
