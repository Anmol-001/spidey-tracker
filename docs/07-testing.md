# Testing Strategy & Quality Assurance

## 1. Automated Testing Architecture & Philosophy (Sprint 3.5)

Spidey Tracker follows an observable-behavior-first automated testing strategy built on top of **Vitest**, **Supertest**, and **MongoDB Memory Server**.

### 1.1 Testing Philosophy

- **Observable Behavior Over Implementation Details**: Tests validate external HTTP contracts, status codes, standardized error envelopes, and persistent database state rather than internal function calls or private implementations.
- **Zero Production Database Coupling**: Integration and unit tests run entirely against isolated in-memory MongoDB instances (`mongodb-memory-server`) or dedicated test databases, completely isolated from development and production databases.
- **Strict Environment Isolation**: Tests run with `NODE_ENV=test`, dedicated test JWT secrets, test port bindings, and suppress debug/info log noise (`LOG_LEVEL=error`).
- **No Mocking of Security Primitives**: Authentication flows (bcrypt hashing, JWT generation and verification, role-based authorization guards, active account checks) use real crypto operations and the real Mongoose User/Incident models rather than synthetic mocks.

---

### 1.2 Testing Stack

| Technology                | Version / Purpose                                                                         |
| :------------------------ | :---------------------------------------------------------------------------------------- |
| **Vitest**                | Next-generation fast test runner native to ESM/NodeNext and TypeScript                    |
| **Supertest**             | HTTP assertion library testing the Express application via ephemeral server binding       |
| **MongoDB Memory Server** | Ephemeral, in-memory MongoDB daemon providing isolated database instances per test worker |
| **@vitest/coverage-v8**   | Native V8 coverage instrumentation engine                                                 |
| **Playwright**            | Browser end-to-end tests (Chromium) against the production build                          |

---

### 1.3 Test Directory Structure

```
server/
├── src/
├── tests/
│   ├── setup.ts                    # Global test environment configuration & lifecycle hooks
│   ├── helpers/
│   │   ├── db.helper.ts            # MongoMemoryServer lifecycle (start, clear, stop)
│   │   ├── auth.helper.ts          # Test user creation & JWT authentication helper
│   │   └── request.helper.ts       # Supertest binding against Express createApp()
│   ├── fixtures/
│   │   ├── user.fixture.ts         # User payload and attribute factories
│   │   └── incident.fixture.ts     # Incident payload factories
│   ├── unit/
│   │   ├── jwt.util.test.ts        # JWT token signing, verification & tampering unit tests
│   │   └── validate.test.ts        # Zod validation middleware unit tests
│   └── integration/
│       ├── auth/
│       │   ├── register.test.ts    # POST /api/v1/auth/register contract & conflict tests
│       │   ├── login.test.ts       # POST /api/v1/auth/login credentials & inactive user tests
│       │   ├── auth-me.test.ts     # GET /api/v1/auth/me identity probe & token rejection tests
│       │   └── session.test.ts     # Refresh cookie, rotation, reuse detection, logout, deactivation
│       ├── user/
│       │   ├── profile.test.ts     # GET / PATCH /api/v1/users/me: sanitization, single query, profile and password changes
│       │   └── admin-users.test.ts # Admin user directory and role / status management
│       ├── incident/
│       │   ├── create.test.ts      # POST /api/v1/incidents creation, defaults & invariant guards
│       │   ├── list.test.ts        # GET /api/v1/incidents pagination, filtering & ordering tests
│       │   ├── detail.test.ts      # GET /api/v1/incidents/:id detail retrieval, 404 & 400 tests
│       │   ├── lifecycle.test.ts   # Assignment, status transitions, history, concurrency
│       │   ├── stats.test.ts       # GET /api/v1/incidents/stats aggregation, time zones, RBAC
│       │   ├── update.test.ts      # PATCH / DELETE /api/v1/incidents/:id field permissions, moderation
│       │   ├── geo.test.ts         # Bounding-box and radius filters, antimeridian
│       │   ├── clusters.test.ts    # GET /api/v1/incidents/clusters grouping by zoom, filters, 400s
│       │   ├── verification.test.ts # Verify / dismiss, roles, reset on reporter edit, filters
│       │   └── attachments.test.ts # Photo upload, serving, limits, removal, file cleanup
│       ├── realtime/
│       │   └── socket.test.ts      # Socket.IO auth, events, reporter notices, system metrics, role change, token expiry
│       ├── production/
│       │   └── production.test.ts  # Readiness probe, production config, built-client serving
│       └── security/
│           └── security.test.ts    # Auth rate limiting, 413 payload cap, health bypass, RBAC tests
│
└── vitest.config.ts                # Server Vitest configuration

client/src/
├── features/auth/auth.schemas.test.ts               # Profile form validation
├── features/incidents/geo.test.ts                   # Map viewport → bbox query, longitude wrapping, browser location
├── features/incidents/incident.permissions.test.ts  # Which lifecycle, edit, triage and photo actions each role sees
├── features/incidents/incident.schemas.test.ts      # Report form validation
└── services/api.client.test.ts                      # Token renewal: shared refresh, retry, sign-out

e2e/                          # Playwright (config: playwright.config.ts at the root)
├── start-server.mjs          # Built server on an in-memory MongoDB, seeded admin + responder
├── accounts.json             # Seeded account names and the shared test password
├── helpers.ts                # Sign-in / sign-out, API shortcuts, test image
├── report-incident.spec.ts   # Citizen: register, report from their location with a photo, edit
├── dispatch.spec.ts          # Admin & responder: assign, triage, resolve, dashboard, delete
├── account.spec.ts           # Rename, password change, live system readings
├── map.spec.ts               # Map clusters and the radar scan (emulated browser location)
└── notifications.spec.ts     # The reporter's live notices: assigned, work started
```

