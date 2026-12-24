import { readFile } from 'node:fs/promises';

import { REPORT, withKundaliBackend } from '../../../apps/web/e2e/kundali-backend';
import { expect, expectAccessible, expectKnownViolation, test, withSavedLocation } from '../support/fixtures';

const PDF = Buffer.from('%PDF-1.4\n%synthetic\n%%EOF');

test.describe('Kundali PDF report', () => {
  test.beforeEach(async ({ page }) => {
    await withSavedLocation(page);
    await withKundaliBackend(page);
  });

  test('is requested once, waits until ready and downloads', async ({
    page,
    kundaliReports,
    violations,
  }, testInfo) => {
    const requested: unknown[] = [];
    const running = { ...REPORT, status: 'running', completedAtUtc: null };
    let reads = 0;
    await page.route('**/api/v1/kundali/*/reports**', (route) => {
      if (route.request().method() === 'POST') {
        requested.push(route.request().postDataJSON());
        return route.fulfill({ status: 202, json: running });
      }
      reads += 1;
      return route.fulfill({ json: reads === 1 ? running : REPORT });
    });
    await page.route('**/api/v1/kundali/*/reports/*/download**', (route) =>
      route.fulfill({ contentType: 'application/pdf', body: PDF }),
    );
    await kundaliReports.open();
    await kundaliReports.generateButton('Full Kundali report').click();
    await expect(kundaliReports.progress()).toBeVisible();
    await expect(kundaliReports.generateButton('Summary report')).toBeDisabled();
    // The page waits two seconds between reads; the page's clock is simulated.
    await page.clock.runFor(2_500);
    await page.clock.runFor(2_500);
    await expect(kundaliReports.downloadLink()).toBeVisible();
    expect(requested).toEqual([{ variant: 'detailed', sections: REPORT.sections }]);
    await expectAccessible(page);

    const downloading = page.waitForEvent('download');
    await kundaliReports.downloadLink().click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe('kundali-report-full-r0.pdf');
    expect(await readFile(await download.path())).toEqual(PDF);

    if (testInfo.project.name === 'webkit') {
      // Known problem UI-2: the page's own frame-ancestors rule blocks the preview in Safari's engine.
      testInfo.annotations.push({ type: 'known-problem', description: 'UI-2' });
      await expectKnownViolation(violations, /blob:.*frame-ancestors/);
    }
  });

  test('says why a report failed and offers another try', async ({ page, kundaliReports }) => {
    await page.route('**/api/v1/kundali/*/reports', (route) =>
      route.fulfill({
        json: {
          ...REPORT,
          status: 'failed',
          failures: [
            { section: 'overview', code: 'renderer-unavailable', detail: 'renderer: connection refused' },
          ],
          downloadUrl: null,
          downloadExpiresAtUtc: null,
        },
      }),
    );
    await kundaliReports.open();
    await kundaliReports.generateButton('Summary report').click();
    await expect(kundaliReports.problem()).toContainText('reports cannot be produced right now');
    await expect(page.locator('body')).not.toContainText('connection refused');
    await expect(kundaliReports.problem().getByRole('button')).toBeEnabled();
    await expect(kundaliReports.downloadLink()).toHaveCount(0);
  });

  test('explains a service error', async ({ page, kundaliReports }) => {
    await page.route('**/api/v1/kundali/*/reports', (route) => route.fulfill({ status: 500, body: '' }));
    await kundaliReports.open();
    await kundaliReports.generateButton('Full Kundali report').click();
    await expect(kundaliReports.problem()).toContainText('The report could not be prepared.');
    await expect(kundaliReports.generateButton('Summary report')).toBeEnabled();
  });
});
