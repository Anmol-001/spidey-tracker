import { beforeEach, describe, it, expect, vi } from 'vitest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser } from '../../helpers/auth.helper.js';
import { User } from '../../../src/modules/user/user.model.js';
import { authRateLimiter } from '../../../src/shared/middleware/rateLimiter.js';

describe('GET /api/v1/users/me (Canonical User Profile)', () => {
  it('should return full sanitized profile with isActive and timestamps (200 OK)', async () => {
    const { user, headers } = await createAuthenticatedUser('citizen');

    const res = await api.get('/api/v1/users/me').set(headers).expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('User profile retrieved successfully');
    expect(res.body.data).toBeDefined();
    expect(res.body.data.id).toBe(user._id.toString());
    expect(res.body.data.username).toBe(user.username);
    expect(res.body.data.email).toBe(user.email);
    expect(res.body.data.role).toBe('citizen');
    expect(res.body.data.isActive).toBe(true);
    expect(res.body.data.createdAt).toBeDefined();
    expect(res.body.data.updatedAt).toBeDefined();

    // Data sanitization assertions
    expect(res.body.data.passwordHash).toBeUndefined();
    expect(res.body.data.password).toBeUndefined();
    expect(res.body.data.__v).toBeUndefined();
  });

  it('should execute exactly one database lookup during profile retrieval', async () => {
    const { headers } = await createAuthenticatedUser('citizen');

    const findByIdSpy = vi.spyOn(User, 'findById');

    await api.get('/api/v1/users/me').set(headers).expect(200);

    // Exactly 1 lookup performed in authenticateUser, 0 in userController.getCurrentUser
    expect(findByIdSpy).toHaveBeenCalledTimes(1);

    findByIdSpy.mockRestore();
  });

  it('should reject unauthenticated request with 401 Unauthorized', async () => {
    const res = await api.get('/api/v1/users/me').expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('should reject requests with token belonging to an inactive user (401 Unauthorized)', async () => {
    const { headers } = await createAuthenticatedUser('citizen', { isActive: false });

    const res = await api.get('/api/v1/users/me').set(headers).expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('PATCH /api/v1/users/me', () => {
  // These tests make more password attempts than the limiter allows one client per minute
  beforeEach(() => authRateLimiter.resetKey('127.0.0.1'));

  const currentPassword = 'StrongPassword123!';
  const login = (email: string, password: string) =>
    api.post('/api/v1/auth/login').send({ email, password });

  it('changes the username and email', async () => {
    const { headers } = await createAuthenticatedUser('citizen');
    const res = await api
      .patch('/api/v1/users/me')
      .set(headers)
      .send({ currentPassword, username: 'new_name', email: 'New.Name@CivicPulse.test' })
      .expect(200);

    expect(res.body.data).toMatchObject({
      username: 'new_name',
      email: 'new.name@civicpulse.test',
    });
    expect(res.body.data.passwordHash).toBeUndefined();
    await login('new.name@civicpulse.test', currentPassword).expect(200);
  });

  it('changes the password and ends every existing session', async () => {
    const { user, headers } = await createAuthenticatedUser('citizen');
    const cookie = (await login(user.email, currentPassword).expect(200)).headers[
      'set-cookie'
    ] as unknown as string[];
    const newPassword = 'EvenStronger456!';

    await api
      .patch('/api/v1/users/me')
      .set(headers)
      .send({ currentPassword, newPassword })
      .expect(200);

    await api.post('/api/v1/auth/refresh').set('Cookie', cookie).expect(401);
    await login(user.email, currentPassword).expect(401);
    await login(user.email, newPassword).expect(200);
  });

  it('rejects a wrong current password, a taken name or email, and empty or forbidden changes', async () => {
    const other = await createAuthenticatedUser('citizen');
    const { user, headers } = await createAuthenticatedUser('citizen');
    const patch = (body: Record<string, unknown>) =>
      api.patch('/api/v1/users/me').set(headers).send(body);

    await patch({ currentPassword: 'Wrong123!', username: 'hijacked' }).expect(403);
    const name = await patch({ currentPassword, username: other.user.username }).expect(409);
    expect(name.body.message).toBe('This username is already taken.');
    const email = await patch({ currentPassword, email: other.user.email }).expect(409);
    expect(email.body.message).toBe('An account with this email already exists.');
    await patch({ currentPassword }).expect(400);
    await patch({ currentPassword, newPassword: 'weak' }).expect(400);
    await patch({ currentPassword, role: 'admin' }).expect(400);
    await api.patch('/api/v1/users/me').send({ currentPassword }).expect(401);

    const unchanged = await User.findById(user._id).lean();
    expect(unchanged).toMatchObject({ username: user.username, role: 'citizen' });
  });
});