---

### 1.4 Test Execution & Commands

All commands can be run from the repository root or within the `server` workspace:

| Scope      | Command                                    | Description                                             |
| :--------- | :----------------------------------------- | :------------------------------------------------------ |
| **Root**   | `npm test`                                 | Runs the server suite, then the client unit tests       |
| **Root**   | `npm run test:client`                      | Runs only the client unit tests (Vitest, no DOM)        |
| **Root**   | `npm run test:watch`                       | Runs the server test suite in interactive watch mode    |
| **Root**   | `npm run test:coverage`                    | Runs the server test suite with V8 code coverage report |
| **Root**   | `npm run test:e2e`                         | Builds both workspaces, then runs the Playwright suite  |
| **Server** | `npm test --workspace=server`              | Runs tests directly within server workspace             |
| **Server** | `npm run test:watch --workspace=server`    | Runs watch mode within server workspace                 |
| **Server** | `npm run test:coverage --workspace=server` | Runs coverage report within server workspace            |

**E2E runs.** Install the browser once per machine with `npx playwright install chromium`. `npm run test:e2e` builds the server and the client (`--mode e2e`, which reads `client/.env.e2e` so the client calls the API on its own origin), starts `e2e/start-server.mjs` on port 5055 (the built server on an in-memory MongoDB, uploads in a temporary directory, the admin and responder from `e2e/accounts.json` seeded) and runs the specs in Chromium. Locally a server already listening on 5055 is reused; CI always starts a fresh one. Each spec sends its own `X-Forwarded-For` header (the E2E server trusts one proxy hop), so specs do not share a rate-limit budget.

---

### 1.5 Database Lifecycle & Isolation Strategy

1. **Global Before All**: The test runner initializes `MongoMemoryServer` (or connects to `MONGODB_URI_TEST` if explicitly supplied) and establishes a Mongoose connection.
2. **Per-Test Cleanup (`beforeEach`)**: Every test begins with a clean slate; collections are cleared via `deleteMany({})` to prevent test-ordering state pollution.
3. **Global After All**: Mongoose disconnects cleanly, and the ephemeral `MongoMemoryServer` instance is stopped.
4. **Safety Guarantee**: If neither an in-memory server nor an explicit test URI is available, the setup aborts immediately with a clear configuration error. Production database URIs are never connected to during test execution.
5. **Pinned Binary**: The MongoDB version `mongodb-memory-server` downloads is pinned to 8.2.6 in the root `package.json` (`config.mongodbMemoryServer.version`), so library upgrades do not trigger a new (slow) download. Uploaded test photos go to a temporary directory (`tests/setup.ts` sets `UPLOADS_DIR`).

