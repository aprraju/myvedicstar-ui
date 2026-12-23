import type { ReportResponse, VedicProfileSummary } from '@myvedicstar/contracts';
import { interpretationDomainValues, reportSectionsForVariant } from '@myvedicstar/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createInMemoryAuthClient } from '../../shared/auth';
import { TEST_API_BASE_URL } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderRoute, renderWithProviders } from '../../test/render';
import { KundaliReports } from './reports/KundaliReports';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;
const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const REPORT_ID = '8f14e45f-ceea-467e-9d1d-111111111111';
const auth = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });

const profile: VedicProfileSummary = {
  id: PROFILE_ID,
  name: 'Asha',
  relationship: 'Self',
  customRelationship: null,
  revision: 3,
};

/** The interpretations section exactly as Star answers with no narrator configured: the requested domain is refused
 * with `ai-disabled`, every other domain is `not-requested`. */
const narratorOffResponse = (requested: string) => ({
  sourceRevision: 3,
  promptVersion: 'kundali-interpretation-unconfigured',
  modelProvenance: 'none',
  locale: 'en',
  interpretationLabel: 'Traditional interpretation',
  sections: interpretationDomainValues.map((domain) => ({
    domain,
    status: 'not-evaluated',
    text: null,
    factors: [],
    reason: domain === requested ? 'ai-disabled' : 'not-requested',
    unknownFactorReferences: [],
  })),
  unsupported: [],
});

const lease = 1_900_000_000;
const readyReport = (overrides: Partial<ReportResponse> = {}): ReportResponse => ({
  reportId: REPORT_ID,
  profileId: PROFILE_ID,
  variant: 'detailed',
  sections: [...reportSectionsForVariant('detailed')],
  status: 'ready',
  revision: 3,
  requestedAtUtc: '2026-12-22T10:00:00Z',
  completedAtUtc: '2026-12-22T10:00:04Z',
  downloadUrl: `/api/v1/kundali/${PROFILE_ID}/reports/${REPORT_ID}/download?expires=${lease}`,
  downloadExpiresAtUtc: new Date(lease * 1000).toISOString(),
  failures: [],
  ...overrides,
});

const pdfResponse = () =>
  new HttpResponse(new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), {
    headers: { 'Content-Type': 'application/pdf' },
  });

/** jsdom has no object URLs; the page only needs a distinct string back and a matching release. */
const created: Blob[] = [];
const revoked: string[] = [];
beforeEach(() => {
  created.length = 0;
  revoked.length = 0;
  Object.assign(URL, {
    createObjectURL: vi.fn((blob: Blob) => {
      created.push(blob);
      return `blob:report-${created.length}`;
    }),
    revokeObjectURL: vi.fn((url: string) => revoked.push(url)),
  });
});
afterEach(() => vi.restoreAllMocks());

const immediately = () => Promise.resolve();

