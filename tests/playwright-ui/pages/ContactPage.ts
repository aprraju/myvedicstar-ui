import type { Page } from '@playwright/test';

export class ContactPage {
  constructor(private readonly page: Page) {}

  readonly heading = (name: string) => this.page.getByRole('heading', { level: 1, name });
  readonly field = (label: string) => this.page.getByRole('main').getByLabel(label, { exact: true });
  readonly submitButton = () => this.page.getByRole('main').getByRole('button', { name: 'Submit' });
  readonly alert = () => this.page.getByText("We couldn't send your message. Please try again.");

  async open(reason?: 'feedback' | 'technical') {
    await this.page.goto(reason ? `/contact?reason=${reason}` : '/contact');
  }

  async fill(values: { name: string; email: string; reason?: string; subject: string; message: string }) {
    await this.field('Name').fill(values.name);
    await this.field('Email').fill(values.email);
    if (values.reason) await this.field('Reason').selectOption(values.reason);
    await this.field('Subject').fill(values.subject);
    await this.field('Message').fill(values.message);
  }
}