---

### 1.6 Rate Limiter & Security Testing Considerations

- **Layered Rate Limiting**: The production backend intentionally implements dual-layer rate limiting: an API-level limiter (`/api/v1/*`, 1000 req/15min) and an Auth-specific limiter (`/api/v1/auth/*`, 10 req/1min).
- **Test Isolation**: Rate limit testing runs in dedicated isolated integration suites. General endpoint suites execute with standard test volume well under threshold limits.
- **Health Endpoint Exemption**: `/health` explicitly bypasses the API rate limiter to guarantee monitoring probes are never throttled.
- **1MB Payload Enforcement**: Body parsers reject requests exceeding 1MB with `413 Payload Too Large` and standard error envelope `PAYLOAD_TOO_LARGE`. Photo uploads (`POST /incidents/:id/attachments`) accept up to 5MB.

---

### 1.7 CI/CD Readiness

The test infrastructure is fully headless and deterministic:

- Zero external dependencies or network requirements (uses embedded in-memory MongoDB binary).
- Runs on Node.js 20.19+ (Linux, macOS, Windows).
- Clean exit codes compatible with GitHub Actions or other CI pipelines (`vitest run` exits `0` on pass, `1` on failure).
- `.github/workflows/ci.yml` runs every gate (type-check, lint, format, server + client tests, build), then the Playwright E2E suite and a production `docker build` on each push to `main` and every pull request; see [08-deployment.md](08-deployment.md).

---

## 2. Quality Gates & Verification Rules

- **Type-Check Gate**: `tsc --noEmit` must pass with 0 errors before any commit or PR merge.
- **Linter Gate**: ESLint 9 must report 0 errors and 0 warnings.
- **Code Style Gate**: Prettier must verify all source files without formatting deviations.
- **Test Gate**: `npm test` (server integration + client unit suites) must pass.
- **Build Gate**: `npm run build` must succeed for both workspaces.
- **E2E Gate**: `npm run test:e2e` must pass (CI runs it after the gates above).

---

## 3. Sprint Verification Logs

### 3.0j Sprint 6.4 — Report Verification, System Metrics & Profile Editing Verification

**Automated (server):**

- `incident/verification.test.ts` (5 tests): an unassigned responder verifies a report, and repeating it writes no second history entry; citizens 403, unknown values 400, missing incidents 404; the report and edit endpoints reject `verification`; a reporter's edit resets it and an admin's does not; list and map filters work, and dismissed reports are not counted as unassigned.
- `user/profile.test.ts` (+3 tests): username and email change; a new password ends existing sessions and the old password stops working; wrong current password 403, taken username or email 409, empty, weak or `role` bodies 400.
- `realtime/socket.test.ts` (+3 tests): the reporter hears about verification; `system:metrics` reaches admins only; a demoted admin's socket is dropped.

**Automated (client):** `auth.schemas.test.ts` (2 tests) and `canVerify` (1 test).

**E2E (Playwright, production build) — 7/7:** new `account.spec.ts` (rename and change password, then stay signed in across a reload; live system readings), and `dispatch.spec.ts` now verifies the report first.

**Browser run** (built app, in-memory MongoDB): incidents stored without `verification` became `unverified` at startup; stopping the database made the System page say "The database is not answering."

### 3.0i Sprint 6.3 — Map Clustering, Radar Scan & Reporter Notifications Verification

**Automated (server):**

