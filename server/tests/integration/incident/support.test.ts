import { describe, it, expect, beforeEach } from 'vitest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser } from '../../helpers/auth.helper.js';
import { Incident } from '../../../src/modules/incident/incident.model.js';

type Auth = Awaited<ReturnType<typeof createAuthenticatedUser>>;

describe('Backing a report ("me too")', () => {
  let reporter: Auth;
  let neighbour: Auth;
  let other: Auth;
  let incidentId: string;

  const support = (headers: Auth['headers'], id = incidentId) =>
    api.post(`/api/v1/incidents/${id}/support`).set(headers);
  const withdraw = (headers: Auth['headers'], id = incidentId) =>
    api.delete(`/api/v1/incidents/${id}/support`).set(headers);
  const create = (title: string, createdBy = reporter.user._id) =>
    Incident.create({
      title,
      description: 'Deep pothole in the left lane, two-wheelers swerving around it.',
      category: 'roads',
      latitude: 18.5204,
      longitude: 73.8567,
      createdBy,
    });

  beforeEach(async () => {
    reporter = await createAuthenticatedUser('citizen');
    neighbour = await createAuthenticatedUser('citizen');
    other = await createAuthenticatedUser('citizen');
    incidentId = (await create('Pothole on FC Road'))._id.toString();
  });

  it('counts each supporter once and tells them they backed it', async () => {
    const first = await support(neighbour.headers).expect(200);
    expect(first.body.data).toEqual({ id: incidentId, supportCount: 1, supportedByMe: true });

    // Repeating changes nothing
    const again = await support(neighbour.headers).expect(200);
    expect(again.body.data.supportCount).toBe(1);

    const second = await support(other.headers).expect(200);
    expect(second.body.data.supportCount).toBe(2);
  });

  it('shows the count to everyone and supportedByMe only to supporters', async () => {
    await support(neighbour.headers).expect(200);

    const mine = await api.get(`/api/v1/incidents/${incidentId}`).set(neighbour.headers);
    expect(mine.body.data).toMatchObject({ supportCount: 1, supportedByMe: true });
    expect(mine.body.data.supporters).toBeUndefined();

    const theirs = await api.get('/api/v1/incidents').set(other.headers).expect(200);
    expect(theirs.body.data.items[0]).toMatchObject({ supportCount: 1, supportedByMe: false });
    expect(theirs.body.data.items[0].supporters).toBeUndefined();

    const listed = await api.get('/api/v1/incidents').set(neighbour.headers).expect(200);
    expect(listed.body.data.items[0].supportedByMe).toBe(true);
  });

  it('lets supporters withdraw, never below zero', async () => {
    await support(neighbour.headers).expect(200);

    const res = await withdraw(neighbour.headers).expect(200);
    expect(res.body.data).toEqual({ id: incidentId, supportCount: 0, supportedByMe: false });

    const again = await withdraw(neighbour.headers).expect(200);
    expect(again.body.data.supportCount).toBe(0);
    await withdraw(other.headers).expect(200);
    expect((await Incident.findById(incidentId).lean())?.supportCount).toBe(0);
  });

  it('keeps an exact count under concurrent supporters', async () => {
    const users = await Promise.all(
      Array.from({ length: 8 }, () => createAuthenticatedUser('citizen')),
    );
    await Promise.all(users.flatMap((u) => [support(u.headers), support(u.headers)]));

    const doc = await Incident.findById(incidentId).lean();
    expect(doc?.supportCount).toBe(8);
    expect(doc?.supporters).toHaveLength(8);
  });

  it('refuses the reporter (400) and resolved incidents (409)', async () => {
    const own = await support(reporter.headers).expect(400);
    expect(own.body.message).toBe('You reported this incident, so it already counts you');

    await Incident.updateOne({ _id: incidentId }, { status: 'resolved' });
    const done = await support(neighbour.headers).expect(409);
    expect(done.body.message).toBe('Resolved incidents cannot be supported');
  });

  it('does not count as an edit of the report', async () => {
    const before = (await Incident.findById(incidentId).lean())!.updatedAt;
    await support(neighbour.headers).expect(200);
    await withdraw(neighbour.headers).expect(200);

    expect((await Incident.findById(incidentId).lean())!.updatedAt).toEqual(before);
  });

  it('orders the list by support on request', async () => {
    const quiet = (await create('Streetlight out')).id as string;
    const busy = (await create('Garbage not collected')).id as string;
    for (const u of [neighbour, other]) await support(u.headers, busy).expect(200);
    await support(neighbour.headers).expect(200);

    const newest = await api.get('/api/v1/incidents').set(other.headers).expect(200);
    expect(newest.body.data.items.map((i: { id: string }) => i.id)).toEqual([
      busy,
      quiet,
      incidentId,
    ]);

    const ranked = await api
      .get('/api/v1/incidents?sort=most_supported')
      .set(other.headers)
      .expect(200);
    expect(ranked.body.data.items.map((i: { id: string }) => i.id)).toEqual([
      busy,
      incidentId,
      quiet,
    ]);

    await api.get('/api/v1/incidents?sort=votes').set(other.headers).expect(400);
  });

  it('rejects anonymous calls (401), malformed IDs (400) and unknown incidents (404)', async () => {
    await api.post(`/api/v1/incidents/${incidentId}/support`).expect(401);
    await support(neighbour.headers, 'not-an-id').expect(400);
    await support(neighbour.headers, '66b1a2c3d4e5f6a7b8c9d999').expect(404);
    await withdraw(neighbour.headers, '66b1a2c3d4e5f6a7b8c9d999').expect(404);
  });
});
