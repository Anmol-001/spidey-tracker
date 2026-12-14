import { test, expect } from '@playwright/test';
import { ADMIN, RESPONDER, apiAuth, reportIncidentViaApi, signIn, unique } from './helpers';

test.use({ extraHTTPHeaders: { 'X-Forwarded-For': '10.0.0.4' } });

test('the reporter is told live when their report is assigned and work starts', async ({
  page,
  request,
}) => {
  const title = `Garbage pile ${unique()}`;
  const { id, email } = await reportIncidentViaApi(request, title);
  await signIn(page, email);

  const admin = await apiAuth(request, ADMIN.email);
  const users = await request.get('/api/v1/users?role=responder&limit=100', { headers: admin });
  const responderId: string = (await users.json()).data.items.find(
    (u: { email: string }) => u.email === RESPONDER.email,
  ).id;
  const notice = page.locator('[aria-live="polite"]');

  // Assign again until the page's socket has connected and the notice shows
  await expect(async () => {
    const assigned = await request.patch(`/api/v1/incidents/${id}/assign`, {
      headers: admin,
      data: { responderId },
    });
    expect(assigned.status()).toBe(200);
    await expect(notice).toContainText('A field officer was assigned to your report:', {
      timeout: 2000,
    });
  }).toPass();

  const started = await request.patch(`/api/v1/incidents/${id}/status`, {
    headers: await apiAuth(request, RESPONDER.email),
    data: { status: 'in_progress' },
  });
  expect(started.status()).toBe(200);
  await expect(notice).toContainText('Work started on your report:');

  await notice.getByRole('link', { name: title }).click();
  await expect(page).toHaveURL(new RegExp(`/incidents/${id}$`));
});