- `incident/clusters.test.ts` (4 tests):
  - At zoom 12, three reports about 50 m apart form one cluster. The cluster has no incident summary and sits at their average position. A report 6 km away is its own cluster, with its summary.
  - Without `bbox`, the whole world is covered. From zoom 17, every incident is its own cluster.
  - Status filters and the radius search apply.
  - Anonymous calls get 401. These get 400: no `zoom`, `zoom` 23, a fractional zoom, a partial radius, and `page`.
- `realtime/socket.test.ts` (+2 tests):
  - The reporter gets `incident:progress` on assignment (`assigned`) and when work starts (`status_changed`, summary payload). The responder does not get it.
  - There is no `incident:progress` for the reporter's own assignment. A responder assigned to their own report gets only `incident:assigned`.

**Automated (client):** `geo.test.ts` (+2 tests) covers `locateUser`. Positions are rounded to 6 decimals. A denied permission and a browser without geolocation give readable errors.

**E2E (Playwright, production build) — 5/5:**

- `map.spec.ts`:
  - The map shows a cluster bubble.
  - "Scan near me" with an emulated location shows the bubble of two reports from the same spot, with the caption "2 matching incidents in this area within 5 km of you."
  - A 25 km radius takes in the report 11 km away.
  - "Stop scan" clears the radius.
- `notifications.spec.ts`: the signed-in reporter sees "A responder was assigned to your report:", then "Work started on your report:". The link in the notice opens the incident.
- `report-incident.spec.ts` fills in the coordinates with "Use my location".

At the end of Sprint 6.3: server 139/139, client 20/20, E2E 5/5. A screenshot of the scan confirmed the bubble, the dashed 5 km circle and the caption. OpenStreetMap tiles do not load in the headless test browser (403), as before this sprint.

### 3.0h Sprints 6.0–6.2 — Editing, Geospatial, Photos & E2E Verification

**Automated (server):**

- `incident/update.test.ts` (9 tests) — the reporter edits an open report and history records only the changed fields; the GeoJSON `location` follows moved coordinates; an empty address clears it; reporters cannot set severity or edit once work has started; only the assigned responder triages severity and category; admins change any field; a no-op edit writes no history; other citizens 403, bad bodies 400, unknown incidents 404, anonymous 401; only admins delete.
- `incident/geo.test.ts` (4 tests) — radius filter (2 km vs 10 km), bounding boxes including one across the antimeridian, geo combined with attribute filters, partial radius parameters and malformed boxes 400.
- `incident/attachments.test.ts` (8 tests) — a photo is stored and served to any signed-in user; incidents stored before attachments existed accept photos; the reporter, assignee and admins may add photos, others 403; non-images, spoofed `Content-Type`, files over 5 MB and anonymous uploads are rejected; the 5-photo cap leaves no files behind; the uploader or an admin removes a photo and its file; deleting an incident deletes its files; malformed attachment IDs 400.

**Automated (client):** `geo.test.ts` (3 tests: viewport → `bbox`, wrapped longitudes, views wider than the world); `incident.permissions.test.ts` now covers edit, triage and photo permissions (8 tests).

**E2E (Playwright, Chromium, production build on one origin) — 4/4:** a citizen registers, reports an incident with a photo and edits the report; an admin assigns it and the responder triages severity, starts and resolves it, then opens the dashboard; an admin deletes an incident; the map view loads the incidents in the visible area.

**Mongoose 9 upgrade:** clears 4 critical `npm audit` advisories in the `mongodb` driver (`npm audit`: 0 vulnerabilities). At the end of Sprint 6.2: server 133/133, client 18/18, E2E 4/4.

**Container smoke run** (production image against `mongo:7`, all checks passed): runs as `node` with `/app/uploads` owned by `node`; readiness; client SPA fallback; CSP allows `blob:` images; register and report; radius and bounding-box queries; report edit recorded in history; photo written to the named volume and downloaded byte-for-byte; the image `HEALTHCHECK` command passes; the photo is still served after the container is replaced. Pre-6.0 data: an incident stored without `location` or `attachments` gets its `location` from the startup backfill, is found by radius search, loads, and accepts a photo.

