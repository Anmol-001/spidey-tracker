import fs from 'fs';
import path from 'path';
import { Types } from 'mongoose';
import { describe, it, expect, beforeEach } from 'vitest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser } from '../../helpers/auth.helper.js';
import { Incident } from '../../../src/modules/incident/incident.model.js';

type Auth = Awaited<ReturnType<typeof createAuthenticatedUser>>;

// 1×1 transparent PNG; JPEG only needs its magic bytes for detection
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32)]);

const uploadsDir = () => process.env['UPLOADS_DIR'] as string;
const storedFile = (id: string, ext = '.png') => path.join(uploadsDir(), id + ext);

describe('Incident photo attachments', () => {
  let reporter: Auth;
  let responder: Auth;
  let admin: Auth;
  let otherCitizen: Auth;
  let incidentId: string;

  const upload = (headers: Auth['headers'], body: Buffer = PNG, type = 'image/png') =>
    api
      .post(`/api/v1/incidents/${incidentId}/attachments`)
      .set(headers)
      .set('Content-Type', type)
      .send(body);
  const attachmentUrl = (id: string) => `/api/v1/incidents/${incidentId}/attachments/${id}`;

  beforeEach(async () => {
    reporter = await createAuthenticatedUser('citizen');
    responder = await createAuthenticatedUser('responder');
    admin = await createAuthenticatedUser('admin');
    otherCitizen = await createAuthenticatedUser('citizen');
    const doc = await Incident.create({
      title: 'Flooded underpass',
      description: 'Water is knee-deep under the rail bridge.',
      category: 'drainage',
      latitude: 40.7,
      longitude: -73.9,
      createdBy: reporter.user._id,
    });
    incidentId = doc._id.toString();
  });

  it('stores a photo for the reporter and serves it to any signed-in user', async () => {
    const res = await upload(reporter.headers).expect(201);
    const [attachment] = res.body.data.attachments;

    expect(attachment).toMatchObject({
      contentType: 'image/png',
      size: PNG.length,
      uploadedBy: reporter.user._id.toString(),
    });
    expect(res.body.data.users[reporter.user._id.toString()]).toBeDefined();
    expect(fs.existsSync(storedFile(attachment.id))).toBe(true);

    const file = await api
      .get(attachmentUrl(attachment.id))
      .set(otherCitizen.headers)
      .buffer(true)
      .parse((stream, done) => {
        const chunks: Buffer[] = [];
        stream.on('data', (chunk: Buffer) => chunks.push(chunk));
        stream.on('end', () => done(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(file.headers['content-type']).toBe('image/png');
    expect(file.headers['cache-control']).toContain('private');
    expect(Buffer.compare(file.body as Buffer, PNG)).toBe(0);

    await api.get(attachmentUrl(attachment.id)).expect(401);
  });

  it('adds photos to incidents stored before attachments existed', async () => {
    await Incident.collection.updateOne(
      { _id: new Types.ObjectId(incidentId) },
      { $unset: { attachments: '' } },
    );

    const res = await upload(reporter.headers).expect(201);
    expect(res.body.data.attachments).toHaveLength(1);
  });

  it('lets the assigned responder and admins add photos, but not other users', async () => {
    await upload(otherCitizen.headers).expect(403);
    await upload(responder.headers).expect(403);

    await Incident.updateOne({ _id: incidentId }, { assignedTo: responder.user._id });
    await upload(responder.headers).expect(201);
    const res = await upload(admin.headers, JPEG, 'image/jpeg').expect(201);
    expect(res.body.data.attachments.map((a: { contentType: string }) => a.contentType)).toEqual([
      'image/png',
      'image/jpeg',
    ]);
  });

  it('rejects non-images, spoofed content types, oversized files and anonymous uploads', async () => {
    await upload(reporter.headers, Buffer.from('hello'), 'text/plain').expect(415);

    const spoofed = await upload(
      reporter.headers,
      Buffer.from('<svg onload="alert(1)"></svg>'),
      'image/png',
    ).expect(415);
    expect(spoofed.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');

    const tooBig = await upload(
      reporter.headers,
      Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]),
    ).expect(413);
    expect(tooBig.body.message).toBe('Request entity too large. Maximum size is 5MB.');

    await api
      .post(`/api/v1/incidents/${incidentId}/attachments`)
      .set('Content-Type', 'image/png')
      .send(PNG)
      .expect(401);
  });

  it('caps report photos at 5 per incident without leaving files behind', async () => {
    for (let i = 0; i < 5; i++) await upload(reporter.headers).expect(201);
    const filesBefore = fs.readdirSync(uploadsDir()).length;

    const res = await upload(reporter.headers).expect(409);
    expect(res.body.message).toBe('An incident can have at most 5 report photos');
    expect(fs.readdirSync(uploadsDir())).toHaveLength(filesBefore);
  });

  it('lets the uploader or an admin remove a photo and deletes the file', async () => {
    const first = (await upload(reporter.headers).expect(201)).body.data.attachments[0].id;
    const second = (await upload(reporter.headers).expect(201)).body.data.attachments[1].id;

    await api.delete(attachmentUrl(first)).set(otherCitizen.headers).expect(403);
    const removed = await api.delete(attachmentUrl(first)).set(reporter.headers).expect(200);
    expect(removed.body.data.attachments.map((a: { id: string }) => a.id)).toEqual([second]);
    expect(fs.existsSync(storedFile(first))).toBe(false);
    await api.get(attachmentUrl(first)).set(reporter.headers).expect(404);

    await api.delete(attachmentUrl(second)).set(admin.headers).expect(200);
    expect(fs.existsSync(storedFile(second))).toBe(false);
  });

  it('deletes stored photos together with the incident', async () => {
    const id = (await upload(reporter.headers).expect(201)).body.data.attachments[0].id;

    await api.delete(`/api/v1/incidents/${incidentId}`).set(admin.headers).expect(204);
    expect(fs.existsSync(storedFile(id))).toBe(false);
  });

  it('rejects malformed attachment IDs (400)', async () => {
    await api.get(attachmentUrl('not-a-uuid')).set(reporter.headers).expect(400);
  });

  describe('photos of the finished work (kind=resolution)', () => {
    const uploadResolution = (headers: Auth['headers']) =>
      api
        .post(`/api/v1/incidents/${incidentId}/attachments?kind=resolution`)
        .set(headers)
        .set('Content-Type', 'image/png')
        .send(PNG);
    const setStatus = (status: string, headers: Auth['headers']) =>
      api.patch(`/api/v1/incidents/${incidentId}/status`).set(headers).send({ status });

    beforeEach(async () => {
      await Incident.updateOne({ _id: incidentId }, { assignedTo: responder.user._id });
    });

    it('marks photos as report by default and resolution when asked', async () => {
      await upload(reporter.headers).expect(201);
      const res = await uploadResolution(responder.headers).expect(201);

      expect(res.body.data.attachments.map((a: { kind: string }) => a.kind)).toEqual([
        'report',
        'resolution',
      ]);
    });

    it('accepts them from the assigned responder or an admin only', async () => {
      const r = await uploadResolution(reporter.headers).expect(403);
      await uploadResolution(otherCitizen.headers).expect(403);
      const other = await createAuthenticatedUser('responder');
      await uploadResolution(other.headers).expect(403);
      expect(r.body.message).toBe(
        'Only the assigned responder or an admin can add photos of the finished work',
      );

      await uploadResolution(responder.headers).expect(201);
      await uploadResolution(admin.headers).expect(201);
    });

    it('counts them separately, so report photos cannot use up their room', async () => {
      for (let i = 0; i < 5; i++) await upload(reporter.headers).expect(201);
      await uploadResolution(responder.headers).expect(201);
    });

    it('keeps them once the incident is resolved, and takes no new ones', async () => {
      await setStatus('in_progress', responder.headers).expect(200);
      const photo = (await uploadResolution(responder.headers).expect(201)).body.data.attachments[0]
        .id;
      await setStatus('resolved', responder.headers).expect(200);

      const removed = await api.delete(attachmentUrl(photo)).set(admin.headers).expect(409);
      expect(removed.body.message).toBe(
        'Photos of the finished work stay while the incident is resolved; reopen it first',
      );
      const added = await uploadResolution(admin.headers).expect(409);
      expect(added.body.message).toBe(
        'This incident is resolved; reopen it to add photos of new work',
      );

      // Reopened, the work is no longer done and its photos can change
      await setStatus('open', admin.headers).expect(200);
      await api.delete(attachmentUrl(photo)).set(responder.headers).expect(200);
    });

    it('rejects unknown kinds (400)', async () => {
      await api
        .post(`/api/v1/incidents/${incidentId}/attachments?kind=after`)
        .set(responder.headers)
        .set('Content-Type', 'image/png')
        .send(PNG)
        .expect(400);
    });
  });
});
