import { describe, it, expect, beforeEach } from 'vitest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser } from '../../helpers/auth.helper.js';
import { buildIncidentPayload } from '../../fixtures/incident.fixture.js';

type Auth = Awaited<ReturnType<typeof createAuthenticatedUser>>;

describe('PATCH /api/v1/incidents/:id/verification', () => {
  let responder: Auth;
  let reporter: Auth;
  let id: string;

  const verify = (verification: unknown, headers: Auth['headers'], incidentId = id) =>
    api.patch(`/api/v1/incidents/${incidentId}/verification`).set(headers).send({ verification });
  const report = async () =>
    (
      await api
        .post('/api/v1/incidents')
        .set(reporter.headers)
        .send(buildIncidentPayload())
        .expect(201)
    ).body.data;

  beforeEach(async () => {
    responder = await createAuthenticatedUser('responder');
    reporter = await createAuthenticatedUser('citizen');
    const created = await report();
    expect(created.verification).toBe('unverified');
    id = created.id;
  });

  it('lets an unassigned responder verify a report, recorded once in the history', async () => {
    const res = await verify('verified', responder.headers).expect(200);

    expect(res.body.data).toMatchObject({ verification: 'verified', status: 'open' });
    const again = await verify('verified', responder.headers).expect(200);
    expect(again.body.data.history).toEqual([
      expect.objectContaining({
        action: 'verification_changed',
        actor: responder.user._id.toString(),
        verification: 'verified',
      }),
    ]);
  });

  it('rejects citizens, unknown values and missing incidents', async () => {
    await verify('verified', reporter.headers).expect(403);
    await verify('maybe', responder.headers).expect(400);
    await verify('verified', responder.headers, 'f'.repeat(24)).expect(404);
  });

  it('cannot be set through the report or edit endpoints', async () => {
    await api
      .post('/api/v1/incidents')
      .set(reporter.headers)
      .send({ ...buildIncidentPayload(), verification: 'verified' })
      .expect(400);
    await api
      .patch(`/api/v1/incidents/${id}`)
      .set(reporter.headers)
      .send({ verification: 'verified' })
      .expect(400);
  });

  it('returns a verified report to unverified when the reporter edits it, not when an admin does', async () => {
    const admin = await createAuthenticatedUser('admin');
    const rename = (title: string, headers: Auth['headers']) =>
      api.patch(`/api/v1/incidents/${id}`).set(headers).send({ title }).expect(200);
    await verify('verified', responder.headers).expect(200);

    expect((await rename('Corrected by an admin', admin.headers)).body.data.verification).toBe(
      'verified',
    );
    const edited = (await rename('Changed by the reporter', reporter.headers)).body.data;
    expect(edited.verification).toBe('unverified');
    expect(edited.history.at(-1).fields).toEqual(['title', 'verification']);
  });

  it('filters the list and the map, and leaves dismissed reports out of "unassigned"', async () => {
    await report();
    await verify('dismissed', responder.headers).expect(200);

    const get = async (path: string) =>
      (await api.get(`/api/v1/incidents${path}`).set(responder.headers).expect(200)).body.data;
    expect((await get('?verification=dismissed')).items.map((i: { id: string }) => i.id)).toEqual([
      id,
    ]);
    expect((await get('/clusters?zoom=2&verification=unverified')).total).toBe(1);
    expect((await get('/stats')).unassigned).toBe(1);
    await api.get('/api/v1/incidents?verification=maybe').set(responder.headers).expect(400);
  });
});