### 3.0g Sprint 5.2 — Dashboard Verification

**Automated (server):** `incident/stats.test.ts` (5 tests) — anonymous 401 and citizen 403; zero-filled stats on an empty database; counts by status, severity, category, assignment and responder; daily buckets follow the requested time zone; unknown time zones and extra parameters 400.

### 3.0f Sprint 5.1 — Refresh-Token Sessions & Zod 4 Verification

**Automated (server):** `auth/session.test.ts` (7 tests) — login sets an `HttpOnly`, `SameSite=Strict` cookie scoped to `/api/v1/auth` and stores only the token hash; refresh returns a working access token and rotates the cookie; two simultaneous refreshes with one cookie both succeed and rotate it once; a replaced token reused after the 30 s grace window revokes the whole session; logout revokes and clears the cookie (idempotent); missing, unknown, expired tokens and inactive users are rejected; deactivation deletes the user's sessions so reactivation does not revive them. Mutation check: removing the atomic claim or the family revocation each fails exactly one of these tests.

**Automated (client):** `services/api.client.test.ts` (4 tests) — concurrent 401s share one refresh and are replayed; a rejected refresh signs out; a network failure keeps the session; an unreachable server during the initial restore reports `unavailable` and recovers on retry. Mutation check: removing the shared in-flight refresh fails the first test.

**Browser run** (headless Chrome, in-memory MongoDB, 20 s access tokens) — 19/19 against the dev server and 20/20 against the production build on one origin: sign-in; refresh cookie invisible to page scripts and no token in Web Storage; cookie flags (`Secure` in production, kept by Chrome on `http://localhost`); reload restores the session; after expiry the socket is renewed and live updates still arrive; navigation after expiry renews transparently; simultaneous refreshes; sign-out survives reload; deactivation signs an open page out; register and report forms validate with Zod 4.

**Zod 4 migration:** every request, env and form schema was run on a fixed set of good and bad inputs before (Zod 3.25.76) and after (Zod 4.6.7). Parsed values and all custom messages are identical; only Zod's built-in default messages changed wording (e.g. `Expected string, received number` → `Invalid input: expected string, received number`, `Unrecognized key(s) in object: 'x'` → `Unrecognized key: "x"`). `npm audit`: 0 vulnerabilities.

### 3.0e Sprint 5.0 — Production Readiness Verification

**Automated (server):** `production/production.test.ts` — readiness `200` / `503` by database state, production env validation (missing `MONGODB_URI`, short or placeholder `JWT_ACCESS_SECRET` rejected), built-client serving: `index.html` fallback for client routes with `no-cache`, immutable caching for `/assets/*`, and JSON 404s preserved for unknown `/api/*` and `/health/*` paths (8 tests).

**Container smoke run:** `docker compose up --build` (13/13 passed): client routes served as `index.html` with `no-cache`, hashed assets `immutable`, CSP allows OpenStreetMap tiles, unknown `/api` path keeps a JSON 404, container runs as `node`, register / login, `promote-admin.js` inside the image, same-origin Socket.IO handshake and `incident:created` delivery. Readiness returned `503` with MongoDB stopped and recovered to `200` 12 s after it restarted, without restarting the app.

### 3.0d Sprints 3.10 & 4.0 — Admin Console, Map, Real-Time Verification

**Automated (server):** `realtime/socket.test.ts` — anonymous / invalid / inactive handshakes rejected, `incident:created` broadcast, `incident:assigned` only to the assignee while everyone gets `incident:updated` (summary payload without `history` / `users`), status change broadcast, deactivation disconnects sockets, token expiry disconnects sockets while tokens longer than Node's ~24.8-day timer limit stay connected (7 tests). `incident/lifecycle.test.ts` adds the `users` lookup (no emails) and `createdBy` filter (2 tests).

**End-to-end browser run** (19/19 passed): report via map click, "Reported by me" scope, map view markers, **live assignment notice to the responder**, **citizen detail updating without reload** when the responder changes status, names in history, responder resolve, admin console access control, self-row lock, role change persisted, deactivation signs the user out, unknown incident.

