import { type ReportResponse, reportSectionsForVariant } from '@myvedicstar/contracts';
import { kundaliResponse, PROFILE, PROFILE_DETAIL } from '@myvedicstar/testing/kundali/backend';
import type { Page } from '@playwright/test';

/** Serves the shared synthetic Kundali backend by route interception. */
export async function withKundaliBackend(page: Page) {
  await page.route('**/api/v1/vedic-profiles**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (/\/vedic-profiles\/[0-9a-f-]+$/.test(path)) return route.fulfill({ json: PROFILE_DETAIL });
    return route.fulfill({ json: [PROFILE] });
  });
  await page.route('**/api/v1/kundali/**', (route) => {
    return route.fulfill({ json: kundaliResponse(new URL(route.request().url())) });
  });
}

/** A finished PDF report for the shared profile. */
export const REPORT: ReportResponse = {
  reportId: '0b8f1c52-3d6e-4a7b-9c10-2e5f7a9b1c3d',
  profileId: PROFILE.id,
  variant: 'detailed',
  sections: [...reportSectionsForVariant('detailed')],
  status: 'ready',
  revision: 0,
  requestedAtUtc: '2026-12-22T10:00:00Z',
  completedAtUtc: '2026-12-22T10:00:04Z',
  failures: [],
  downloadUrl: '/api/v1/kundali/report/download?expires=1893456000',
  downloadExpiresAtUtc: '2030-01-01T00:00:00Z',
};
