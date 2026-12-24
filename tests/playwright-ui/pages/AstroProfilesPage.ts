import type { Page } from '@playwright/test';

import { LocationDialog } from '../components/LocationDialog';

export class AstroProfilesPage {
  readonly locationDialog: LocationDialog;

  constructor(private readonly page: Page) {
    this.locationDialog = new LocationDialog(page);
  }

  readonly main = () => this.page.getByRole('main');
  readonly field = (label: string) => this.main().getByLabel(label, { exact: true });
  /** A list wrapped by its label: the label's text also holds the options, so it is found by role. */
  readonly list = (name: string) => this.main().getByRole('combobox', { name, exact: true });
  readonly saveButton = () => this.main().getByRole('button', { name: 'Save', exact: true });
  readonly message = (text: string) => this.main().getByText(text);
  readonly deleteDialog = () => this.page.getByRole('alertdialog');

  /** The button that opens a saved profile; its accessible name is the profile name, then the relationship. */
  readonly saved = (name: string) => this.main().getByRole('button', { name: new RegExp(`^${name}`) });

  async open() {
    await this.page.goto('/astro-profiles');
    await this.page.getByRole('heading', { level: 1, name: 'Astro Profiles' }).waitFor();
  }

  async chooseBirthPlace(place: string) {
    await this.main()
      .getByRole('button', { name: /^(Choose location|Change location)/ })
      .click();
    await this.locationDialog.choose(place);
  }

  async askToDelete(name: string) {
    await this.main()
      .getByRole('button', { name: `Delete ${name}` })
      .click();
  }
}
