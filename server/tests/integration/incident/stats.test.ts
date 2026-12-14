import { describe, it, expect, beforeEach } from 'vitest';
import { api } from '../../helpers/request.helper.js';
import { createAuthenticatedUser, createTestUser } from '../../helpers/auth.helper.js';
import { Incident } from '../../../src/modules/incident/incident.model.js';

type Auth = Awaited<ReturnType<typeof createAuthenticatedUser>>;

const DAY = 24 * 60 * 60 * 1000;

describe('GET /api/v1/incidents/stats', () => {
  let admin: Auth;
  let responder: Auth;
  let citizen: Auth;

  const seed = (overrides: Record<string, unknown> = {}) =>
    Incident.create({
      title: 'Overflowing community bin',
      description: 'Spotted swinging between towers downtown.',
      category: 'other',
      latitude: 40.7,
      longitude: -74,
      createdBy: citizen.user._id,
      ...overrides,
    });

  beforeEach(async () => {
    admin = await createAuthenticatedUser('admin', { username: 'admin_alpha' });
    responder = await createAuthenticatedUser('responder', { username: 'busy_responder' });
    citizen = await createAuthenticatedUser('citizen');
  });

  it('rejects unauthenticated requests (401) and citizens (403)', async () => {
    await api.get('/api/v1/incidents/stats').expect(401);
    const res = await api.get('/api/v1/incidents/stats').set(citizen.headers).expect(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('returns zero-filled stats on an empty database', async () => {
    const res = await api.get('/api/v1/incidents/stats').set(responder.headers).expect(200);
    const stats = res.body.data;

    expect(stats.total).toBe(0);
    expect(stats.byStatus).toEqual({ open: 0, in_progress: 0, resolved: 0 });
    expect(stats.bySeverity).toEqual({ low: 0, medium: 0, high: 0, critical: 0 });
    expect(Object.values(stats.byCategory).every((n) => n === 0)).toBe(true);
    expect(stats.unassigned).toBe(0);
    expect(stats.daily).toHaveLength(14);
    expect(stats.workload).toEqual([
      { id: responder.user._id.toString(), username: 'busy_responder', active: 0, resolved: 0 },
    ]);
  });

  it('counts incidents by status, severity, category, assignment and responder', async () => {
    const idle = await createTestUser({ role: 'responder', username: 'idle_responder' });
    // A deactivated responder still appears while holding incidents
    const former = await createTestUser({
      role: 'responder',
      username: 'former_responder',
      isActive: false,
    });
    await createTestUser({ role: 'responder', username: 'gone_responder', isActive: false });

    const r = responder.user._id;
    await seed({ category: 'garbage', severity: 'critical' });
    await seed({ category: 'garbage', assignedTo: r });
    await seed({ status: 'in_progress', assignedTo: r, severity: 'high' });
    await seed({ status: 'resolved', assignedTo: r, category: 'water_supply' });
    await seed({ status: 'resolved', severity: 'low' });
    await seed({ status: 'in_progress', assignedTo: former._id });

    const res = await api.get('/api/v1/incidents/stats').set(admin.headers).expect(200);
    const stats = res.body.data;

    expect(stats.total).toBe(6);
    expect(stats.byStatus).toEqual({ open: 2, in_progress: 2, resolved: 2 });
    expect(stats.bySeverity).toEqual({ low: 1, medium: 3, high: 1, critical: 1 });
    expect(stats.byCategory).toMatchObject({ garbage: 2, water_supply: 1, other: 3, roads: 0 });
    // Only the open, unassigned garbage report; the resolved unassigned one is done
    expect(stats.unassigned).toBe(1);
    expect(stats.workload).toEqual([
      { id: r.toString(), username: 'busy_responder', active: 2, resolved: 1 },
      { id: former._id.toString(), username: 'former_responder', active: 1, resolved: 0 },
      { id: idle._id.toString(), username: 'idle_responder', active: 0, resolved: 0 },
    ]);
    // Usernames only: no email or account state leaks
    expect(Object.keys(stats.workload[0])).toEqual(['id', 'username', 'active', 'resolved']);
  });

  it('buckets reports by calendar day in the requested time zone', async () => {
    const now = Date.now();
    await seed({ createdAt: new Date(now) });
    await seed({ createdAt: new Date(now) });
    await seed({ createdAt: new Date(now - 3 * DAY) });
    await seed({ createdAt: new Date(now - 20 * DAY) }); // outside the 14-day window

    const res = await api
      .get('/api/v1/incidents/stats')
      .query({ tz: 'Asia/Kolkata' })
      .set(responder.headers)
      .expect(200);
    const { daily, total } = res.body.data;

    // Kolkata is a fixed UTC+05:30 (no DST)
    const dayIn = (ms: number) => new Date(ms + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

    expect(total).toBe(4);
    expect(daily).toHaveLength(14);
    expect(daily.at(-1)).toEqual({ date: dayIn(now), reported: 2 });
    expect(daily.find((d: { date: string }) => d.date === dayIn(now - 3 * DAY))?.reported).toBe(1);
    expect(daily.reduce((sum: number, d: { reported: number }) => sum + d.reported, 0)).toBe(3);
    // Consecutive days, oldest first
    const gaps = daily
      .slice(1)
      .map((d: { date: string }, i: number) => Date.parse(d.date) - Date.parse(daily[i].date));
    expect(gaps.every((g: number) => g === DAY)).toBe(true);
  });

  it('rejects an unknown time zone or extra parameters (400)', async () => {
    await api
      .get('/api/v1/incidents/stats')
      .query({ tz: 'Mars/Olympus_Mons' })
      .set(admin.headers)
      .expect(400);
    await api.get('/api/v1/incidents/stats').query({ page: 2 }).set(admin.headers).expect(400);
  });
});
