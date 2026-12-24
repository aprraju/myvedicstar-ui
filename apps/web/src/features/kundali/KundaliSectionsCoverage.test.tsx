import { balaComplete } from '@myvedicstar/testing/kundali/bala';
import { capabilitiesFixture } from '@myvedicstar/testing/kundali/capabilities';
import { chartComputed } from '@myvedicstar/testing/kundali/charts';
import { overviewComplete } from '@myvedicstar/testing/kundali/overview';
import { planetsEnginePartial } from '@myvedicstar/testing/kundali/planets';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createInMemoryAuthClient } from '../../shared/auth';
import { TEST_API_BASE_URL } from '../../test/msw/handlers';
import { server } from '../../test/msw/server';
import { renderWithProviders } from '../../test/render';
import { KundaliSections } from './KundaliSections';

const api = (path: string) => `${TEST_API_BASE_URL}/api/v1${path}`;
const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const signedIn = () => createInMemoryAuthClient({ user: { id: 'u1', displayName: 'Asha' } });

/**
 * The overview, divisional charts, planets and bala sections were built and tested in isolation but never mounted on the
 * Kundali page, so production showed none of them. This pins that each is reachable from the page and reads its own
 * endpoint.
 */
describe('KundaliSections — every built section is on the page', () => {
  it('renders overview, charts, planets and bala from their own endpoints', async () => {
    const chartRequests: string[] = [];
    server.use(
      http.get(api('/kundali/:profileId/overview'), () => HttpResponse.json(overviewComplete)),
      http.get(api('/kundali/capabilities'), () => HttpResponse.json(capabilitiesFixture)),
      http.get(api('/kundali/:profileId/sections/charts'), ({ request }) => {
        chartRequests.push(new URL(request.url).searchParams.get('divisional') ?? '');
        return HttpResponse.json(chartComputed);
      }),
      http.get(api('/kundali/:profileId/sections/planets'), () => HttpResponse.json(planetsEnginePartial)),
      http.get(api('/kundali/:profileId/sections/bala'), () => HttpResponse.json(balaComplete)),
    );
    renderWithProviders(<KundaliSections profileId={PROFILE_ID} timeZoneId="UTC" />, { auth: signedIn() });

    expect(await screen.findByRole('region', { name: 'Birth details' })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Charts' })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Planetary detail' })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Shadbala and Bhava Bala' })).toBeInTheDocument();

    // The Rashi chart is requested by default, as the number of the division and not its label.
    await waitFor(() => expect(chartRequests).toContain('1'));
    const charts = screen.getByRole('region', { name: 'Charts' });
    expect(within(charts).getByTestId('division-picker')).toBeInTheDocument();
  });

  it('requests the chart the reader picks', async () => {
    const chartRequests: string[] = [];
    server.use(
      http.get(api('/kundali/capabilities'), () => HttpResponse.json(capabilitiesFixture)),
      http.get(api('/kundali/:profileId/sections/charts'), ({ request }) => {
        chartRequests.push(new URL(request.url).searchParams.get('divisional') ?? '');
        return HttpResponse.json(chartComputed);
      }),
    );
    renderWithProviders(<KundaliSections profileId={PROFILE_ID} timeZoneId="UTC" />, { auth: signedIn() });

    const option = await screen.findByTestId('division-option-D9');
    await userEvent.setup().click(option);

    await waitFor(() => expect(chartRequests).toContain('9'));
  });
});
