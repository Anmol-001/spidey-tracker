import { test, expect } from '@playwright/test';
import { ADMIN, PNG, RESPONDER, reportIncidentViaApi, signIn, signOut, unique } from './helpers';

test.use({ extraHTTPHeaders: { 'X-Forwarded-For': '10.0.0.2' } });

test('an admin assigns an issue; the field officer triages, proves the fix, resolves and sees the dashboard', async ({
  page,
  request,
}) => {
  const { id: incidentId } = await reportIncidentViaApi(request, `Overflowing drain ${unique()}`);

  await signIn(page, ADMIN.email);
  await page.goto(`/incidents/${incidentId}`);
  await page.getByLabel('Assign to').selectOption({ label: RESPONDER.username });
  await page.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(page.getByText(`Assigned to ${RESPONDER.username} by you`)).toBeVisible();
  await signOut(page);

  await signIn(page, RESPONDER.email);
  await page.goto(`/incidents/${incidentId}`);
  await page.getByRole('button', { name: 'Verify report' }).click();
  await expect(page.getByText('Marked verified by you')).toBeVisible();
  await page.getByLabel('Severity').selectOption('critical');
  await expect(page.getByText('Critical severity')).toBeVisible();
  await page.getByRole('button', { name: 'Start work' }).click();
  await expect(page.getByText('Open → In progress by you')).toBeVisible();
  // Resolving waits for a photo of the finished work
  await expect(page.getByRole('button', { name: 'Mark resolved' })).toBeDisabled();
  await page
    .getByLabel(/^Add after photos/)
    .setInputFiles({ name: 'after.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByRole('img', { name: /^After photo 1 of/ })).toBeVisible();
  await page.getByRole('button', { name: 'Mark resolved' }).click();
  await expect(page.getByText('In progress → Resolved by you')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('cell', { name: RESPONDER.username })).toBeVisible();
});

test('an admin deletes an issue', async ({ page, request }) => {
  const title = `Duplicate report ${unique()}`;
  const { id: incidentId } = await reportIncidentViaApi(request, title);

  await signIn(page, ADMIN.email);
  await page.goto(`/incidents/${incidentId}`);
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Delete issue' }).click();

  await expect(page).toHaveURL(/\/incidents$/);
  await expect(page.getByText(title)).toHaveCount(0);
  await page.goto(`/incidents/${incidentId}`);
  await expect(page.getByText('Issue not found.')).toBeVisible();
});
