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
