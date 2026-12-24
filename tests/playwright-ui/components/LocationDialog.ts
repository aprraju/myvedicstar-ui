import type { Page } from '@playwright/test';

/** The shared "Choose your location" dialog, opened by the header and by forms that need a place. */
export class LocationDialog {
  constructor(private readonly page: Page) {}

  readonly dialog = () => this.page.getByRole('dialog', { name: 'Choose your location' });

  async choose(place: string) {
    const dialog = this.dialog();
    await dialog.getByLabel('City, ZIP code or coordinates').fill(place);
    await dialog.getByRole('button', { name: 'Search', exact: true }).click();
    await dialog.getByRole('button', { name: 'Use this location' }).click();
    await dialog.waitFor({ state: 'hidden' });
  }
}
