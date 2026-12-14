import { describe, it, expect, beforeEach } from 'vitest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser } from '../../helpers/auth.helper.js';
import { Incident } from '../../../src/modules/incident/incident.model.js';

type Auth = Awaited<ReturnType<typeof createAuthenticatedUser>>;

const createIncident = (createdBy: unknown) =>
  Incident.create({
    title: 'Gas leak on 5th Avenue',
    description: 'Strong smell of gas near the subway entrance.',
    category: 'other',
    latitude: 40.75,
    longitude: -73.98,
    createdBy,
  });

describe('PATCH /api/v1/incidents/:id', () => {
  let admin: Auth;
  let responder: Auth;
  let reporter: Auth;
  let otherCitizen: Auth;
  let incidentId: string;

  const patch = (body: Record<string, unknown>, headers: Auth['headers'], id = incidentId) =>
    api.patch(`/api/v1/incidents/${id}`).set(headers).send(body);

  beforeEach(async () => {
    admin = await createAuthenticatedUser('admin');
    responder = await createAuthenticatedUser('responder');
    reporter = await createAuthenticatedUser('citizen');
    otherCitizen = await createAuthenticatedUser('citizen');
    incidentId = (await createIncident(reporter.user._id))._id.toString();
  });

  it('lets the reporter edit an open report and records only changed fields', async () => {
    const res = await patch(
      { title: 'Gas leak at 5th Ave & 42nd', address: '5th Ave & 42nd St', category: 'other' },
      reporter.headers,
    ).expect(200);

    expect(res.body.data).toMatchObject({
      title: 'Gas leak at 5th Ave & 42nd',
      address: '5th Ave & 42nd St',
      category: 'other',
    });
    expect(res.body.data.history).toEqual([
      expect.objectContaining({
        action: 'updated',
        actor: reporter.user._id.toString(),
        fields: ['title', 'address'],
      }),
    ]);
  });

  it('keeps the GeoJSON location in step with moved coordinates', async () => {
    await patch({ latitude: 51.5072, longitude: -0.1276 }, reporter.headers).expect(200);

    const doc = await Incident.findById(incidentId).lean();
    expect(doc?.location?.coordinates).toEqual([-0.1276, 51.5072]);
  });

  it('clears the address when given an empty string', async () => {
    await patch({ address: 'Somewhere' }, reporter.headers).expect(200);
    const res = await patch({ address: '' }, reporter.headers).expect(200);
    expect(res.body.data.address).toBeNull();
  });

  it('forbids reporters from setting severity or editing once work has started', async () => {
    const severity = await patch({ severity: 'high' }, reporter.headers).expect(403);
    expect(severity.body.message).toBe('You cannot change: severity');

    await Incident.updateOne(
      { _id: incidentId },
      { status: 'in_progress', assignedTo: responder.user._id },
    );
    const late = await patch({ title: 'Too late to edit' }, reporter.headers).expect(403);
    expect(late.body.message).toBe('Reports can only be edited while the incident is open');
  });

  it('lets only the assigned responder triage severity and category', async () => {
    await patch({ severity: 'high' }, responder.headers).expect(403);

    await Incident.updateOne({ _id: incidentId }, { assignedTo: responder.user._id });
    const res = await patch(
      { severity: 'critical', category: 'garbage' },
      responder.headers,
    ).expect(200);
    expect(res.body.data).toMatchObject({ severity: 'critical', category: 'garbage' });
    await patch({ title: 'Rewritten by responder' }, responder.headers).expect(403);
  });

  it('lets an admin change any field', async () => {
    const res = await patch(
      { severity: 'low', description: 'Confirmed minor leak, now contained.' },
      admin.headers,
    ).expect(200);
    expect(res.body.data).toMatchObject({
      severity: 'low',
      description: 'Confirmed minor leak, now contained.',
    });
  });

  it('writes no history when nothing changes', async () => {
    const res = await patch({ category: 'other' }, reporter.headers).expect(200);
    expect(res.body.data.history).toHaveLength(0);
  });

  it('rejects other citizens (403), bad bodies (400), unknown incidents (404) and anonymous calls (401)', async () => {
    await patch({ title: 'Hijacked title' }, otherCitizen.headers).expect(403);
    await patch({}, admin.headers).expect(400);
    await patch({ status: 'resolved' }, admin.headers).expect(400);
    await patch({ title: 'Valid title' }, admin.headers, '507f1f77bcf86cd799439011').expect(404);
    await api.patch(`/api/v1/incidents/${incidentId}`).send({ title: 'Anonymous' }).expect(401);
  });
});

describe('DELETE /api/v1/incidents/:id', () => {
  it('lets only admins delete incidents', async () => {
    const admin = await createAuthenticatedUser('admin');
    const responder = await createAuthenticatedUser('responder');
    const reporter = await createAuthenticatedUser('citizen');
    const url = `/api/v1/incidents/${(await createIncident(reporter.user._id))._id}`;

    await api.delete(url).set(reporter.headers).expect(403);
    await api.delete(url).set(responder.headers).expect(403);
    await api.delete(url).set(admin.headers).expect(204);
    await api.get(url).set(admin.headers).expect(404);
    await api.delete(url).set(admin.headers).expect(404);
  });
});
