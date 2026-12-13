import { describe, it, expect, beforeEach } from 'vitest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser, createTestUser } from '../../helpers/auth.helper.js';
import { addResolutionPhoto, uploadPhoto } from '../../helpers/photo.helper.js';
import { Incident } from '../../../src/modules/incident/incident.model.js';

type Auth = Awaited<ReturnType<typeof createAuthenticatedUser>>;

describe('Incident assignment & status lifecycle', () => {
  let admin: Auth;
  let responder: Auth;
  let otherResponder: Auth;
  let citizen: Auth;
  let incidentId: string;

  const assign = (id: string, responderId: string, headers: Auth['headers']) =>
    api.patch(`/api/v1/incidents/${id}/assign`).set(headers).send({ responderId });

  const setStatus = (id: string, status: string, headers: Auth['headers']) =>
    api.patch(`/api/v1/incidents/${id}/status`).set(headers).send({ status });

  beforeEach(async () => {
    admin = await createAuthenticatedUser('admin');
    responder = await createAuthenticatedUser('responder');
    otherResponder = await createAuthenticatedUser('responder');
    citizen = await createAuthenticatedUser('citizen');

    const doc = await Incident.create({
      title: 'Garbage dumped on the footpath',
      description: 'Bags of waste piled up outside the market for three days.',
      category: 'garbage',
      latitude: 40.7056,
      longitude: -74.0021,
      createdBy: citizen.user._id,
    });
    incidentId = doc._id.toString();
  });

  describe('PATCH /api/v1/incidents/:id/assign', () => {
    it('lets an admin assign an active responder and records history (200)', async () => {
      const res = await assign(incidentId, responder.user._id.toString(), admin.headers).expect(
        200,
      );

      expect(res.body.data.assignedTo).toBe(responder.user._id.toString());
      expect(res.body.data.status).toBe('open');
      expect(res.body.data.history).toHaveLength(1);
      expect(res.body.data.history[0]).toMatchObject({
        action: 'assigned',
        actor: admin.user._id.toString(),
        assignee: responder.user._id.toString(),
      });
    });

    it('allows reassignment to another responder', async () => {
      await assign(incidentId, responder.user._id.toString(), admin.headers).expect(200);
      const res = await assign(
        incidentId,
        otherResponder.user._id.toString(),
        admin.headers,
      ).expect(200);

      expect(res.body.data.assignedTo).toBe(otherResponder.user._id.toString());
      expect(res.body.data.history).toHaveLength(2);
    });

    it('forbids citizens and responders (403)', async () => {
      const id = responder.user._id.toString();
      const c = await assign(incidentId, id, citizen.headers).expect(403);
      const r = await assign(incidentId, id, responder.headers).expect(403);

      expect(c.body.error.code).toBe('FORBIDDEN');
      expect(r.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects unauthenticated requests (401)', async () => {
      await api
        .patch(`/api/v1/incidents/${incidentId}/assign`)
        .send({ responderId: responder.user._id.toString() })
        .expect(401);
    });

    it('rejects assignees that are not active responders (400)', async () => {
      const inactive = await createTestUser({ role: 'responder', isActive: false });

      for (const id of [
        citizen.user._id.toString(),
        inactive._id.toString(),
        '66b1a2c3d4e5f6a7b8c9d999',
      ]) {
        const res = await assign(incidentId, id, admin.headers).expect(400);
        expect(res.body.message).toBe('Assignee must be an active responder');
      }
    });

    it('rejects malformed IDs and unknown body fields (400)', async () => {
      await assign(incidentId, 'not-an-id', admin.headers).expect(400);
      await api
        .patch(`/api/v1/incidents/${incidentId}/assign`)
        .set(admin.headers)
        .send({ responderId: responder.user._id.toString(), status: 'resolved' })
        .expect(400);
    });

    it('returns 404 for a non-existent incident', async () => {
      await assign('66b1a2c3d4e5f6a7b8c9d999', responder.user._id.toString(), admin.headers).expect(
        404,
      );
    });

    it('refuses to reassign a resolved incident (409)', async () => {
      await Incident.updateOne({ _id: incidentId }, { status: 'resolved' });

      const res = await assign(incidentId, responder.user._id.toString(), admin.headers).expect(
        409,
      );
      expect(res.body.error.code).toBe('CONFLICT');
    });
  });

  describe('PATCH /api/v1/incidents/:id/status', () => {
    beforeEach(async () => {
      await assign(incidentId, responder.user._id.toString(), admin.headers).expect(200);
    });

    it('runs the full lifecycle open -> in_progress -> resolved -> open (admin reopen)', async () => {
      await setStatus(incidentId, 'in_progress', responder.headers).expect(200);
      await addResolutionPhoto(incidentId, responder.headers);
      await setStatus(incidentId, 'resolved', responder.headers).expect(200);
      const res = await setStatus(incidentId, 'open', admin.headers).expect(200);

      expect(res.body.data.status).toBe('open');
      const statusEntries = res.body.data.history.filter(
        (h: { action: string }) => h.action === 'status_changed',
      );
      expect(statusEntries.map((h: { toStatus: string }) => h.toStatus)).toEqual([
        'in_progress',
        'resolved',
        'open',
      ]);
      expect(statusEntries[0]).toMatchObject({
        actor: responder.user._id.toString(),
        fromStatus: 'open',
      });
    });

    it('exposes history on the detail endpoint but not in the list', async () => {
      await setStatus(incidentId, 'in_progress', responder.headers).expect(200);

      const detail = await api.get(`/api/v1/incidents/${incidentId}`).set(citizen.headers);
      expect(detail.body.data.history).toHaveLength(2);

      const list = await api.get('/api/v1/incidents').set(citizen.headers);
      expect(list.body.data.items[0].history).toBeUndefined();
    });

    it('forbids a responder who is not assigned (403)', async () => {
      const res = await setStatus(incidentId, 'in_progress', otherResponder.headers).expect(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('forbids citizens, including the reporter (403)', async () => {
      await setStatus(incidentId, 'in_progress', citizen.headers).expect(403);
    });

    it('forbids the assigned responder from reopening a resolved incident (403)', async () => {
      await setStatus(incidentId, 'in_progress', responder.headers).expect(200);
      await addResolutionPhoto(incidentId, responder.headers);
      await setStatus(incidentId, 'resolved', responder.headers).expect(200);

      const res = await setStatus(incidentId, 'open', responder.headers).expect(403);
      expect(res.body.message).toBe('Only admins can reopen resolved incidents');
    });

    it('rejects transitions outside the lifecycle (409)', async () => {
      const skip = await setStatus(incidentId, 'resolved', admin.headers).expect(409);
      const same = await setStatus(incidentId, 'open', admin.headers).expect(409);

      expect(skip.body.message).toBe('Invalid status transition: open -> resolved');
      expect(same.body.error.code).toBe('CONFLICT');
    });

    it('requires a photo of the finished work before resolving (409)', async () => {
      await setStatus(incidentId, 'in_progress', responder.headers).expect(200);

      // A report photo shows the problem, not the fix
      await uploadPhoto(incidentId, citizen.headers).expect(201);
      for (const headers of [responder.headers, admin.headers]) {
        const res = await setStatus(incidentId, 'resolved', headers).expect(409);
        expect(res.body.message).toBe(
          'Add a photo of the finished work before marking this incident resolved',
        );
      }

      await addResolutionPhoto(incidentId, responder.headers);
      const res = await setStatus(incidentId, 'resolved', responder.headers).expect(200);
      expect(res.body.data.attachments.map((a: { kind: string }) => a.kind)).toEqual([
        'report',
        'resolution',
      ]);
    });

    it('requires an assignee before work can start (409)', async () => {
      await Incident.updateOne({ _id: incidentId }, { assignedTo: null });

      const res = await setStatus(incidentId, 'in_progress', admin.headers).expect(409);
      expect(res.body.message).toBe('Incident must be assigned before work can start');
    });

    it('rejects invalid status values and unknown fields (400)', async () => {
      await setStatus(incidentId, 'closed', admin.headers).expect(400);
      await api
        .patch(`/api/v1/incidents/${incidentId}/status`)
        .set(admin.headers)
        .send({ status: 'in_progress', severity: 'critical' })
        .expect(400);
    });

    it('returns 404 for a non-existent incident', async () => {
      await setStatus('66b1a2c3d4e5f6a7b8c9d999', 'in_progress', admin.headers).expect(404);
    });

    it('applies exactly one of two concurrent identical transitions', async () => {
      await setStatus(incidentId, 'in_progress', responder.headers).expect(200);
      await addResolutionPhoto(incidentId, responder.headers);

      const results = await Promise.all([
        setStatus(incidentId, 'resolved', responder.headers),
        setStatus(incidentId, 'resolved', admin.headers),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      const doc = await Incident.findById(incidentId).lean();
      expect(doc?.history.filter((h) => h.toStatus === 'resolved')).toHaveLength(1);
    });
  });

  describe('GET /api/v1/incidents?assignedTo=', () => {
    it('filters incidents by assignee', async () => {
      await Incident.create({
        title: 'Unassigned noise complaint',
        description: 'Loud construction after permitted hours.',
        category: 'other',
        latitude: 40.73,
        longitude: -73.99,
        createdBy: citizen.user._id,
      });
      await assign(incidentId, responder.user._id.toString(), admin.headers).expect(200);

      const res = await api
        .get(`/api/v1/incidents?assignedTo=${responder.user._id.toString()}`)
        .set(responder.headers)
        .expect(200);

      expect(res.body.data.pagination.total).toBe(1);
      expect(res.body.data.items[0].id).toBe(incidentId);
    });

    it('rejects a malformed assignedTo filter (400)', async () => {
      await api.get('/api/v1/incidents?assignedTo=me').set(responder.headers).expect(400);
    });
  });
  describe('Detail user lookup and createdBy filter', () => {
    it('returns public summaries of every referenced user, without emails', async () => {
      await assign(incidentId, responder.user._id.toString(), admin.headers).expect(200);
      await setStatus(incidentId, 'in_progress', responder.headers).expect(200);

      const res = await api.get(`/api/v1/incidents/${incidentId}`).set(citizen.headers).expect(200);
      const users = res.body.data.users;

      expect(Object.keys(users).sort()).toEqual(
        [citizen, admin, responder].map((a) => a.user._id.toString()).sort(),
      );
      expect(users[responder.user._id.toString()]).toEqual({
        id: responder.user._id.toString(),
        username: responder.user.username,
        role: 'responder',
      });
      expect(JSON.stringify(users)).not.toContain('@');
    });

    it('filters incidents by reporter', async () => {
      await Incident.create({
        title: 'Report from someone else',
        description: 'A different citizen filed this one.',
        category: 'other',
        latitude: 1,
        longitude: 1,
        createdBy: admin.user._id,
      });

      const res = await api
        .get(`/api/v1/incidents?createdBy=${citizen.user._id.toString()}`)
        .set(citizen.headers)
        .expect(200);

      expect(res.body.data.pagination.total).toBe(1);
      expect(res.body.data.items[0].id).toBe(incidentId);
      await api.get('/api/v1/incidents?createdBy=me').set(citizen.headers).expect(400);
    });
  });
});
