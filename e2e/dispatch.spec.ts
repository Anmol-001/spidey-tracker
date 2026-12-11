import { test, expect } from '@playwright/test';
import { ADMIN, RESPONDER, reportIncidentViaApi, signIn, signOut, unique } from './helpers';

test.use({ extraHTTPHeaders: { 'X-Forwarded-For': '10.0.0.2' } });

test('an admin assigns an incident; the responder triages, resolves and sees the dashboard', async ({
  page,
  request,
}) => {
  const incidentId = await reportIncidentViaApi(request, `Warehouse fire ${unique()}`);

  await signIn(page, ADMIN.email);
  await page.goto(`/incidents/${incidentId}`);
  await page.getByLabel('Assign to').selectOption({ label: RESPONDER.username });
  await page.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(page.getByText(`Assigned to ${RESPONDER.username} by you`)).toBeVisible();
  await signOut(page);

  await signIn(page, RESPONDER.email);
  await page.goto(`/incidents/${incidentId}`);
  await page.getByLabel('Severity').selectOption('critical');
  await expect(page.getByText('Critical severity')).toBeVisible();
  await page.getByRole('button', { name: 'Start work' }).click();
  await expect(page.getByText('Open → In progress by you')).toBeVisible();
  await page.getByRole('button', { name: 'Mark resolved' }).click();
  await expect(page.getByText('In progress → Resolved by you')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('cell', { name: RESPONDER.username })).toBeVisible();
});

test('an admin deletes an incident', async ({ page, request }) => {
  const title = `Prank report ${unique()}`;
  const incidentId = await reportIncidentViaApi(request, title);

  await signIn(page, ADMIN.email);
  await page.goto(`/incidents/${incidentId}`);
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Delete incident' }).click();

  await expect(page).toHaveURL(/\/incidents$/);
  await expect(page.getByText(title)).toHaveCount(0);
  await page.goto(`/incidents/${incidentId}`);
  await expect(page.getByText('Incident not found.')).toBeVisible();
});

test('the map view loads the incidents in the visible area', async ({ page, request }) => {
  await reportIncidentViaApi(request, `Map marker ${unique()}`);

  await signIn(page, ADMIN.email);
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.getByText(/in this area\./)).toBeVisible();
});
