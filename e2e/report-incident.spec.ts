import { test, expect } from '@playwright/test';
import { PASSWORD, PNG, unique } from './helpers';

test.use({
  extraHTTPHeaders: { 'X-Forwarded-For': '10.0.0.1' },
  geolocation: { latitude: 40.7484, longitude: -73.9857 },
  permissions: ['geolocation'],
});

test('a citizen registers, reports an incident with a photo and edits the report', async ({
  page,
}) => {
  const id = unique();
  await page.goto('/register');
  await page.getByLabel('Username', { exact: true }).fill(`spotter_${id}`);
  await page.getByLabel('Email', { exact: true }).fill(`spotter_${id}@e2e.test`);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/incidents$/);

  await page.getByRole('link', { name: 'Report incident' }).click();
  const title = `Web-slinger sighting ${id}`;
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('What happened?').fill('Spotted swinging between the towers by the park.');
  await page.getByLabel('Category', { exact: true }).selectOption('other');
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByLabel('Latitude', { exact: true })).toHaveValue('40.7484');
  await expect(page.getByLabel('Longitude', { exact: true })).toHaveValue('-73.9857');
  await page
    .getByLabel(/^Photos/)
    .setInputFiles({ name: 'sighting.png', mimeType: 'image/png', buffer: PNG });
  await page.getByRole('button', { name: 'Submit report' }).click();

  await expect(page).toHaveURL(/\/incidents\/[0-9a-f]{24}$/);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByRole('img', { name: `Photo 1 of ${title}` })).toBeVisible();

  await page.getByRole('link', { name: 'Edit report' }).click();
  await page.getByLabel('Title', { exact: true }).fill(`${title} confirmed`);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: `${title} confirmed` })).toBeVisible();
  await expect(page.getByText('Updated title by you')).toBeVisible();
});
