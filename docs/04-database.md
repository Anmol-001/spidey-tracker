# Database Design & MongoDB Architecture

## 1. Connection Architecture

The MongoDB connection is encapsulated inside `server/src/shared/config/database.ts`:

- **Resilience**: the server starts even if the database is unreachable and retries the connection every 5 seconds; `GET /health/ready` reports `503` until it succeeds.
- **Connection Events**: Explicit logging for `connected`, `error`, and `disconnected` events.
- **Graceful Shutdown**: Automatic disconnection upon `SIGINT` or `SIGTERM`.
- **Indexes**: `autoIndex` is on in every environment, so unique and TTL indexes exist without a migration step.

---

## 2. Entity Data Models

### User Entity (Sprint 2) — collection `users`

```typescript
interface IUser {
  username: string; // unique
  email: string; // unique, lower-cased
  passwordHash: string; // bcrypt, never selected by default
  role: 'citizen' | 'responder' | 'admin';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

### Incident Entity (Sprints 3.1 – 6.1) — collection `incidents`

```typescript
interface IIncident {
  title: string;
  description: string;
  category: 'crime' | 'fire' | 'accident' | 'medical' | 'natural_disaster' | 'other';
  latitude: number;
  longitude: number;
  address?: string | null;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'in_progress' | 'resolved';
  verification: 'unverified' | 'verified' | 'dismissed'; // independent of status
  createdBy: mongoose.Types.ObjectId;
  assignedTo: mongoose.Types.ObjectId | null;
  // GeoJSON point derived from longitude / latitude (never exposed by the API)
  location: { type: 'Point'; coordinates: [number, number] };
  // Audit trail, appended atomically with each assignment, status or verification change, or edit
  history: {
    action: 'assigned' | 'status_changed' | 'updated' | 'verification_changed';
    actor: mongoose.Types.ObjectId;
    fromStatus?: string | null;
    toStatus?: string | null;
    assignee?: mongoose.Types.ObjectId | null;
    verification?: string | null; // `verification_changed` entries: the new value
    fields?: string[]; // `updated` entries: the fields whose value changed
    at: Date;
  }[];
  // Photo metadata (max 5); bytes live in UPLOADS_DIR as `<id><ext>`
  attachments: {
    id: string; // random UUID
    contentType: 'image/jpeg' | 'image/png' | 'image/webp';
    size: number;
    uploadedBy: mongoose.Types.ObjectId;
    uploadedAt: Date;
  }[];
  createdAt: Date;
  updatedAt: Date;
}
```

**Indexes:** `category`, `severity`, `status`, `verification`, `createdBy`, `assignedTo`, `createdAt`, `{ status, createdAt }` (feeds), `{ location: '2dsphere' }` (radius queries), `{ latitude, longitude }` (map bounding boxes).

**Migration:** documents created before `location` existed get it from a one-off, idempotent pipeline update (`server.ts`, on the first database connection). Documents created before `verification` existed are set to `unverified` the same way.

### Refresh Token Entity (Sprint 5.1) — collection `refresh_tokens`

One document per issued refresh token (see `docs/05-api.md` §4.4 and §8.5).

```typescript
interface IRefreshToken {
  tokenHash: string; // SHA-256 of the cookie value (unique); the token itself is never stored
  userId: mongoose.Types.ObjectId; // indexed: deactivation and password changes delete all of a user's sessions
  familyId: string; // one per login; every rotated token shares it and is revoked with it
  expiresAt: Date; // TTL index: MongoDB deletes the document after this time
  rotatedAt: Date | null; // set when exchanged for a newer token (reuse detection)
  createdAt: Date;
}
```

Size stays bounded: tokens expire 7 days after issue and the TTL index removes them. An active session adds roughly one document per access-token lifetime (15 minutes by default).
