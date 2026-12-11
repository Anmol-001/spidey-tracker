import { test, expect } from '@playwright/test';
import { ADMIN, reportIncidentViaApi, signIn, unique } from './helpers';

test.use({
  extraHTTPHeaders: { 'X-Forwarded-For': '10.0.0.3' },
  permissions: ['geolocation'],
});

test('the map clusters incidents and scans the area around the user', async ({ page, request }) => {
  // A random spot in the Southern Ocean, so reruns against a reused server never overlap
  const home = { latitude: -55 - Math.random() * 10, longitude: -150 + Math.random() * 100 };
  const tag = unique();
  // Two reports from the same spot, and one about 11 km north
  await reportIncidentViaApi(request, `Iceberg sighting ${tag}`, home);
  await reportIncidentViaApi(request, `Iceberg drifting ${tag}`, home);
  await reportIncidentViaApi(request, `Distress flare ${tag}`, {
    ...home,
    latitude: home.latitude + 0.1,
  });
  await page.context().setGeolocation(home);

  await signIn(page, ADMIN.email);
  await page.getByRole('button', { name: 'Map' }).click();
  await expect(page.getByRole('button', { name: /incidents, zoom in/ }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Scan near me' }).click();
  const caption = page.getByText(/matching incidents? in this area/);
  await expect(caption).toHaveText('2 matching incidents in this area within 5 km of you.');
  await expect(
    page.getByRole('button', { name: '2 incidents, zoom in', exact: true }),
  ).toBeVisible();

  await page.getByLabel('Scan radius').selectOption('25');
  await expect(caption).toHaveText('3 matching incidents in this area within 25 km of you.');

  await page.getByRole('button', { name: 'Stop scan' }).click();
  await expect(caption).not.toContainText('of you');
});