### 3.0c Sprint 3.9 — Incident Experience Verification

**Automated (client, Vitest):** `incident.permissions.test.ts` (UI lifecycle rules match the server: assignee/admin actions, admin-only reopen, no start while unassigned, admin-only assignment of unresolved incidents) and `incident.schemas.test.ts` (report form validation, NaN coordinates, ranges, categories) — 7 tests.

**End-to-end smoke** (headless Chrome over DevTools Protocol, API on in-memory MongoDB; admin created with the `admin:promote` CLI, responder role granted via `PATCH /users/:id`) — 18/18 passed:

| Role      | Scenarios                                                                                                       |
| :-------- | :-------------------------------------------------------------------------------------------------------------- |
| Citizen   | Report form + map render, map click fills coordinates, submit → detail page, no actions shown, incident in list |
| Admin     | Assign form without "Start work" while unassigned, responder directory, assignment recorded in history          |
| Responder | "Assigned to me" filter, start work → in progress, resolve → resolved, no reopen button                         |
| Admin     | Reopen available (assignment hidden once resolved), reopen recorded                                             |
| Any       | Status filter from URL, filter change updates URL + list, malformed / unknown incident id → not found           |

### 3.0b Sprint 3.8 — Frontend Auth Flow Verification

Manual end-to-end smoke run (headless Chrome driven over the DevTools Protocol, API on an in-memory MongoDB). No automated client test suite exists yet.

| Scenario                                             | Result  |
| :--------------------------------------------------- | :-----: |
| Register → auto sign-in → `/account` shows profile   | ✅ Pass |
| Token stored in `sessionStorage`                     | ✅ Pass |
| `/login` redirects an already signed-in user         | ✅ Pass |
| Sign out → `/login`, token cleared                   | ✅ Pass |
| Empty login form shows field errors                  | ✅ Pass |
| Wrong password shows server message                  | ✅ Pass |
| Anonymous `/account` → `/login` → back to `/account` | ✅ Pass |
| Invalid stored token cleared → `/login`              | ✅ Pass |

### 3.0a Sprint 3.7 — Admin User Management Verification

Automated in `server/tests/integration/user/admin-users.test.ts` (14 tests).

| Area          | Scenarios                                                                                                                                               |
| :------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Directory     | Newest-first pagination, no sensitive fields, `role` / `isActive` filters, invalid/unknown params 400, non-admin 403, anonymous 401                     |
| Role & status | Promote citizen → responder, deactivate (existing token rejected 401), reactivate, admin demotes another admin                                          |
| Guards        | Self-demotion / self-deactivation 403, citizen self-elevation 403, empty / invalid / profile-field bodies 400, unknown user 404                         |
| Bootstrap     | `promoteToAdmin` promotes + reactivates by case-insensitive email; unknown email 404. CLI exit code 1 on missing arg / unreachable DB verified manually |

### 3.0 Sprint 3.6 — Assignment & Status Lifecycle Verification

Automated in `server/tests/integration/incident/lifecycle.test.ts` (20 tests).

| Area        | Scenarios                                                                                                                                                                                   |
| :---------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Assignment  | Admin assigns (200 + history), reassignment, citizen/responder 403, unauthenticated 401, non-responder/inactive/unknown 400, malformed/extra fields 400, unknown incident 404, resolved 409 |
| Lifecycle   | Full `open → in_progress → resolved → open`, history order and actors, detail exposes history / list does not                                                                               |
| Permissions | Unassigned responder 403, citizen 403, responder reopen 403                                                                                                                                 |
| Transitions | Skipped/same-status transitions 409, unassigned start 409, invalid status/extra fields 400, unknown incident 404                                                                            |
| Concurrency | Two simultaneous `in_progress → resolved` requests: exactly one 200, one 409, single history entry                                                                                          |
| Filtering   | `assignedTo` filter returns only the responder's incidents; malformed value 400                                                                                                             |