describe('Kundali page — Readings and Reports views', () => {
  it('shows the interpretations on the Readings view, for each domain separately', async () => {
    const domains: string[] = [];
    server.use(
      http.get(api('/vedic-profiles'), () => HttpResponse.json([profile])),
      http.get(api('/kundali/:profileId/sections/interpretations'), ({ request }) => {
        const domain = new URL(request.url).searchParams.get('domain') ?? '';
        domains.push(domain);
        return HttpResponse.json(narratorOffResponse(domain));
      }),
    );

    renderRoute(`/kundali?profile=${PROFILE_ID}&view=readings`, { auth: auth() });

    expect(
      await screen.findByRole('heading', { name: /interpretations are not available yet/i }),
    ).toBeInTheDocument();
    expect([...domains].sort()).toEqual([...interpretationDomainValues].sort());
    expect(screen.queryByRole('heading', { name: 'Reports' })).not.toBeInTheDocument();
  });

  it('opens the Reports view for an old link to the one-page view', async () => {
    server.use(http.get(api('/vedic-profiles'), () => HttpResponse.json([profile])));

    renderRoute(`/kundali?profile=${PROFILE_ID}&view=all`, { auth: auth() });

    expect(await screen.findByRole('heading', { level: 2, name: 'Reports' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate Full Kundali report' })).toBeEnabled();
    expect(screen.queryByText(/everything on one page/i)).not.toBeInTheDocument();
  });
});

describe('KundaliReports — generate, read in the page and download', () => {
  it('generates the full report, shows the PDF in the page and offers it for download', async () => {
    const posted: unknown[] = [];
    const downloads: string[] = [];
    server.use(
      http.post(api('/kundali/:profileId/reports'), async ({ request }) => {
        posted.push(await request.json());
        return HttpResponse.json(readyReport(), { status: 202 });
      }),
      // The re-read issues a fresh lease; the download must use THAT one, not the lease from the POST.
      http.get(api('/kundali/:profileId/reports/:reportId'), () =>
        HttpResponse.json(
          readyReport({
            downloadUrl: `/api/v1/kundali/${PROFILE_ID}/reports/${REPORT_ID}/download?expires=${lease + 60}`,
          }),
        ),
      ),
      http.get(api('/kundali/:profileId/reports/:reportId/download'), ({ request }) => {
        downloads.push(
          `${new URL(request.url).searchParams.get('expires')}|${request.headers.get('Authorization') !== null}`,
        );
        return pdfResponse();
      }),
    );

    renderWithProviders(
      <KundaliReports profileId={PROFILE_ID} profileName="Asha" profileRevision={3} embedPdf={() => true} />,
      { auth: auth() },
    );

    const offered = within(screen.getByRole('list', { name: 'Available reports' })).getAllByRole('heading');
    expect(offered.map((heading) => heading.textContent)).toEqual(['Full Kundali report', 'Summary report']);
    await userEvent.click(screen.getByRole('button', { name: 'Generate Full Kundali report' }));

    const viewer = await screen.findByTestId('report-viewer');
    expect(posted).toEqual([{ variant: 'detailed', sections: [...reportSectionsForVariant('detailed')] }]);
    expect(downloads).toEqual([`${lease + 60}|true`]);
    expect(created).toHaveLength(1);
    expect(created[0]?.type).toBe('application/pdf');

    const frame = within(viewer).getByTitle('Full Kundali report for Asha');
    expect(frame.tagName).toBe('IFRAME');
    expect(frame).toHaveAttribute('src', 'blob:report-1');
    const download = within(viewer).getByRole('link', { name: 'Download PDF' });
    expect(download).toHaveAttribute('href', 'blob:report-1');
    expect(download).toHaveAttribute('download', 'kundali-report-full-r3.pdf');
    expect(within(viewer).getByRole('link', { name: 'Open in a new tab' })).toHaveAttribute(
      'target',
      '_blank',
    );
  });

  it('shows progress while a report is still being produced, then the PDF', async () => {
    let reads = 0;
    let releasePoll: (() => void) | undefined;
    const poll = () =>
      new Promise<void>((resolve) => {
        releasePoll = resolve;
      });
    server.use(
      http.post(api('/kundali/:profileId/reports'), () =>
        HttpResponse.json(readyReport({ status: 'running', downloadUrl: null, downloadExpiresAtUtc: null }), {
          status: 202,
        }),
      ),
      http.get(api('/kundali/:profileId/reports/:reportId'), () => {
        reads += 1;
        return HttpResponse.json(readyReport());
      }),
      http.get(api('/kundali/:profileId/reports/:reportId/download'), pdfResponse),
    );

    renderWithProviders(
      <KundaliReports
        profileId={PROFILE_ID}
        profileName="Asha"
        profileRevision={3}
        delay={poll}
        embedPdf={() => true}
      />,
      { auth: auth() },
    );

    await userEvent.click(screen.getByRole('button', { name: 'Generate Summary report' }));
    expect(await screen.findByRole('status')).toHaveTextContent(/Preparing the Summary report/);
    expect(screen.getByRole('button', { name: 'Generate Full Kundali report' })).toBeDisabled();

    await waitFor(() => expect(releasePoll).toBeDefined());
    releasePoll?.();

    expect(await screen.findByTitle('Summary report for Asha')).toBeInTheDocument();
    expect(reads).toBe(2);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('says the report could not be prepared, and a retry produces it', async () => {
    let attempts = 0;
    server.use(
      http.post(api('/kundali/:profileId/reports'), () => {
        attempts += 1;
        return attempts === 1
          ? HttpResponse.json({ title: 'Server error', status: 500 }, { status: 500 })
          : HttpResponse.json(readyReport(), { status: 202 });
      }),
      http.get(api('/kundali/:profileId/reports/:reportId'), () => HttpResponse.json(readyReport())),
      http.get(api('/kundali/:profileId/reports/:reportId/download'), pdfResponse),
    );

    renderWithProviders(
      <KundaliReports
        profileId={PROFILE_ID}
        profileName="Asha"
        profileRevision={3}
        delay={immediately}
        embedPdf={() => true}
      />,
      { auth: auth() },
    );

    await userEvent.click(screen.getByRole('button', { name: 'Generate Full Kundali report' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The report could not be prepared.');
    expect(screen.queryByTestId('report-viewer')).not.toBeInTheDocument();

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('report-viewer')).toBeInTheDocument();
    expect(attempts).toBe(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('explains a report that could not be produced, by its reason, and never shows a viewer', async () => {
    server.use(
      http.post(api('/kundali/:profileId/reports'), () =>
        HttpResponse.json(
          readyReport({
            status: 'failed',
            downloadUrl: null,
            downloadExpiresAtUtc: null,
            failures: [{ section: '', code: 'renderer-unavailable', detail: null }],
          }),
          { status: 202 },
        ),
      ),
    );

    renderWithProviders(<KundaliReports profileId={PROFILE_ID} profileName="Asha" profileRevision={3} />, {
      auth: auth(),
    });

    await userEvent.click(screen.getByRole('button', { name: 'Generate Full Kundali report' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Reason: reports cannot be produced right now.');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeEnabled();
    expect(screen.queryByTestId('report-viewer')).not.toBeInTheDocument();
  });

  it('offers a link instead of an in-page viewer on browsers that cannot show a PDF in the page', async () => {
    server.use(
      http.post(api('/kundali/:profileId/reports'), () => HttpResponse.json(readyReport(), { status: 202 })),
      http.get(api('/kundali/:profileId/reports/:reportId'), () => HttpResponse.json(readyReport())),
      http.get(api('/kundali/:profileId/reports/:reportId/download'), pdfResponse),
    );

    renderWithProviders(
      <KundaliReports profileId={PROFILE_ID} profileName="Asha" profileRevision={3} embedPdf={() => false} />,
      { auth: auth() },
    );

    await userEvent.click(screen.getByRole('button', { name: 'Generate Full Kundali report' }));
    const viewer = await screen.findByTestId('report-viewer');
    expect(viewer.querySelector('iframe')).toBeNull();
    expect(viewer).toHaveTextContent(/cannot show the PDF inside the page/);
    expect(within(viewer).getByRole('link', { name: 'Open in a new tab' })).toHaveAttribute(
      'href',
      'blob:report-1',
    );
  });

  it('releases the previous PDF when a report is generated again', async () => {
    server.use(
      http.post(api('/kundali/:profileId/reports'), () => HttpResponse.json(readyReport(), { status: 202 })),
      http.get(api('/kundali/:profileId/reports/:reportId'), () => HttpResponse.json(readyReport())),
      http.get(api('/kundali/:profileId/reports/:reportId/download'), pdfResponse),
    );

    const { unmount } = renderWithProviders(
      <KundaliReports profileId={PROFILE_ID} profileName="Asha" profileRevision={3} embedPdf={() => true} />,
      { auth: auth() },
    );

    await userEvent.click(screen.getByRole('button', { name: 'Generate Full Kundali report' }));
    await screen.findByTitle('Full Kundali report for Asha');
    await userEvent.click(screen.getByRole('button', { name: 'Generate again' }));
    await waitFor(() =>
      expect(screen.getByTitle('Full Kundali report for Asha')).toHaveAttribute('src', 'blob:report-2'),
    );
    expect(revoked).toEqual(['blob:report-1']);

    unmount();
    expect(revoked).toEqual(['blob:report-1', 'blob:report-2']);
  });
});
