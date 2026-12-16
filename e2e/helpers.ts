import { expect, type APIRequestContext, type Page } from '@playwright/test';
import accounts from './accounts.json';

// Seeded by start-server.mjs
export const PASSWORD = accounts.password;
export const ADMIN = accounts.admin;
export const RESPONDER = accounts.responder;

// 1×1 PNG: the browser re-encodes it to JPEG before upload, like any photo
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/** Unique suffix, so reruns against a reused server never collide */
export const unique = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/incidents$/);
}

export async function signOut(page: Page): Promise<void> {
  // Sign out lives in the account menu, opened from the username in the header
  await page.getByRole('button', { name: /account menu/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

/** Signs in through the API; returns the Authorization header */
export async function apiAuth(
  request: APIRequestContext,
  email: string,
): Promise<{ Authorization: string }> {
  const res = await request.post('/api/v1/auth/login', { data: { email, password: PASSWORD } });
  expect(res.ok()).toBe(true);
  return { Authorization: `Bearer ${(await res.json()).data.accessToken}` };
}

/** Arrange step: a fresh citizen reports an incident through the API */
export async function reportIncidentViaApi(
  request: APIRequestContext,
  title: string,
  at = { latitude: 18.5204, longitude: 73.8567 },
): Promise<{ id: string; email: string }> {
  const id = unique();
  const citizen = { username: `citizen_${id}`, email: `citizen_${id}@e2e.test` };
  expect(
    (
      await request.post('/api/v1/auth/register', { data: { ...citizen, password: PASSWORD } })
    ).status(),
  ).toBe(201);

  const res = await request.post('/api/v1/incidents', {
    headers: await apiAuth(request, citizen.email),
    data: { title, description: 'Reported by the end-to-end suite.', category: 'garbage', ...at },
  });
  expect(res.status()).toBe(201);
  return { id: (await res.json()).data.id, email: citizen.email };
}
