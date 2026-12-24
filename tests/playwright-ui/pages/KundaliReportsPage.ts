import type { Page } from '@playwright/test';

export class KundaliReportsPage {
  constructor(private readonly page: Page) {}

  readonly generateButton = (report: 'Full Kundali report' | 'Summary report') =>
    this.page.getByRole('button', { name: `Generate ${report}` });
  readonly progress = () => this.page.getByRole('status').filter({ hasText: 'Preparing the' });
  readonly downloadLink = () => this.page.getByRole('link', { name: 'Download PDF' });
  readonly problem = () => this.page.getByRole('alert');

  async open() {
    await this.page.goto('/kundali?view=reports');
    await this.generateButton('Full Kundali report').waitFor();
  }
}
