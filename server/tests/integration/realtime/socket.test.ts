import http from 'http';
import type { AddressInfo } from 'net';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { io as ioClient, type Socket } from 'socket.io-client';
import jwt from 'jsonwebtoken';
import { app } from '../../../src/app.js';
import { config } from '../../../src/shared/config/config.js';
import { socketManager } from '../../../src/shared/socket/socket.server.js';
import { publishMetrics } from '../../../src/modules/health/telemetry.service.js';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser } from '../../helpers/auth.helper.js';
import { buildIncidentPayload } from '../../fixtures/incident.fixture.js';

let server: http.Server;
let url: string;
const open: Socket[] = [];

beforeAll(async () => {
  server = http.createServer(app);
  socketManager.initialize(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
  open.splice(0).forEach((s) => s.disconnect());
});

afterAll(async () => {
  await socketManager.close(); // also closes the HTTP server
});

function connect(token?: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(url, {
      auth: token ? { token } : {},
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
    });
    open.push(socket);
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

function nextEvent<T = Record<string, unknown>>(socket: Socket, event: string, ms = 3000) {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`No ${event} within ${ms}ms`)), ms);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

/** Resolves true if the event arrives within ms, false otherwise */
function receives(socket: Socket, event: string, ms = 500): Promise<boolean> {
  return nextEvent(socket, event, ms).then(
    () => true,
    () => false,
  );
}

