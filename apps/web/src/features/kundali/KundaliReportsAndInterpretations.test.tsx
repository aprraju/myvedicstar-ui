import type { ReportResponse, VedicProfileSummary } from '@myvedicstar/contracts';
import { interpretationDomainValues } from '@myvedicstar/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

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
  variant: 'short',
  sections: ['overview', 'planets', 'dashas'],
  status: 'ready',
  revision: 3,
  requestedAtUtc: '2026-12-22T10:00:00Z',
  completedAtUtc: '2026-12-22T10:00:04Z',
  downloadUrl: `/api/v1/kundali/${PROFILE_ID}/reports/${REPORT_ID}/download?expires=${lease}`,
  downloadExpiresAtUtc: new Date(lease * 1000).toISOString(),
  failures: [{ section: 'dashas', code: 'section-empty', detail: null }],
  ...overrides,
});

describe('Kundali page — interpretations and reports are mounted for the selected profile', () => {
  it('asks for each domain separately and states honestly that interpretations are not enabled', async () => {
    const domains: string[] = [];
    server.use(
      http.get(api('/vedic-profiles'), () => HttpResponse.json([profile])),
      http.get(api('/kundali/:profileId/sections/interpretations'), ({ request }) => {
        const domain = new URL(request.url).searchParams.get('domain') ?? '';
        domains.push(domain);
        return HttpResponse.json(narratorOffResponse(domain));
      }),
    );

    renderRoute(`/kundali?profile=${PROFILE_ID}&view=reports`, { auth: auth() });

    expect(
      await screen.findByRole('heading', { name: /interpretations are not available yet/i }),
    ).toBeInTheDocument();
    expect([...domains].sort()).toEqual([...interpretationDomainValues].sort());
    const career = screen.getByRole('region', { name: 'Career' });
    expect(career).toHaveAttribute('data-status', 'not-enabled');
    // The reports panel sits on the same page, for the same profile.
    expect(screen.getByRole('heading', { name: 'Reports' })).toBeInTheDocument();
    expect(screen.getByText(/Download a PDF of the saved Kundali for Asha/)).toBeInTheDocument();
  });
});

describe('KundaliReports — request, read and download through the Star API', () => {
  it('requests the report, shows its failures by code, and downloads the PDF with a fresh lease', async () => {
    const posted: unknown[] = [];
    const downloads: string[] = [];
    const saved: { name: string; type: string; size: number }[] = [];
    server.use(
      http.post(api('/kundali/:profileId/reports'), async ({ request }) => {
        posted.push(await request.json());
        return HttpResponse.json(readyReport(), { status: 202 });
      }),
      // The re-read issues a fresh lease; the download must use THAT one, not the stale lease from the POST.
      http.get(api(`/kundali/:profileId/reports/:reportId`), () =>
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
        return new HttpResponse(new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }), {
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
    );

    renderWithProviders(
      <KundaliReports
        profileId={PROFILE_ID}
        profileName="Asha"
        profileRevision={3}
        save={(blob, name) => saved.push({ name, type: blob.type, size: blob.size })}
      />,
      { auth: auth() },
    );

    screen.getByRole('button', { name: /generate report/i }).click();
    const surface = await screen.findByTestId('report-surface');
    expect(posted).toEqual([{ variant: 'short', sections: ['overview', 'planets', 'dashas'] }]);
    expect(within(surface).getByTestId('report-failures')).toHaveTextContent(
      'Dashas: no content was available for this section, and the report says so.',
    );

    within(surface)
      .getByRole('button', { name: /download this report/i })
      .click();
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(downloads).toEqual([`${lease + 60}|true`]);
    expect(saved[0]).toMatchObject({ name: 'kundali-report-short-r3.pdf', size: '%PDF-1.4 test'.length });
  });

  it('says the download failed when the lease is refused (410), and keeps the control', async () => {
    server.use(
      http.post(api('/kundali/:profileId/reports'), () => HttpResponse.json(readyReport(), { status: 202 })),
      http.get(api(`/kundali/:profileId/reports/:reportId`), () => HttpResponse.json(readyReport())),
      http.get(api('/kundali/:profileId/reports/:reportId/download'), () =>
        HttpResponse.json(
          { title: 'Gone', status: 410 },
          { status: 410, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    );

    renderWithProviders(
      <KundaliReports profileId={PROFILE_ID} profileName="Asha" profileRevision={3} save={() => undefined} />,
      { auth: auth() },
    );

    screen.getByRole('button', { name: /generate report/i }).click();
    (await screen.findByRole('button', { name: /download this report/i })).click();
    expect(await screen.findByText(/could not be downloaded/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /download this report/i })).toBeEnabled();
  });

  it('shows a renderer-unavailable report as an explained failure, never as a download', async () => {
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

    renderWithProviders(
      <KundaliReports profileId={PROFILE_ID} profileName="Asha" profileRevision={3} save={() => undefined} />,
      { auth: auth() },
    );

    screen.getByRole('button', { name: /generate report/i }).click();
    expect(await screen.findByTestId('report-download-unavailable')).toHaveTextContent(
      /report generation is not available on this service yet/,
    );
    expect(screen.queryByRole('button', { name: /download this report/i })).not.toBeInTheDocument();
  });
});
