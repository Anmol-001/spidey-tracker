import fs from 'fs';
import os from 'os';
import path from 'path';
import mongoose from 'mongoose';
import supertest from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { api } from '../../helpers/request.helper.js';
import { envSchema } from '../../../src/shared/config/config.js';

describe('Readiness probe', () => {
  it('reports ready while the database is connected (200)', async () => {
    const res = await api.get('/health/ready').expect(200);
    expect(res.body.data).toEqual({ status: 'ok', database: 'connected' });
  });

  it('reports 503 when the database is not connected', async () => {
    const spy = vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
    try {
      const res = await api.get('/api/v1/health/ready').expect(503);
      expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
      expect(res.body.error.details.database).toBe('disconnected');
    } finally {
      spy.mockRestore();
    }
  });
});

describe('Production environment validation', () => {
  const base = { NODE_ENV: 'production', JWT_ACCESS_SECRET: 'x'.repeat(32) };

  it('requires an explicit MONGODB_URI and a strong JWT secret in production', () => {
    const missingUri = envSchema.safeParse(base);
    const weakSecret = envSchema.safeParse({
      ...base,
      MONGODB_URI: 'mongodb://db/app',
      JWT_ACCESS_SECRET: 'replace_with_secure_secret',
    });

    expect(missingUri.success).toBe(false);
    expect(weakSecret.success).toBe(false);
    expect(envSchema.safeParse({ ...base, MONGODB_URI: 'mongodb://db/app' }).success).toBe(true);
  });

  it('keeps development defaults permissive', () => {
    const dev = envSchema.safeParse({ NODE_ENV: 'development', JWT_ACCESS_SECRET: 'dev' });
    expect(dev.success).toBe(true);
    expect(dev.data?.TRUST_PROXY).toBe(0);
  });
});

describe('Single-origin client serving (CLIENT_DIST_DIR)', () => {
  let dir: string;
  let spa: supertest.Agent;

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'civicpulse-dist-'));
    fs.mkdirSync(path.join(dir, 'assets'));
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><div id="root"></div>');
    fs.writeFileSync(path.join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');

    process.env['CLIENT_DIST_DIR'] = dir;
    vi.resetModules();
    const { createApp } = await import('../../../src/app.js');
    spa = supertest.agent(createApp());
  });

  afterAll(() => {
    delete process.env['CLIENT_DIST_DIR'];
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('serves index.html for client routes without caching it', async () => {
    const res = await spa.get('/incidents/123').expect(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.text).toContain('id="root"');
  });

  it('serves hashed assets with long-lived immutable caching', async () => {
    const res = await spa.get('/assets/app-abc123.js').expect(200);
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it('keeps JSON 404s for unknown API routes and JSON health', async () => {
    const missing = await spa.get('/api/v1/does-not-exist').expect(404);
    expect(missing.body.error.code).toBe('NOT_FOUND');
    const health = await spa.get('/health').expect(200);
    expect(health.body.success).toBe(true);
  });

  it('allows OpenStreetMap tiles in the Content-Security-Policy', async () => {
    const res = await spa.get('/').expect(200);
    expect(res.headers['content-security-policy']).toContain('img-src');
    expect(res.headers['content-security-policy']).toContain('https://tile.openstreetmap.org');
  });
});