### 3.1 Sprint 3.2 — Create Incident API Verification

| Category                | Test Scenario                | Request / Input                                             | Expected Result                                               |  Status   |
| :---------------------- | :--------------------------- | :---------------------------------------------------------- | :------------------------------------------------------------ | :-------: |
| **Positive Flow**       | Successful Incident Creation | `POST /api/v1/incidents` with valid payload & Bearer token  | `201 Created` with full `IncidentResponseDto` envelope        | ✅ Passed |
| **Authentication Gate** | Missing Authorization Header | `POST /api/v1/incidents` without Bearer token               | `401 Unauthorized` (`UNAUTHORIZED`)                           | ✅ Passed |
| **Authentication Gate** | Invalid / Expired JWT        | `POST /api/v1/incidents` with malformed Bearer token        | `401 Unauthorized` (`UNAUTHORIZED`)                           | ✅ Passed |
| **Validation Gate**     | Missing Required Fields      | `POST /api/v1/incidents` with empty body or missing fields  | `400 Bad Request` (`VALIDATION_ERROR`)                        | ✅ Passed |
| **Validation Gate**     | Invalid Incident Category    | `POST /api/v1/incidents` with category not in enum          | `400 Bad Request` (`VALIDATION_ERROR`)                        | ✅ Passed |
| **Validation Gate**     | Out-of-Bounds Coordinates    | `POST /api/v1/incidents` with lat > 90 or lng > 180         | `400 Bad Request` (`VALIDATION_ERROR`)                        | ✅ Passed |
| **Validation Gate**     | Unknown Properties Rejected  | `POST /api/v1/incidents` sending `status` or `severity`     | `400 Bad Request` (`VALIDATION_ERROR`) due to `.strict()`     | ✅ Passed |
| **Business Rule**       | Automated `createdBy`        | Verified against authenticated `req.user.id`                | `createdBy` matches token user ObjectId                       | ✅ Passed |
| **Business Rule**       | Default `status`             | Verified on returned DTO and DB record                      | `status` equals `"open"` (`INCIDENT_STATUS.OPEN`)             | ✅ Passed |
| **Business Rule**       | Default `severity`           | Verified on returned DTO and DB record                      | `severity` equals `"medium"` (`INCIDENT_SEVERITY.MEDIUM`)     | ✅ Passed |
| **Business Rule**       | Default `assignedTo`         | Verified on returned DTO and DB record                      | `assignedTo` equals `null`                                    | ✅ Passed |
| **Persistence**         | MongoDB Storage              | Database query check for created document                   | Document saved with correct fields, schema types & timestamps | ✅ Passed |
| **Regression**          | Existing Modules             | Health, Auth (`register`, `login`, `me`), User (`users/me`) | All endpoints functioning normally with zero regressions      | ✅ Passed |
| **Static Quality Gate** | Strict Type-Checking         | `npm run type-check --workspace=server`                     | 0 TypeScript compilation errors                               | ✅ Passed |
| **Static Quality Gate** | Linting Standards            | `npm run lint --workspace=server`                           | 0 ESLint errors and 0 warnings                                | ✅ Passed |
| **Static Quality Gate** | Code Formatting              | `npx prettier --check` across workspace                     | 100% compliant code style                                     | ✅ Passed |
| **Build Gate**          | Monorepo Server Build        | `npm run build --workspace=server`                          | Clean production build                                        | ✅ Passed |

---

### 3.2 Sprint 2.5 — Role-Based Authorization Verification

