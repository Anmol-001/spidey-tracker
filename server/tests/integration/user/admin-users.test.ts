import { describe, it, expect, beforeEach } from 'vitest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser, createTestUser } from '../../helpers/auth.helper.js';
import { User } from '../../../src/modules/user/user.model.js';
import { userService } from '../../../src/modules/user/user.service.js';

type Auth = Awaited<ReturnType<typeof createAuthenticatedUser>>;

describe('Admin user management', () => {
  let admin: Auth;
  let citizen: Auth;
  let responder: Auth;

  beforeEach(async () => {
    admin = await createAuthenticatedUser('admin');
    citizen = await createAuthenticatedUser('citizen');
    responder = await createAuthenticatedUser('responder');
  });

  describe('GET /api/v1/users', () => {
    it('lists users newest first with pagination and no sensitive fields (200)', async () => {
      const res = await api.get('/api/v1/users').set(admin.headers).expect(200);

      expect(res.body.message).toBe('Users retrieved successfully');
      expect(res.body.data.pagination).toMatchObject({ page: 1, limit: 20, total: 3 });
      expect(res.body.data.items[0].id).toBe(responder.user._id.toString());
      for (const item of res.body.data.items) {
        expect(item.passwordHash).toBeUndefined();
        expect(item._id).toBeUndefined();
      }
    });

    it('filters by role and isActive', async () => {
      await createTestUser({ role: 'responder', isActive: false });

      const all = await api.get('/api/v1/users?role=responder').set(admin.headers).expect(200);
      const active = await api
        .get('/api/v1/users?role=responder&isActive=true')
        .set(admin.headers)
        .expect(200);
      const inactive = await api.get('/api/v1/users?isActive=false').set(admin.headers).expect(200);

      expect(all.body.data.pagination.total).toBe(2);
      expect(active.body.data.items.map((u: { id: string }) => u.id)).toEqual([
        responder.user._id.toString(),
      ]);
      expect(inactive.body.data.pagination.total).toBe(1);
    });

    it('rejects invalid filters and unknown query params (400)', async () => {
      await api.get('/api/v1/users?role=superuser').set(admin.headers).expect(400);
      await api.get('/api/v1/users?isActive=yes').set(admin.headers).expect(400);
      await api.get('/api/v1/users?email=x').set(admin.headers).expect(400);
    });

    it('forbids non-admins (403) and rejects anonymous requests (401)', async () => {
      await api.get('/api/v1/users').set(citizen.headers).expect(403);
      await api.get('/api/v1/users').set(responder.headers).expect(403);
      await api.get('/api/v1/users').expect(401);
    });
  });

  describe('PATCH /api/v1/users/:id', () => {
    const patch = (id: string, body: Record<string, unknown>, headers: Auth['headers']) =>
      api.patch(`/api/v1/users/${id}`).set(headers).send(body);

    it('promotes a citizen to responder, who can then be assigned incidents', async () => {
      const id = citizen.user._id.toString();
      const res = await patch(id, { role: 'responder' }, admin.headers).expect(200);

      expect(res.body.message).toBe('User updated successfully');
      expect(res.body.data).toMatchObject({ id, role: 'responder', isActive: true });
      expect(res.body.data.passwordHash).toBeUndefined();

      const list = await api.get('/api/v1/users?role=responder').set(admin.headers);
      expect(list.body.data.pagination.total).toBe(2);
    });

    it('deactivates a user, immediately blocking their existing token', async () => {
      await patch(citizen.user._id.toString(), { isActive: false }, admin.headers).expect(200);

      await api.get('/api/v1/users/me').set(citizen.headers).expect(401);
    });

    it('lets an admin reactivate a user', async () => {
      const id = citizen.user._id.toString();
      await patch(id, { isActive: false }, admin.headers).expect(200);
      const res = await patch(id, { isActive: true }, admin.headers).expect(200);

      expect(res.body.data.isActive).toBe(true);
    });

    it('prevents admins from demoting or deactivating themselves (403)', async () => {
      const id = admin.user._id.toString();

      const demote = await patch(id, { role: 'citizen' }, admin.headers).expect(403);
      await patch(id, { isActive: false }, admin.headers).expect(403);

      expect(demote.body.message).toBe('Admins cannot demote or deactivate their own account');
      expect((await User.findById(id).lean())?.role).toBe('admin');
    });

    it('lets one admin demote another admin', async () => {
      const other = await createTestUser({ role: 'admin' });
      const res = await patch(other._id.toString(), { role: 'citizen' }, admin.headers).expect(200);

      expect(res.body.data.role).toBe('citizen');
    });

    it('rejects empty, invalid, and profile-field bodies (400)', async () => {
      const id = citizen.user._id.toString();

      const empty = await patch(id, {}, admin.headers).expect(400);
      await patch(id, { role: 'superuser' }, admin.headers).expect(400);
      await patch(id, { isActive: 'false' }, admin.headers).expect(400);
      await patch(id, { email: 'new@civicpulse.test' }, admin.headers).expect(400);
      await patch('not-an-id', { role: 'responder' }, admin.headers).expect(400);

      expect(empty.body.message).toBe('At least one of role or isActive is required');
    });

    it('returns 404 for an unknown user', async () => {
      await patch('66b1a2c3d4e5f6a7b8c9d999', { role: 'responder' }, admin.headers).expect(404);
    });

    it('forbids non-admins, including self role elevation (403)', async () => {
      await patch(citizen.user._id.toString(), { role: 'admin' }, citizen.headers).expect(403);
      await patch(citizen.user._id.toString(), { role: 'admin' }, responder.headers).expect(403);
      expect((await User.findById(citizen.user._id).lean())?.role).toBe('citizen');
    });
  });

  describe('userService.promoteToAdmin (bootstrap CLI)', () => {
    it('promotes and reactivates an existing account by case-insensitive email', async () => {
      const user = await createTestUser({ role: 'citizen', isActive: false });

      const result = await userService.promoteToAdmin(`  ${user.email.toUpperCase()} `);

      expect(result).toMatchObject({ id: user._id.toString(), role: 'admin', isActive: true });
    });

    it('throws 404 when no account uses the email', async () => {
      await expect(userService.promoteToAdmin('nobody@civicpulse.test')).rejects.toMatchObject({
        statusCode: 404,
      });
    });
  });
});
