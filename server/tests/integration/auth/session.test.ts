import { describe, it, expect } from 'vitest';
import type { Response } from 'supertest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser, createTestUser } from '../../helpers/auth.helper.js';
import { RefreshToken } from '../../../src/modules/auth/refreshToken.model.js';
import { User } from '../../../src/modules/user/user.model.js';

const PASSWORD = 'CorrectPassword123!';

/** The Set-Cookie line for the refresh cookie, if the response set one */
function refreshSetCookie(res: Response): string | undefined {
  const cookies: unknown = res.headers['set-cookie'];
  return (Array.isArray(cookies) ? (cookies as string[]) : []).find((c) =>
    c.startsWith('spidey_refresh='),
  );
}

/** The cookie as the browser sends it back: "name=value" */
function requestCookie(res: Response): string {
  const setCookie = refreshSetCookie(res);
  if (!setCookie) throw new Error('Response did not set the refresh cookie');
  return setCookie.split(';')[0]!;
}

const isCleared = (res: Response): boolean =>
  /^spidey_refresh=;.*Expires=Thu, 01 Jan 1970/.test(refreshSetCookie(res) ?? '');

async function signIn() {
  const user = await createTestUser({ password: PASSWORD });
  const res = await api
    .post('/api/v1/auth/login')
    .send({ email: user.email, password: PASSWORD })
    .expect(200);
  return { user, res, cookie: requestCookie(res) };
}

const refresh = (cookie?: string) => {
  const req = api.post('/api/v1/auth/refresh');
  return cookie ? req.set('Cookie', cookie) : req;
};

describe('Refresh-token sessions', () => {
  it('login sets an httpOnly, SameSite=Strict cookie scoped to /api/v1/auth and stores only its hash', async () => {
    const { res, cookie } = await signIn();
    const setCookie = refreshSetCookie(res)!;

    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Strict/i);
    expect(setCookie).toMatch(/Path=\/api\/v1\/auth/);
    expect(setCookie).toMatch(/Max-Age=604800/);
    // Never exposed to page scripts through the response body
    expect(res.body.data.refreshToken).toBeUndefined();
    expect(res.body.data.accessToken).toEqual(expect.any(String));

    const stored = await RefreshToken.find().lean();
    expect(stored).toHaveLength(1);
    expect(stored[0]!.tokenHash).not.toContain(cookie.split('=')[1]);
  });

  it('refresh returns a working access token and rotates the cookie', async () => {
    const { cookie } = await signIn();

    const first = await refresh(cookie).expect(200);
    const rotated = requestCookie(first);
    expect(rotated).not.toBe(cookie);

    await api
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${first.body.data.accessToken}`)
      .expect(200);

    // The rotated cookie keeps the session going
    await refresh(rotated).expect(200);
  });

  it('two refreshes racing with the same cookie both succeed and rotate it once', async () => {
    const { cookie } = await signIn();

    const results = await Promise.all([refresh(cookie), refresh(cookie)]);

    expect(results.map((r) => r.status)).toEqual([200, 200]);
    expect(results.filter((r) => refreshSetCookie(r)).length).toBe(1);
    expect(await RefreshToken.countDocuments()).toBe(2);
  });

  it('reusing a replaced token after the grace period ends the whole session', async () => {
    const { cookie } = await signIn();
    const rotated = requestCookie(await refresh(cookie).expect(200));

    // Move the rotation past the 30 s grace window
    await RefreshToken.updateMany(
      { rotatedAt: { $ne: null } },
      { $set: { rotatedAt: new Date(Date.now() - 60_000) } },
    );

    const reuse = await refresh(cookie).expect(401);
    expect(reuse.body.error.code).toBe('UNAUTHORIZED');
    expect(isCleared(reuse)).toBe(true);
    // The newer token of the same session is revoked too
    await refresh(rotated).expect(401);
    expect(await RefreshToken.countDocuments()).toBe(0);
  });

  it('logout revokes the session and clears the cookie; it is idempotent', async () => {
    const { cookie } = await signIn();

    const res = await api.post('/api/v1/auth/logout').set('Cookie', cookie).expect(204);
    expect(isCleared(res)).toBe(true);
    await refresh(cookie).expect(401);

    await api.post('/api/v1/auth/logout').expect(204);
  });

  it('rejects a missing, unknown or expired refresh token, and inactive users', async () => {
    expect((await refresh().expect(401)).body.error.code).toBe('UNAUTHORIZED');
    await refresh('spidey_refresh=not-a-real-token').expect(401);

    const expired = await signIn();
    await RefreshToken.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await refresh(expired.cookie).expect(401);

    const inactive = await signIn();
    await User.updateOne({ _id: inactive.user._id }, { $set: { isActive: false } });
    await refresh(inactive.cookie).expect(401);
  });

  it('deactivating a user deletes their sessions, so reactivation does not revive them', async () => {
    const admin = await createAuthenticatedUser('admin');
    const { user, cookie } = await signIn();
    const userUrl = `/api/v1/users/${user._id.toString()}`;

    await api.patch(userUrl).set(admin.headers).send({ isActive: false }).expect(200);
    expect(await RefreshToken.countDocuments({ userId: user._id })).toBe(0);

    await api.patch(userUrl).set(admin.headers).send({ isActive: true }).expect(200);
    await refresh(cookie).expect(401);
  });
});
