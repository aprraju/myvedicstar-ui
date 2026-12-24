import { expect, expectAccessible, expectNoSidewaysScroll, test } from '../support/fixtures';

const MESSAGE = {
  name: 'Asha Test',
  email: 'asha@example.com',
  reason: 'panchang',
  subject: 'Sunrise time',
  message: 'The sunrise shown for my city looks late.',
};

test.describe('contact form', () => {
  test('explains every missing field and sends nothing', async ({ page, contactPage, apiRequests }) => {
    await contactPage.open();
    await contactPage.submitButton().click();
    for (const error of [
      'Enter your name.',
      'Enter a valid email address, like name@example.com.',
      'Choose a reason.',
      'Enter a subject without line breaks.',
      'Write at least 10 characters.',
    ]) {
      await expect(page.getByText(error)).toBeVisible();
    }
    await expect(contactPage.field('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(apiRequests.filter((url) => url.pathname.endsWith('/email/send'))).toEqual([]);
    await expectAccessible(page);
    await expectNoSidewaysScroll(page);
  });

  test('sends the message once and confirms it', async ({ page, contactPage }) => {
    const sent: unknown[] = [];
    await page.route('**/api/v1/email/send', async (route) => {
      sent.push(route.request().postDataJSON());
      await route.fulfill({ status: 202, body: '' });
    });
    await contactPage.open();
    await contactPage.fill(MESSAGE);
    await contactPage.submitButton().click();
    await expect(contactPage.heading('Thank you')).toBeFocused();
    expect(sent).toEqual([
      {
        email: MESSAGE.email,
        reason: MESSAGE.reason,
        phoneNumber: null,
        subject: MESSAGE.subject,
        message: MESSAGE.message,
        type: 'ContactUs',
      },
    ]);
    await page.getByRole('button', { name: 'Send another message' }).click();
    await expect(contactPage.field('Message')).toHaveValue('');
    await expect(contactPage.field('Email')).toHaveValue(MESSAGE.email);
  });

  test('keeps the text when sending fails, and a second try works', async ({ page, contactPage }) => {
    let status = 503;
    await page.route('**/api/v1/email/send', (route) => route.fulfill({ status, body: '' }));
    await contactPage.open('technical');
    await expect(contactPage.heading('Report an Issue')).toBeVisible();
    await expect(contactPage.field('Reason')).toHaveValue('technical');
    await contactPage.fill({ ...MESSAGE, reason: '' });
    await contactPage.submitButton().click();
    await expect(contactPage.alert()).toBeVisible();
    await expect(contactPage.field('Message')).toHaveValue(MESSAGE.message);
    status = 202;
    await contactPage.submitButton().click();
    await expect(contactPage.heading('Thank you')).toBeVisible();
  });
});
