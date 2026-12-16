import { test, expect } from '@playwright/test';
import { ADMIN, PASSWORD, reportIncidentViaApi, signIn, signOut, unique } from './helpers';

test.use({ extraHTTPHeaders: { 'X-Forwarded-For': '10.0.0.5' } });

test('a user renames their account, changes the password and stays signed in', async ({
  page,
  request,
}) => {
  const { email } = await reportIncidentViaApi(request, `Loose manhole cover ${unique()}`);
  const username = `renamed_${unique()}`;
  const newPassword = 'Changed456!';
  await signIn(page, email);

  await page.goto('/account');
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel(/^New password/).fill(newPassword);
  await page.getByLabel('Confirm new password', { exact: true }).fill(newPassword);
  await page.getByLabel('Current password', { exact: true }).fill('not-the-password');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Current password is incorrect')).toBeVisible();

  await page.getByLabel('Current password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Your changes were saved.')).toBeVisible();
  // The header's account menu shows the new name
  await expect(
    page.getByRole('button', { name: new RegExp(`${username}.*account menu`) }),
  ).toBeVisible();

  // The old session was revoked, so surviving a reload proves the new one took over
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
  await signOut(page);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/incidents$/);
});

test('an admin watches live system readings', async ({ page }) => {
  await signIn(page, ADMIN.email);
  await page.getByRole('link', { name: 'System' }).click();
  await expect(page.getByText('Database response')).toBeVisible();
  await expect(page.getByText(/^[\d.]+ ms$/)).toBeVisible();

  const lastReading = page.getByText(/^Last reading at/);
  const first = (await lastReading.textContent()) ?? '';
  await expect(lastReading).not.toHaveText(first);
});
