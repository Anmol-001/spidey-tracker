import { test, expect } from '@playwright/test';
import { reportIncidentViaApi, signIn, unique } from './helpers';

test.use({ extraHTTPHeaders: { 'X-Forwarded-For': '10.0.0.6' } });

test('a neighbour backs a report with "Me too" and can take it back', async ({ page, request }) => {
  const title = `Streetlight out ${unique()}`;
  const { id } = await reportIncidentViaApi(request, title);
  // A second resident (their own report is just how the helper creates an account)
  const { email: neighbour } = await reportIncidentViaApi(request, `Other issue ${unique()}`);

  await signIn(page, neighbour);
  await page.goto(`/incidents/${id}`);
  await expect(page.getByText('No one has backed this yet.')).toBeVisible();

  const meToo = page.getByRole('button', { name: 'Me too' });
  await meToo.click();
  await expect(page.getByText('You backed this.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'You backed this' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // The list shows the count too, and the support survives a reload
  await page.goto('/incidents?sort=most_supported');
  await expect(
    page.getByRole('link', { name: new RegExp(title) }).getByText(/1 resident backed this/),
  ).toBeVisible();

  await page.goto(`/incidents/${id}`);
  await page.getByRole('button', { name: 'You backed this' }).click();
  await expect(page.getByText('No one has backed this yet.')).toBeVisible();
});
