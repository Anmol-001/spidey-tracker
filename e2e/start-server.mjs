// Runs the built app (server/dist + client/dist) against a throwaway in-memory MongoDB, with
// the admin and responder from accounts.json already seeded. Started by playwright.config.ts.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

// These are the server workspace's dependencies; resolve them the way the server does
const requireFromServer = createRequire(new URL('../server/package.json', import.meta.url));
const bcrypt = requireFromServer('bcryptjs');
const mongoose = requireFromServer('mongoose');
const { MongoMemoryServer } = requireFromServer('mongodb-memory-server');

const accounts = JSON.parse(fs.readFileSync(new URL('./accounts.json', import.meta.url), 'utf8'));
const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri('spidey_tracker_e2e');

// There is no HTTP route that grants roles, so the staff accounts go straight into the database
const connection = await mongoose.createConnection(uri).asPromise();
const passwordHash = await bcrypt.hash(accounts.password, 10);
const now = new Date();
await connection.collection('users').insertMany(
  ['admin', 'responder'].map((role) => ({
    ...accounts[role],
    passwordHash,
    role,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  })),
);
await connection.close();

const port = process.env['E2E_PORT'] ?? '5055';
Object.assign(process.env, {
  // Production would mark the refresh cookie Secure, which plain-HTTP 127.0.0.1 cannot store
  NODE_ENV: 'development',
  PORT: port,
  MONGODB_URI: uri,
  JWT_ACCESS_SECRET: 'e2e-only-access-secret-0123456789abcdef',
  CORS_ORIGIN: `http://127.0.0.1:${port}`,
  CLIENT_DIST_DIR: path.resolve('client/dist'),
  UPLOADS_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'spidey-e2e-uploads-')),
  // Each spec file sends its own X-Forwarded-For, so it gets its own rate-limit budget
  TRUST_PROXY: '1',
  LOG_LEVEL: 'warn',
});

await import('../server/dist/server.js');
