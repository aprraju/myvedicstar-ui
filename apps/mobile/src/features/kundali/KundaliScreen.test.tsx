import { kundaliViewIds } from '@myvedicstar/kundali-model/views';
import { kundaliResponse, PROFILE } from '@myvedicstar/testing/kundali/backend';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createInMemoryAuthClient } from '../../shared/auth';
import { apiRequests, renderApp } from '../../test/render';
import { KundaliScreen } from './KundaliScreen';
import { openReport, saveReport, shareReport } from './report-file';

jest.mock('./report-file', () => ({
  saveReport: jest.fn(async () => 'file:///cache/report.pdf'),
  openReport: jest.fn(async () => undefined),
  shareReport: jest.fn(async () => undefined),
}));

type Override = NonNullable<Parameters<typeof renderApp>[1]>['fetchOverride'];

const backend: Override = (url) => {
  if (url.pathname.endsWith('/vedic-profiles')) return { status: 200, body: [PROFILE] };
  if (/kundali/.test(url.pathname)) return { status: 200, body: kundaliResponse(url) };
  return undefined;
};
const open = (view?: string, fetchOverride: Override = backend) =>
  renderApp(
    { kundali: KundaliScreen },
    {
      auth: createInMemoryAuthClient({ user: { id: 'u1' } }),
      fetchOverride,
      initialUrl: view ? `/kundali?view=${view}` : '/kundali',
    },
  );

describe('Kundali (mobile)', () => {
  it('opens on the primary profile with the facts at a glance and the birth chart', async () => {
    await open();
    expect(await screen.findByText('Kundali at a glance')).toBeTruthy();
    expect(await screen.findByTestId('chart-D1', { includeHiddenElements: true })).toBeTruthy();
    expect((await screen.findAllByText(/Mahadasha|Balance at birth/)).length).toBeGreaterThan(0);
  });

  it.each([
    ['basic', ['Basic details', 'Avakhada chakra']],
    ['dashas', ['Running now', /Vimshottari/]],
    ['divisional', ['Divisional charts (Shodashvarga)', 'All sixteen charts']],
    ['charts', [/Lagna/, 'Charts', /Bhava/]],
    ['planets', [/Planet/]],
    ['strength', [/Shadbala/, /Bhava/]],
    ['ashtakavarga', [/Ashtakavarga/]],
    ['transits', [/Gochar/, 'Transit chart', /Sade Sati/]],
    ['kp', ['KP system', 'KP cusp chart (bhava chart)', 'Cusps']],
    ['jaimini', [/Jaimini/, /Upagraha/]],
    ['yogas', ['Yogas and doshas', 'AI-based analysis is coming soon.']],
    ['readings', [/predictions are coming soon/]],
    ['reports', ['Full Kundali report', 'Summary report']],
  ] as const)('shows every section of %s', async (view, texts) => {
    await open(view);
    for (const text of texts) expect((await screen.findAllByText(text)).length).toBeGreaterThan(0);
    await waitFor(() => expect(screen.queryByText(/couldn't load/i)).toBeNull());
  });

  it('reaches every page from the tabs and the More list', async () => {
    await open('more');
    const list = ['Charts', 'Planets & tables', 'Strength', 'Ashtakavarga', 'KP', 'Readings', 'Reports'];
    for (const name of list) expect(await screen.findByRole('button', { name })).toBeTruthy();
    // Five are tabs (one is More itself), the rest are listed.
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(kundaliViewIds).toHaveLength(14);
    await fireEvent.press(screen.getByRole('button', { name: 'KP' }));
    expect(await screen.findByText('KP system')).toBeTruthy();
  });

  it('offers to add a profile when there is none', async () => {
    await open(undefined, () => undefined);
    expect(await screen.findByRole('button', { name: 'Add Astro Profile' })).toBeTruthy();
  });

  it('keeps the other sections when one fails, and retries it', async () => {
    let failing = true;
    await open('basic', (url, init) =>
      failing && url.pathname.endsWith('/sections/avakhada')
        ? { status: 404, body: { status: 404 } }
        : backend(url, init),
    );
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByText('Birth data')).toBeTruthy();
    failing = false;
    await fireEvent.press(retry);
    expect(await screen.findByText('Varna')).toBeTruthy();
  });

  it('generates a report, then opens or shares the PDF', async () => {
    const report = {
      reportId: '11111111-1111-4111-8111-111111111111',
      profileId: PROFILE.id,
      variant: 'short',
      sections: ['overview'],
      status: 'ready',
      revision: PROFILE.revision,
      requestedAtUtc: '2026-09-29T15:00:00Z',
      completedAtUtc: '2026-09-29T15:00:05Z',
      downloadUrl: '/api/v1/kundali/reports/11111111-1111-4111-8111-111111111111/download?expires=1790704800',
      downloadExpiresAtUtc: '2026-09-29T16:00:00Z',
      failures: [],
    };
    await open('reports', (url, init) =>
      url.pathname.includes('/reports') ? { status: 200, body: report } : backend(url, init),
    );
    await fireEvent.press(await screen.findByRole('button', { name: 'Generate Summary report' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Open PDF' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Share or save' }));
    expect(saveReport).toHaveBeenCalledWith(
      expect.anything(),
      `kundali-report-summary-r${PROFILE.revision}.pdf`,
    );
    expect(openReport).toHaveBeenCalledWith('file:///cache/report.pdf');
    expect(shareReport).toHaveBeenCalledWith('file:///cache/report.pdf');
    expect(apiRequests.some((url) => url.pathname.includes('/reports'))).toBe(true);
  });
});