| Category                 | Test Scenario                 | Request / Input                                                 | Expected Result                     |  Status   |
| :----------------------- | :---------------------------- | :-------------------------------------------------------------- | :---------------------------------- | :-------: |
| **Authentication Gate**  | Missing Authorization Token   | Protected route without `Authorization` header                  | `401 Unauthorized` (`UNAUTHORIZED`) | ✅ Passed |
| **Authentication Gate**  | Invalid / Expired JWT         | Protected route with malformed Bearer token                     | `401 Unauthorized` (`UNAUTHORIZED`) | ✅ Passed |
| **Role Authorization**   | Insufficient Role Permission  | Protected route with role not in `allowedRoles`                 | `403 Forbidden` (`FORBIDDEN`)       | ✅ Passed |
| **Role Authorization**   | Authorized Role Match         | Protected route with matching allowed role                      | `200 OK` / Successful action        | ✅ Passed |
| **Context Augmentation** | Role Attachment in `req.user` | Verified DB role projected directly on request                  | `req.user.role` populated correctly | ✅ Passed |
| **Regression**           | User Profile Endpoint         | `GET /api/v1/users/me` with valid citizen/responder/admin token | `200 OK` with `UserResponseDto`     | ✅ Passed |
| **Regression**           | Registration & Login          | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`         | `201 Created` & `200 OK`            | ✅ Passed |
| **Regression**           | Operational Health            | `GET /health`, `GET /api/v1/health`                             | `200 OK` (`{"status": "ok"}`)       | ✅ Passed |
| **Static Quality Gate**  | Strict Type-Checking          | `npm run type-check --workspace=server`                         | 0 TypeScript compilation errors     | ✅ Passed |
| **Static Quality Gate**  | Linting Standards             | `npm run lint --workspace=server`                               | 0 ESLint errors and 0 warnings      | ✅ Passed |
| **Static Quality Gate**  | Code Formatting               | `npx prettier --check` across workspace                         | 100% compliant code style           | ✅ Passed |
| **Build Gate**           | Monorepo Build                | `npm run build`                                                 | Clean production build              | ✅ Passed |

---

### 3.3 Sprint 2.4 — User Profile Module Verification

| Category                | Test Scenario          | Request / Input                                                    | Expected Result                                        |  Status   |
| :---------------------- | :--------------------- | :----------------------------------------------------------------- | :----------------------------------------------------- | :-------: |
| **Authentication**      | Missing Bearer Token   | `GET /api/v1/users/me` (No Auth Header)                            | `401 Unauthorized` (`UNAUTHORIZED`)                    | ✅ Passed |
| **Authentication**      | Invalid Format Header  | `GET /api/v1/users/me` (`Authorization: Basic xyz`)                | `401 Unauthorized` (`UNAUTHORIZED`)                    | ✅ Passed |
| **Authentication**      | Expired / Tampered JWT | `GET /api/v1/users/me` (`Authorization: Bearer invalid.token.str`) | `401 Unauthorized` (`UNAUTHORIZED`)                    | ✅ Passed |
| **Profile Retrieval**   | Valid JWT Token        | `GET /api/v1/users/me` (`Authorization: Bearer <valid_jwt>`)       | `200 OK` with full `UserResponseDto`                   | ✅ Passed |
| **Data Sanitization**   | Response DTO Audit     | Inspect returned `data` object                                     | `passwordHash`, `__v`, and `_id` excluded; `id` mapped | ✅ Passed |
| **Regression**          | Health Endpoints       | `GET /health`, `GET /api/v1/health`                                | `200 OK` (`{"status": "ok"}`)                          | ✅ Passed |
| **Regression**          | User Registration      | `POST /api/v1/auth/register`                                       | `201 Created` with sanitized user payload              | ✅ Passed |
| **Regression**          | User Login             | `POST /api/v1/auth/login`                                          | `200 OK` with valid signed `accessToken`               | ✅ Passed |
| **Regression**          | Auth Probe             | `GET /api/v1/auth/me`                                              | `200 OK` with `{ id, email }` identity payload         | ✅ Passed |
| **Static Quality Gate** | Strict Type-Checking   | `npm run type-check --workspace=server`                            | 0 TypeScript compilation errors                        | ✅ Passed |
| **Static Quality Gate** | Linting Rules          | `npm run lint --workspace=server`                                  | 0 ESLint errors and 0 warnings                         | ✅ Passed |
| **Static Quality Gate** | Prettier Formatting    | `npx prettier --check` across modified and new files               | 100% compliant with Prettier code style                | ✅ Passed |
