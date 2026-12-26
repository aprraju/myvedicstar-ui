import { PROFILE } from '@myvedicstar/testing/kundali/backend';

import { expect, test } from './fixtures';
import { withKundaliBackend } from './kundali-backend';

/** The browser opens at most six connections to the API, so a request per section makes the sections queue. */
test('opening a Kundali reads its sections in one request', async ({ page }) => {
  await withKundaliBackend(page);
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (request.method() === 'GET' && url.pathname.includes(`/kundali/${PROFILE.id}`)) {
      requests.push(url.pathname.split(PROFILE.id)[1]! + decodeURIComponent(url.search));
    }
  });
  await page.goto(`/kundali?profile=${PROFILE.id}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect
    .poll(() => requests)
    .toContain('/sections?include=overview,planets,charts:1,charts:9,bala,ashtakavarga,transits,varshaphal');
  await page.waitForLoadState('networkidle');

  // Yogas may wait for the rule engine, the dasha system comes from the settings, and this backend has no overview.
  const alone = requests.filter((request) => !request.startsWith('/sections?'));
  expect(alone.filter((request) => !/^\/(overview|sections\/(yogas|dashas))/.test(request))).toEqual([]);
});