describe('Socket.IO real-time gateway', () => {
  it('rejects connections without a valid token', async () => {
    await expect(connect()).rejects.toThrow('Unauthorized');
    await expect(connect('not.a.token')).rejects.toThrow('Unauthorized');
  });

  it('rejects tokens of inactive users', async () => {
    const { token } = await createAuthenticatedUser('citizen', { isActive: false });
    await expect(connect(token)).rejects.toThrow('Unauthorized');
  });

  it('broadcasts incident:created to authenticated clients', async () => {
    const watcher = await createAuthenticatedUser('responder');
    const reporter = await createAuthenticatedUser('citizen');
    const socket = await connect(watcher.token);

    const event = nextEvent(socket, 'incident:created');
    const res = await api
      .post('/api/v1/incidents')
      .set(reporter.headers)
      .send(buildIncidentPayload())
      .expect(201);

    const payload = await event;
    expect(payload['id']).toBe(res.body.data.id);
    expect(payload['status']).toBe('open');
  });

  it('broadcasts new support counts without anyone’s supportedByMe', async () => {
    const watcher = await createAuthenticatedUser('citizen');
    const reporter = await createAuthenticatedUser('citizen');
    const supporter = await createAuthenticatedUser('citizen');
    const created = await api
      .post('/api/v1/incidents')
      .set(reporter.headers)
      .send(buildIncidentPayload())
      .expect(201);
    const socket = await connect(watcher.token);

    const event = nextEvent(socket, 'incident:updated');
    await api
      .post(`/api/v1/incidents/${created.body.data.id}/support`)
      .set(supporter.headers)
      .expect(200);

    const payload = await event;
    expect(payload['supportCount']).toBe(1);
    // The supporter's own flag must not reach the watcher
    expect(payload).not.toHaveProperty('supportedByMe');
  });

  it('notifies only the assignee with incident:assigned and everyone with incident:updated', async () => {
    const admin = await createAuthenticatedUser('admin');
    const responder = await createAuthenticatedUser('responder');
    const citizen = await createAuthenticatedUser('citizen');
    const created = await api
      .post('/api/v1/incidents')
      .set(citizen.headers)
      .send(buildIncidentPayload())
      .expect(201);
    const id: string = created.body.data.id;

    const responderSocket = await connect(responder.token);
    const citizenSocket = await connect(citizen.token);

    const assigned = nextEvent(responderSocket, 'incident:assigned');
    const updated = nextEvent(citizenSocket, 'incident:updated');
    const citizenAssigned = receives(citizenSocket, 'incident:assigned');

    await api
      .patch(`/api/v1/incidents/${id}/assign`)
      .set(admin.headers)
      .send({ responderId: responder.user._id.toString() })
      .expect(200);

    const assignedPayload = await assigned;
    const updatedPayload = await updated;
    expect(assignedPayload['assignedTo']).toBe(responder.user._id.toString());
    expect(updatedPayload['id']).toBe(id);
    // Broadcasts carry the summary only: no audit trail or user lookup
    expect(updatedPayload['history']).toBeUndefined();
    expect(updatedPayload['users']).toBeUndefined();
    expect(await citizenAssigned).toBe(false);

    const statusUpdate = nextEvent(citizenSocket, 'incident:updated');
    await api
      .patch(`/api/v1/incidents/${id}/status`)
      .set(responder.headers)
      .send({ status: 'in_progress' })
      .expect(200);
    expect((await statusUpdate)['status']).toBe('in_progress');
  });

  it('tells the reporter with incident:progress when their incident is assigned or moves on', async () => {
    const admin = await createAuthenticatedUser('admin');
    const responder = await createAuthenticatedUser('responder');
    const citizen = await createAuthenticatedUser('citizen');
    const created = await api
      .post('/api/v1/incidents')
      .set(citizen.headers)
      .send(buildIncidentPayload())
      .expect(201);
    const id: string = created.body.data.id;
    const citizenSocket = await connect(citizen.token);
    const responderSocket = await connect(responder.token);

    const assignedNotice = nextEvent(citizenSocket, 'incident:progress');
    const responderNotice = receives(responderSocket, 'incident:progress');
    await api
      .patch(`/api/v1/incidents/${id}/assign`)
      .set(admin.headers)
      .send({ responderId: responder.user._id.toString() })
      .expect(200);
    expect(await assignedNotice).toMatchObject({
      action: 'assigned',
      incident: { id, assignedTo: responder.user._id.toString() },
    });
    expect(await responderNotice).toBe(false);

    const startedNotice = nextEvent(citizenSocket, 'incident:progress');
    await api
      .patch(`/api/v1/incidents/${id}/status`)
      .set(responder.headers)
      .send({ status: 'in_progress' })
      .expect(200);
    const started = await startedNotice;
    expect(started).toMatchObject({
      action: 'status_changed',
      incident: { id, status: 'in_progress' },
    });
    expect((started['incident'] as Record<string, unknown>)['history']).toBeUndefined();
  });

  it('tells the reporter when their report is verified', async () => {
    const responder = await createAuthenticatedUser('responder');
    const citizen = await createAuthenticatedUser('citizen');
    const created = await api
      .post('/api/v1/incidents')
      .set(citizen.headers)
      .send(buildIncidentPayload())
      .expect(201);
    const notice = nextEvent(await connect(citizen.token), 'incident:progress');

    await api
      .patch(`/api/v1/incidents/${created.body.data.id}/verification`)
      .set(responder.headers)
      .send({ verification: 'verified' })
      .expect(200);

    expect(await notice).toMatchObject({
      action: 'verification_changed',
      incident: { verification: 'verified' },
    });
  });

  it('streams system:metrics to admins only', async () => {
    const admin = await createAuthenticatedUser('admin');
    const responder = await createAuthenticatedUser('responder');
    const metrics = nextEvent(await connect(admin.token), 'system:metrics');
    const leaked = receives(await connect(responder.token), 'system:metrics');

    await publishMetrics();

    const reading = await metrics;
    expect(reading).toMatchObject({ status: 'ok', liveConnections: 2 });
    expect(reading['databaseLatencyMs']).toEqual(expect.any(Number));
    expect(reading['eventLoopUtilization']).toBeGreaterThanOrEqual(0);
    expect(reading['eventLoopUtilization']).toBeLessThanOrEqual(1);
    expect(await leaked).toBe(false);
  });

  it('drops an admin’s socket when they are demoted, so the metrics stop', async () => {
    const admin = await createAuthenticatedUser('admin');
    const demoted = await createAuthenticatedUser('admin');
    const disconnected = nextEvent<string>(await connect(demoted.token), 'disconnect');

    await api
      .patch(`/api/v1/users/${demoted.user._id.toString()}`)
      .set(admin.headers)
      .send({ role: 'citizen' })
      .expect(200);

    expect(await disconnected).toBe('io server disconnect');
  });

  it('does not send incident:progress for the reporter’s own changes', async () => {
    const admin = await createAuthenticatedUser('admin');
    const responder = await createAuthenticatedUser('responder');

    // The admin reports and assigns their own incident
    const own = await api
      .post('/api/v1/incidents')
      .set(admin.headers)
      .send(buildIncidentPayload())
      .expect(201);
    const adminSocket = await connect(admin.token);
    const adminNotice = receives(adminSocket, 'incident:progress');
    await api
      .patch(`/api/v1/incidents/${own.body.data.id}/assign`)
      .set(admin.headers)
      .send({ responderId: responder.user._id.toString() })
      .expect(200);
    expect(await adminNotice).toBe(false);

    // A responder assigned to their own report gets incident:assigned only
    const reported = await api
      .post('/api/v1/incidents')
      .set(responder.headers)
      .send(buildIncidentPayload())
      .expect(201);
    const responderSocket = await connect(responder.token);
    const assigned = nextEvent(responderSocket, 'incident:assigned');
    const progress = receives(responderSocket, 'incident:progress');
    await api
      .patch(`/api/v1/incidents/${reported.body.data.id}/assign`)
      .set(admin.headers)
      .send({ responderId: responder.user._id.toString() })
      .expect(200);
    await assigned;
    expect(await progress).toBe(false);
  });

  it('disconnects a user’s sockets when an admin deactivates them', async () => {
    const admin = await createAuthenticatedUser('admin');
    const citizen = await createAuthenticatedUser('citizen');
    const socket = await connect(citizen.token);

    const disconnected = nextEvent<string>(socket, 'disconnect');
    await api
      .patch(`/api/v1/users/${citizen.user._id.toString()}`)
      .set(admin.headers)
      .send({ isActive: false })
      .expect(200);

    expect(await disconnected).toBe('io server disconnect');
  });

  describe('token expiry', () => {
    async function tokenFor(expiresIn: jwt.SignOptions['expiresIn']): Promise<string> {
      const { user } = await createAuthenticatedUser('citizen');
      return jwt.sign({ sub: user._id.toString(), email: user.email }, config.jwtAccessSecret, {
        algorithm: 'HS256',
        expiresIn,
      });
    }

    it('disconnects the socket when its access token expires', async () => {
      const socket = await connect(await tokenFor(2));
      expect(await nextEvent<string>(socket, 'disconnect', 4000)).toBe('io server disconnect');
    });

    it('keeps long-lived tokens connected (timer delay above the 2^31-1 ms limit)', async () => {
      const socket = await connect(await tokenFor('30d'));
      // Without the cap the server drops it ~1 ms in, possibly before a listener could attach
      await new Promise((resolve) => setTimeout(resolve, 500));
      expect(socket.connected).toBe(true);
    });
  });
});
