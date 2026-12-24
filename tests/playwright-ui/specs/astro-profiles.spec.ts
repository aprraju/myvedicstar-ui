import {
  expect,
  expectAccessible,
  expectNoSidewaysScroll,
  test,
  withSavedLocation,
} from '../support/fixtures';
import { SAVED_PROFILE, withProfilesBackend } from '../support/profiles-backend';

test.describe('Astro Profiles', () => {
  test.beforeEach(({ page }) => withSavedLocation(page));

  test('creates a profile with the chosen birth place and its time zone', async ({ page, astroProfiles }) => {
    const backend = await withProfilesBackend(page);
    await astroProfiles.open();
    await expect(astroProfiles.message('No profiles yet. Add one to get started.')).toBeVisible();
    await astroProfiles.field('Name').fill('Ravi Test');
    await expect(astroProfiles.saveButton()).toBeDisabled();
    await astroProfiles.field('Date of birth').fill('1985-01-31');
    await astroProfiles.field('Time').fill('23:05:10');
    await astroProfiles.chooseBirthPlace('Hyderabad, India');
    await astroProfiles.list('Relationship').selectOption('Father');
    await astroProfiles.saveButton().click();

    await expect(astroProfiles.message('Profile saved.')).toBeVisible();
    await expect(astroProfiles.saved('Ravi Test')).toBeVisible();
    expect(backend.created).toHaveLength(1);
    expect(backend.created[0]).toMatchObject({
      name: 'Ravi Test',
      dateOfBirth: '1985-01-31',
      birthTimeMode: 'Known',
      birthTime: '23:05:10',
      timezoneId: 'Asia/Kolkata',
      relationship: 'Father',
    });
    await expectAccessible(page);
    await expectNoSidewaysScroll(page);
  });

  test('sends no birth time when it is unknown', async ({ page, astroProfiles }) => {
    const backend = await withProfilesBackend(page, [SAVED_PROFILE]);
    await astroProfiles.open();
    await astroProfiles.saved('Asha Test').click();
    await expect(astroProfiles.field('Time')).toHaveValue(/^06:45/);
    await page.getByRole('radio', { name: 'Unknown' }).check();
    await astroProfiles.saveButton().click();
    await expect(astroProfiles.message('Profile saved.')).toBeVisible();
    expect(backend.replaced[0]).toMatchObject({
      birthTimeMode: 'Unknown',
      birthTime: null,
      birthTimeFrom: null,
      birthTimeTo: null,
      revision: 0,
    });
  });

  test('refuses an approximate time that ends before it starts', async ({ page, astroProfiles }) => {
    await withProfilesBackend(page, [SAVED_PROFILE]);
    await astroProfiles.open();
    await astroProfiles.saved('Asha Test').click();
    await expect(astroProfiles.field('Time')).toHaveValue(/^06:45/);
    await page.getByRole('radio', { name: 'Approximate' }).check();
    await astroProfiles.field('From').fill('08:00:00');
    await astroProfiles.field('To (optional)').fill('07:00:00');
    await expect(astroProfiles.main().getByRole('alert')).toBeVisible();
    await expect(astroProfiles.saveButton()).toBeDisabled();
  });

  test('keeps a change made on another device until the user has seen it', async ({
    page,
    astroProfiles,
  }) => {
    const backend = await withProfilesBackend(page, [SAVED_PROFILE]);
    await astroProfiles.open();
    await astroProfiles.saved('Asha Test').click();
    await expect(astroProfiles.field('Name')).toHaveValue('Asha Test');
    backend.changeElsewhere(SAVED_PROFILE.id, { occupation: 'Teacher' });

    await astroProfiles.field('Name').fill('Asha Changed');
    await astroProfiles.saveButton().click();
    await expect(astroProfiles.message('This profile was changed somewhere else.')).toBeVisible();
    await page.getByRole('button', { name: 'Refresh and retry' }).click();
    await expect(astroProfiles.field('Occupation')).toHaveValue('Teacher');

    await astroProfiles.field('Name').fill('Asha Changed');
    await astroProfiles.saveButton().click();
    await expect(astroProfiles.message('Profile saved.')).toBeVisible();
    expect(backend.replaced.map(({ revision }) => revision)).toEqual([0, 1]);
    expect(backend.replaced[1]).toMatchObject({ name: 'Asha Changed', occupation: 'Teacher' });
  });

  test('deletes only after confirmation', async ({ page, astroProfiles }) => {
    const backend = await withProfilesBackend(page, [SAVED_PROFILE]);
    await astroProfiles.open();
    await astroProfiles.askToDelete('Asha Test');
    await expect(astroProfiles.deleteDialog()).toContainText('Delete Asha Test? This cannot be undone.');
    await astroProfiles.deleteDialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(astroProfiles.deleteDialog()).toHaveCount(0);
    expect(backend.deleted).toEqual([]);

    await astroProfiles.askToDelete('Asha Test');
    await astroProfiles.deleteDialog().getByRole('button', { name: 'Delete' }).click();
    await expect(astroProfiles.message('Profile deleted.')).toBeVisible();
    await expect(astroProfiles.saved('Asha Test')).toHaveCount(0);
    expect(backend.deleted).toEqual([SAVED_PROFILE.id]);
  });
});
