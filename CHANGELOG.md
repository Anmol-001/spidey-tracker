# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

### Changed: a modern, minimal interface

Every screen was redesigned. See `.ai/frontend/UI_DESIGN_SYSTEM.md`.

- **Type**: Anek Latin, self-hosted with its width axis (condensed for titles, normal for text), with Anek Devanagari for Marathi and Hindi. Google Fonts (Inter, Outfit, JetBrains Mono) are no longer loaded.
- **The kerb**: an issue's status is drawn as three painted segments, Open, In progress and Resolved, in list rows, on the issue page (with the date of each stage), on the landing page and on the dashboard. Map markers follow the same colours.
- **Layout**: one white page with hairlines instead of cards; a header with an account menu (sign-out moved into it) and a menu on phones; the service status shows as a banner only when something is wrong, and in the footer.
- **Issues**: compact filters folded behind a button on phones, a clear-filters action, loading placeholders, empty states that say what to do, relative times, a severity meter, backers count per row.
- **Issue page**: status, severity and verification under the title, the kerb with dates, staff actions first on phones, "Get directions", before/after photos without repeating them below.
- **Report form**: category tiles with icons, photo previews before sending, sections for what, where and photos.
- **Dashboard**: one lead figure (unresolved issues), the status split as a segmented bar, values at the bar tips, a validated teal ramp for severity, tooltips on keyboard focus too.
- **Admin**: users table with role pickers and status dots; system page with live readings and the service status (moved from the landing page).
- Fixed: the not-found page still used Spidey Tracker wording.
- Removed `framer-motion` (the one animation is CSS) and the unused `Card` component.

### Changed: Spidey Tracker is now CivicPulse

The app is now **CivicPulse**, for reporting civic issues in Indian cities and following them until they are fixed.

- Categories are civic: `roads`, `garbage`, `streetlights`, `water_supply`, `drainage`, `stray_animals`, `trees`, `other`. The emergency set (`crime`, `fire`, `accident`, `medical`, `natural_disaster`) is retired.
- New light design and logo; the interface says "issues" and shows roles as Resident, Field officer and Admin (the API keeps `citizen`, `responder`, `admin`). Maps start over India. The landing page explains the service to residents.
- Package names `@civicpulse/client`, `@civicpulse/server`; default database `civicpulse`; the refresh cookie is now `refresh_token`, so every user signs in once more.
- Postman files renamed to `CivicPulse API` / `CivicPulse - Local`.

### Added

- **"Me too" support**: `POST` / `DELETE /api/v1/incidents/:id/support`. Responses carry `supportCount` and the caller's `supportedByMe`; broadcasts carry only the count. `GET /incidents?sort=most_supported` ranks by support. The reporter cannot back their own report; resolved reports cannot be backed.
- **Proof photo to resolve**: photos have a `kind`, `report` or `resolution` (`?kind=` on upload), limited to 5 each. Resolving requires a resolution photo from the assigned responder or an admin; resolution photos stay while the incident is resolved. Resolved issues show the photos before and after.
- `npm run db:migrate --workspace=server`: moves retired categories to `other`, adds support fields, tags existing photos as `report`. Safe to repeat.
- Tests: support (8), resolution photos (6), migration (2), cluster bounds, a support broadcast check, client permission tests, and a Playwright "me too" spec; the dispatch spec now proves the fix before resolving.

### Fixed

- The map opened zoomed in on a single spot whenever all incidents were in one city: at world zoom they formed one cluster, and the map fitted its centre at street level. Clusters now include `bounds`; the map fits the union of every cluster's bounds, and clicking a cluster zooms to its bounds.

- Server logs:
  - Errors passed to the logger printed as `{}`, so startup failures, uncaught exceptions and unhandled rejections lost their message and stack. They now print the stack and the error's own fields (such as `code`).
  - `LOG_LEVEL` was validated but never applied. It now filters output (`debug` < `info` < `warn` < `error`, default `info`).
  - In production a 500 was logged only as "Internal server error". The log now carries the real error and stack; the response stays generic.
  - Rejected requests (4xx) are logged at `info` instead of `error`. Every signed-out page load gets a 401 from `POST /auth/refresh`, which was logged as an error.
  - Closing the database on purpose (shutdown, `admin:promote`) no longer logs "MongoDB disconnected" as a warning.
- Malformed JSON bodies get `400 BAD_REQUEST` instead of `500`.
- Outside production, the Content Security Policy no longer sends `upgrade-insecure-requests`, which left a blank page when the built client was opened over plain HTTP from another device.
- The health card and the navbar use the readiness probe (`GET /health/ready`) and show "Database Offline" when the API is up but MongoDB is not. Before, they showed "Grid Online" with the database down.
- The client logs API errors to the browser console only in development.
- On phones, the admin Users table hides the Joined column, so the role and Deactivate controls fit without scrolling.

### Added

- Tests: `unit/logger.test.ts` (6), malformed JSON and CSP tests in `security.test.ts` (2), client `health.test.ts`.

## [6.4.0] - 2026-12-13 (Sprint 6.4 Report Verification, System Metrics & Profile Editing)

### Added

- Report verification: `PATCH /api/v1/incidents/:id/verification` (any responder or admin) sets `unverified`, `verified` or `dismissed`.
  - It is separate from the status lifecycle and is recorded in the history.
  - The reporter is notified (`incident:progress` with `action: "verification_changed"`).
  - When a reporter edits a verified or dismissed report, it returns to `unverified`.
  - `verification` filters the incident list and the map clusters. The client shows a badge, a filter and "Verify report" / "Dismiss report" buttons.
- Live system metrics: `system:metrics` socket event, sent to admins every 3 seconds with database response time, memory, event loop use, live connections and uptime. Shown on the new System page (`/admin/system`).
- Profile editing: `PATCH /api/v1/users/me` and a form on `/account` change the username, email and password. The current password is always required, and a new password ends every session.
- Tests: `incident/verification.test.ts` (5), profile updates (3), 3 socket tests, client `auth.schemas.test.ts` (2) and `canVerify` (1), Playwright `account.spec.ts` (2).
- Postman requests `PATCH /incidents/:id/verification` and `PATCH /users/me`.

### Changed

- Incident responses include `verification`. Existing incidents are set to `unverified` at the first start.
- The dashboard's "Unassigned" count leaves out dismissed reports.
- Changing a user's role drops their live sockets, which reconnect with the new role.
- The general API rate limit is 1000 requests per IP per 15 minutes (was 100), because map panning, live updates and shared office networks could exhaust it in normal use. The limit on password endpoints stays at 10 per minute.
- The account page is code-split, because its form uses Zod and react-hook-form.

## [6.3.0] - 2026-12-11 (Sprint 6.3 Map Clustering, Radar Scan & Reporter Notifications)

### Added

- `GET /api/v1/incidents/clusters?zoom=` groups the matching incidents into map clusters:
  - Incidents share a cluster when they fall in the same grid cell, about 64 px wide at that zoom. From zoom 17, every incident is its own cluster.
  - It takes the same filters as the incident list, including `bbox` and `lat` + `lng` + `radiusKm`.
  - It returns at most 500 clusters, largest first, plus the total number of matching incidents.
- `incident:progress` socket event, sent to the reporter when someone else assigns their incident or changes its status. The client shows "A responder was assigned to your report", "Work started on your report", "Your report was resolved" or "Your report was reopened".
- Client map view shows clusters as numbered bubbles. Clicking one, or pressing Enter on it, zooms in. A single incident keeps its status-colored marker and popup.
- Radar scan on the map: "Scan near me" uses the browser's location and draws a 1, 5 or 25 km circle. The map and its count then cover only incidents inside that circle.
- "Use my location" on the report form fills in the latitude and longitude.
- Tests:
  - Server: `incident/clusters.test.ts` (4 tests) and 2 socket tests for `incident:progress`.
  - Client: 2 `locateUser` tests in `geo.test.ts`.
  - Playwright: new `map.spec.ts` and `notifications.spec.ts`. `report-incident.spec.ts` now uses "Use my location".
- Postman request `GET /incidents/clusters`.

### Changed

- The incidents map loads clusters instead of at most 100 incidents, so it shows every incident in view at any zoom.

## [6.2.0] - 2026-12-11 (Sprint 6.2 E2E Tests & Release Packaging)

### Added

- Playwright end-to-end suite (`e2e/`, `npm run test:e2e`): 4 browser scenarios against the production build on an in-memory MongoDB: a citizen reports an incident with a photo and edits it; an admin assigns and the responder triages, resolves and opens the dashboard; an admin deletes an incident; the map loads the incidents in its visible area.
- CI `e2e` job (headless Chromium); the Playwright report is uploaded when it fails.
- Release workflow (`.github/workflows/release.yml`): pushing a `v*` tag publishes the Docker image to GitHub Container Registry (`:<tag>` and `:latest`) and creates a GitHub release with generated notes.

### Changed

- Docs brought up to date for Sprints 6.0–6.2 (architecture, database, API, testing, deployment, roadmap); the PRD's v1 scope is complete.

## [6.1.0] - 2026-12-11 (Sprint 6.1 Photo Attachments)

### Added

- Up to 5 photos per incident: `POST /api/v1/incidents/:id/attachments` (raw JPEG, PNG or WebP body, at most 5 MB), `GET` and `DELETE /api/v1/incidents/:id/attachments/:attachmentId`. The reporter, the assigned responder and admins add photos; the uploader or an admin removes them. The format is read from the file's bytes, not the declared `Content-Type`.
- Photos are stored on local disk under `UPLOADS_DIR` (`/app/uploads` in the image, the `uploads` volume in Compose) and served only to signed-in users. Deleting an incident deletes its photos.
- Client: photo picker on the report form and a Photos section on the incident page. Photos are re-encoded in the browser as JPEG (at most 2048 px), which strips EXIF metadata such as GPS position.
- `server/tests/integration/incident/attachments.test.ts` (8 tests).

### Changed

- `413` responses name the limit that applied (1MB for JSON bodies, 5MB for photos).
- CSP `img-src` allows `blob:` (photos are displayed from authenticated downloads).

## [6.0.0] - 2026-12-11 (Sprint 6.0 Incident Editing, Moderation & Geospatial Queries)

### Added

- `PATCH /api/v1/incidents/:id`: the reporter edits title, description, category, address and location while the incident is `open`; the assigned responder triages `severity` and `category`; admins change any of these. Fields outside the caller's permission are rejected with `403`; a concurrent assignment or status change returns `409`. Each edit appends an `updated` history entry listing the changed fields.
- `DELETE /api/v1/incidents/:id` (admin, `204`) for moderation; broadcasts `incident:deleted`.
- Geospatial filters on `GET /api/v1/incidents`: `bbox=minLng,minLat,maxLng,maxLat` (boxes crossing the antimeridian supported) and `lat` + `lng` + `radiusKm`. Incidents gain a GeoJSON `location` with a `2dsphere` index, backfilled at startup for existing incidents.
- Client: "Edit report" page (`/incidents/:id/edit`), severity and category triage on the incident page, admin "Delete incident", edit entries in the timeline. The map view loads the incidents inside the visible area as it is panned and zoomed.
- `incident/update.test.ts` (9 tests), `incident/geo.test.ts` (4 tests), client `geo.test.ts` (3 tests); permission tests extended.

### Changed

- Mongoose 8.9 → 9.13 and mongodb-memory-server 11 → 12. Mongoose 9 requires Node.js 20.19 or later. The test MongoDB binary stays at 8.2.6 (pinned in the root `package.json`).

### Security

- 4 critical advisories in the `mongodb` driver cleared by the Mongoose 9 upgrade; `npm audit` reports 0 vulnerabilities.

## [5.2.0] - 2026-12-11 (Sprint 5.2 Dashboard & Analytics)

### Added

- `GET /api/v1/incidents/stats` (responder, admin): counts by status, severity and category, unresolved unassigned count, reports per day for the last 14 days and responder workload, from one `$facet` aggregation. Optional `tz` (IANA zone, default `UTC`) sets the day boundaries; unknown zones are rejected with `400`.
- Dashboard page (`/dashboard`, responders and admins, code-split): stat tiles, reports-per-day column chart with a table view, severity and category bars, responder workload table. Refreshes live on incident socket events.
- Navbar "Dashboard" link for responders and admins.
- `server/tests/integration/incident/stats.test.ts` (5 tests); Postman request `GET /incidents/stats`.

## [5.1.0] - 2026-12-03 (Sprint 5.1 Sessions & Zod 4)

### Added

- Refresh-token sessions: `POST /api/v1/auth/refresh` (new access token, rotated cookie) and `POST /api/v1/auth/logout` (`204`, revokes the session). Login now also sets the `spidey_refresh` cookie: httpOnly, `SameSite=Strict`, `Path=/api/v1/auth`, `Secure` in production, 7-day sliding lifetime.
- `refresh_tokens` collection: SHA-256 hash only, TTL index on `expiresAt`, one `familyId` per login. Every refresh rotates the token; a token reused more than 30 s after rotation revokes its whole family. Deactivating a user deletes all of their sessions.
- Client silent renewal: the session is restored from the cookie on page load; a `401` triggers one shared refresh and replays the request; the socket renews its token when the server cuts it off.
- `server/tests/integration/auth/session.test.ts` (7 tests) and `client/src/services/api.client.test.ts` (4 tests).

### Changed

- The access token lives in memory only (was `sessionStorage`); sessions now survive reloads, new tabs and access-token expiry.
- Zod 3.25 → 4.6.7 (server and client), `@hookform/resolvers` 3 → 5.9.2. Custom validation messages and parsed outputs are unchanged; email is trimmed and lower-cased before the format check.
- Login and register pages are code-split: main bundle 566 kB → 434 kB.
- `docs/04-database.md` rewritten to match the models; `docs/05-api.md` auth responses corrected; `docs/06-roadmap.md` brought up to date.

### Removed

- Unused `createUserSchema` / `CreateUserInput` (users are created only through registration).

### Security

- Advisory GHSA-mrhx-c7xc-m3w5 fixed by the Zod 4 upgrade; `npm audit` reports 0 vulnerabilities.
- No token is kept in Web Storage, so a script injected into the page cannot read a long-lived credential.
- Note: messages Zod writes itself (where no custom message is set, e.g. an unknown key under `.strict()`) use Zod 4 wording.

## [5.0.0] - 2026-12-03 (Sprint 5.0 Production Readiness)

### Added

- Readiness probe `GET /health/ready` (also under `/api/v1`): `200` when MongoDB is connected, `503 SERVICE_UNAVAILABLE` otherwise.
- Single-origin serving of the built client (`CLIENT_DIST_DIR`): SPA fallback with `no-cache`, immutable caching for hashed `/assets/*`, JSON 404s kept for `/api` and `/health`.
- `TRUST_PROXY` setting (Express `trust proxy`) so rate limiting sees real client IPs behind a load balancer.
- Multi-stage `Dockerfile` (non-root, `HEALTHCHECK` on readiness), `.dockerignore`, `docker-compose.yml` (app + MongoDB 7).
- GitHub Actions CI (`.github/workflows/ci.yml`): type-check, lint, format, tests, build and Docker image build.
- `docs/08-deployment.md` deployment & operations guide.
- `server/tests/integration/production/production.test.ts` (8 tests).

### Changed

- Production startup fails fast without `MONGODB_URI` or with a short / placeholder `JWT_ACCESS_SECRET`.
- MongoDB connection retries every 5 s after an initial failure instead of staying down.
- Helmet CSP allows OpenStreetMap tiles; Leaflet CSS is bundled instead of loaded from unpkg.
- Home page: sign-in / report calls to action replace the Sprint 1 placeholder badges; page is code-split (framer-motion leaves the main bundle).
- Navbar collapses to icons on small screens; dead "Dashboard" / "Grid Telemetry" links removed.
- `buttonClass()` helper; button-styled router links no longer nest a `<button>` inside an `<a>`.
- Dependencies refreshed within semver ranges to clear advisories (axios, express/body-parser, compression, engine.io, follow-redirects, cross-spawn, vitest and others); `ws` pinned to `^8.23.0` via `overrides`.

### Fixed

- Socket expiry timer capped at Node's 2³¹−1 ms limit: tokens valid for more than ~24.8 days no longer disconnect their socket 1 ms after connecting.
- The client socket keeps reconnecting after network loss instead of giving up after 5 attempts (~20 s), so live updates survive a server restart.

### Removed

- Unused root `mongodb` dependency and unused `UserService.getProfile`.

### Security

- Database connection URI (with credentials) is no longer written to the logs.
- Known remaining advisory: Zod 3 GHSA-mrhx-c7xc-m3w5 (oversized constrained collections). No schema validates a collection, so it is not reachable; fixed by a future Zod 4 migration.

---

## [4.0.0] - 2026-12-03 (Sprint 4.0 Real-Time Updates)

### Added

- Authenticated Socket.IO gateway: handshake token verification (`resolveAuthenticatedUser`, shared with HTTP auth), `authenticated` and `user:<id>` rooms, disconnect on token expiry and on admin deactivation.
- `incident.events.ts` publisher: `incident:created`, `incident:updated` (broadcast) and `incident:assigned` (assignee only), emitted after successful writes with summary payloads.
- Client real-time bridge: `socket.client.ts` token auth, `useIncidentRealtime` query invalidation, `RealtimeNotifications` assignment notice; Vite `/socket.io` WebSocket proxy.
- `server/tests/integration/realtime/socket.test.ts` (5 tests); `socket.io-client` server devDependency.

### Changed

- `authenticateUser` delegates to `resolveAuthenticatedUser`; `socketManager` gains `emitToRoom` / `disconnectUser` (no-ops when not initialized).
- `.ai/backend/SOCKET_EVENTS.md` rewritten to the implemented events (removed unbuilt `sighting:*` events).

---

## [3.10.0] - 2026-12-03 (Sprint 3.10 Admin Console & Incident Map)

### Added

- `createdBy` filter on `GET /api/v1/incidents`.
- `users` map on incident detail responses (public `id` / `username` / `role` of every referenced user), used to show names in the history timeline and detail facts.
- Admin console `/admin/users` (admin-only route): role / status filters, per-row role change and activate / deactivate, self-row locked.
- Incident list "Show" scope (Reported by me; Assigned to me for responders) and List / Map toggle with a fitted marker overview (up to 100 incidents).
- Shared `Pagination` component; users feature hooks (`useUsers`, `useUpdateUser`).

### Changed

- Responder "Assigned to me" checkbox replaced by the "Show" scope select (`?scope=`).

---

## [3.9.0] - 2026-12-03 (Sprint 3.9 Incident Experience)

### Added

- Incidents feature module (`client/src/features/incidents/`): types mirroring server enums, report-form Zod schema, API service, TanStack Query hooks (list, detail, create, assign, status, active responders).
- `/incidents` list page: status / category / severity filters and page number kept in the URL, pagination, responder "Assigned to me" toggle.
- `/incidents/new` report page: Leaflet map picker (click to set location) with accessible latitude / longitude inputs and optional address.
- `/incidents/:id` detail page: map, facts, history timeline, and role-aware actions (admin assign / reassign / reopen; admin or assignee start / resolve) driven by `incident.permissions.ts`.
- `listActiveResponders` users service for the assignment picker.
- `Select` and `Textarea` primitives sharing `Input` styling; `formatTimestamp` helper; shared `unwrap` and `Paginated<T>` types.
- Client unit tests (Vitest): lifecycle permission rules and report schema (7 tests); root `npm test` now runs server then client suites; `npm run test:client`.

### Changed

- Incident pages are lazy-loaded routes, so Leaflet (~154 kB) ships in its own chunk.
- Signing in now lands on `/incidents` by default; navbar gains an Incidents link.

### Verified

- End-to-end browser run across citizen, admin and responder (18 scenarios) including the `admin:promote` CLI success path and `PATCH /users/:id` role grant.

---

## [3.8.0] - 2026-12-03 (Sprint 3.8 Frontend Foundation)

### Added

- Auth feature module (`client/src/features/auth/`): API service, Zod form schemas mirroring server rules, `useAuth` / `useLogin` / `useRegister` / `useLogout` hooks.
- `/login`, `/register` (auto sign-in after registration) and protected `/account` pages.
- `RequireAuth` layout guard (optional `roles`, loading / error / access-denied states) and `GuestOnly` guard (safe in-app `from` redirect).
- Access token store (`client/src/services/token.storage.ts`, sessionStorage with change subscription).
- UI primitives: `Input` (label, error, ARIA wiring), `Alert`, `Spinner`; `getApiErrorMessage` helper.

### Changed

- `apiClient` attaches the Bearer token and clears the session on 401 responses to authenticated requests.
- Navbar shows the signed-in user and role with sign-out, or a sign-in link.

### Verified

- End-to-end browser smoke test (headless Chrome via DevTools Protocol, in-memory MongoDB): register → auto sign-in, guest redirect, sign out, client validation, server error display, deep-link return, invalid-token eviction.

---

## [3.7.0] - 2026-12-03 (Sprint 3.7 Admin Bootstrap & User Management)

### Added

- `GET /api/v1/users` (admin-only): paginated user directory with `role` and `isActive` filters.
- `PATCH /api/v1/users/:id` (admin-only): change `role` and/or `isActive`; admins cannot demote or deactivate themselves.
- Admin bootstrap CLI `server/src/scripts/promote-admin.ts` (`npm run admin:promote --workspace=server -- <email>`) backed by `UserService.promoteToAdmin`.
- Shared `buildPaginationMeta` helper (`server/src/shared/utils/pagination.ts`) and `PaginationMetaDto` in `shared/types`.
- Integration suite `server/tests/integration/user/admin-users.test.ts` (14 tests).
- Postman requests for user listing and updates.

### Changed

- `updateUserSchema` now accepts only `role` / `isActive` (strict); `userIdParamSchema` is strict.
- Incident list pagination uses the shared helper; user DTO mapping consolidated in `user.service.ts`.

### Fixed

- `docs/05-api.md` §5.1 no longer documents a `404 USER_NOT_FOUND` the endpoint cannot return.
- README roadmap brought up to date.

---

## [3.6.0] - 2026-12-03 (Sprint 3.6 Incident Assignment & Status Lifecycle)

### Added

- `PATCH /api/v1/incidents/:id/assign` (admin-only): assigns or reassigns an incident to an active responder; rejects non-responder/inactive targets (400) and resolved incidents (409).
- `PATCH /api/v1/incidents/:id/status` (admin or assigned responder): lifecycle `open → in_progress → resolved`, with `resolved → open` reopen restricted to admins; `in_progress` requires an assignee.
- `INCIDENT_STATUS_TRANSITIONS` and `INCIDENT_HISTORY_ACTION` constants.
- Embedded `history` audit trail on incidents (`action`, `actor`, `fromStatus`, `toStatus`, `assignee`, `at`), appended in the same atomic update as the change.
- `assignedTo` filter on `GET /api/v1/incidents`.
- Integration suite `server/tests/integration/incident/lifecycle.test.ts` (20 tests) covering RBAC, transitions, history, validation and concurrent updates.
- Postman requests for assign and status endpoints (`adminAccessToken`, `responderId` collection variables).

### Changed

- `GET /api/v1/incidents/:id` now returns `IncidentDetailResponseDto` (adds `history`); list responses exclude `history`.
- Incident DTO mapping consolidated into a single mapper in `incident.service.ts`.

### Fixed

- `docs/05-api.md` §6.3 error examples now match the real responses (`BAD_REQUEST` with `path`, `NOT_FOUND`).

---

## [3.5.0] - 2026-09-05 (Sprint 3.5 Automated Testing Foundation)

### Added

- Vitest testing framework configured for TypeScript and ESM/NodeNext in the `server` workspace (`server/vitest.config.ts`).
- Supertest integration for testing Express HTTP API contracts without starting HTTP listener ports.
- `mongodb-memory-server` test database lifecycle helper (`server/tests/helpers/db.helper.ts`) providing completely isolated in-memory MongoDB databases with `deleteMany({})` between tests and support for explicit `MONGODB_URI_TEST`.
- Global test environment setup (`server/tests/setup.ts`) enforcing `NODE_ENV=test`, dedicated test JWT secret, port isolation, and `LOG_LEVEL=error`.
- Authentication test helper (`server/tests/helpers/auth.helper.ts`) and dynamic fixtures for users and incidents (`server/tests/fixtures/`).
- Authentication integration test suites (`server/tests/integration/auth/`):
  - User registration: 201 Created, duplicate email 409, duplicate username 409, validation errors 400, passwordHash exclusion.
  - User login: 200 OK with token, wrong password 401, nonexistent email 401, inactive account 401.
  - Authenticated identity probe (`GET /api/v1/auth/me`): 200 OK, token rejection for missing/malformed/inactive user.
- User profile integration test suite (`server/tests/integration/user/profile.test.ts`):
  - Canonical user profile retrieval (`GET /api/v1/users/me`), field sanitization (`passwordHash` and `__v` absent), inactive user token rejection, and verified single-database-query execution.
- Incident integration test suites (`server/tests/integration/incident/`):
  - Incident creation: authenticated citizen 201, backend-managed defaults (`status=open`, `severity=medium`, `assignedTo=null`, `createdBy=req.user.id`), rejection of client-injected server fields, coordinate bounds validation, category validation.
  - Incident listing & queries: default pagination (page 1, limit 20), custom pagination, category/severity/status filters, multi-filter combinations, empty result sets, deterministic newest-first sorting.
  - Incident detail: existing ID 200, non-existent valid ObjectId 404, malformed hex ID 400, unauthenticated 401.
- Security and hardening integration test suite (`server/tests/integration/security/security.test.ts`):
  - Brute-force auth rate limiting returning 429 `TOO_MANY_REQUESTS` with standard envelope.
  - Health endpoint (`/health`) rate limit bypass.
  - 1MB body payload ceiling enforcement returning 413 `PAYLOAD_TOO_LARGE`.
  - Role-based authorization: 401 for unauthenticated vs 403 `FORBIDDEN` for disallowed roles.
- Unit test suites (`server/tests/unit/`):
  - JWT token utility: signing, verification, expiration rejection, tampered signature rejection, malformed token rejection.
  - Zod validation middleware: valid forwarding, `res.locals` typed accessor population, 400 error envelope, strict unknown field rejection.
- Workspace scripts: `npm test`, `npm run test:watch`, and `npm run test:coverage`.

---

## [3.4.0] - 2026-09-05 (Sprint 3.4 Backend Hardening)

### Added

- `express-rate-limit` integration with dedicated limiters for authentication and API routes (`server/src/shared/middleware/rateLimiter.ts`).
- Standardized HTTP 429 (`TOO_MANY_REQUESTS`) error handling envelope.
- Type-safe validation accessors (`getValidatedQuery`, `getValidatedBody`, `getValidatedParams`) in `validate.ts`.

### Changed

- Global request body payload size ceiling tightened from 10MB to 1MB for JSON and URL-encoded parsers.
- `GET /api/v1/users/me` optimized to resolve verified user profile context in a single database round-trip.
- Incident controller query extraction updated to use `getValidatedQuery` without double-casting.

### Security

- Enforced `isActive === true` account status verification across `authenticateUser` middleware and `authService.login`. Inactive or suspended accounts are rejected with HTTP 401 without leaking internal account state.
- Brute-force credential protection on `POST /api/v1/auth/login` and `POST /api/v1/auth/register` (10 requests per 1 minute window).
- API abuse protection on `/api/v1/*` (100 requests per 15 minutes window, bypassing `/health`).
- Memory exhaustion DoS mitigation via strict 1MB body limit.

---

## [3.3.0] - 2026-09-04 (Sprint 3.3 Incident Retrieval & Query APIs)

### Added

- Paginated incident retrieval endpoint (`GET /api/v1/incidents`).
- Incident detail retrieval endpoint (`GET /api/v1/incidents/:id`).
- Incident query schema (`incidentQuerySchema`) with strict parameter validation and type coercion.
- Incident ID parameter schema (`incidentIdParamSchema`) validating 24-character hex ObjectId format.
- Incident pagination metadata DTO (`PaginationMetaDto`) and list response envelope DTO (`PaginatedIncidentsResponseDto`).
- Incident service retrieval operations: `getIncidents` with lean execution and deterministic sorting (`{ createdAt: -1, _id: -1 }`), and `getIncidentById`.
- Concurrent count and data query execution via `Promise.all`.

### Changed

- Incident router (`server/src/modules/incident/incident.route.ts`) now mounts `GET /` and `GET /:id` behind authentication middleware.

### Security

- Full authentication enforcement via `authenticateUser` across all retrieval routes.
- Whitelisted query filter mapping preventing arbitrary MongoDB query injection.
- Unrecognized query parameters rejected through Zod `.strict()`.
- Explicit sanitized DTO serialization preventing leakage of Mongoose internals (`__v`, raw `_id`).
- Safe parameter validation returning standard 400 validation error without leaking database exceptions.

### Verified

- Authentication requirement (401 on unauthenticated access).
- Query filtering by category, severity, status, and logical AND multi-filter combinations.
- Offset pagination math and boundary handling (default page/limit, beyond available data, empty sets).
- Validation rejection of invalid enums, non-numeric or non-positive pages, limits exceeding 100, and unapproved query keys.
- Detail retrieval returns 200 for existing incident, 404 for non-existing ObjectId, and 400 for malformed ObjectId.
- Strict TypeScript compilation (`type-check`), ESLint, Prettier, and production build quality gates passed.

---

## [3.2.0] - 2026-08-08 (Sprint 3.2 Create Incident API)

### Added

- Incident creation endpoint.
- Incident validation using Zod.
- Incident controller.
- Incident service.
- Incident routing.
- Protected incident reporting.
- Incident DTOs.
- Incident request validation.

### Changed

- API routing now includes Incident module.
- Backend automatically assigns:
  - createdBy
  - status
  - severity
  - assignedTo

### Security

- Incident ownership derived from authenticated user.
- Clients cannot submit:
  - status
  - severity
  - createdBy
  - assignedTo
- Unknown request properties rejected through strict validation.

### Verified

- Successful incident creation.
- Authentication enforcement.
- Validation enforcement.
- Backend-managed defaults.
- MongoDB persistence.
- TypeScript.
- ESLint.
- Prettier.
- Production build.
- Postman QA.

---

## [2.5.0] - 2026-08-08 (Sprint 2.5 Role-Based Authorization)

### Added

- Reusable role-based authorization middleware.
- Authorization based on user roles.
- Role-aware authenticated request context.
- Support for protecting routes using authorizeRoles(...allowedRoles).

### Changed

- Authentication middleware now attaches the authenticated user's role to req.user.
- Authorization is separated cleanly from authentication.

### Verified

- Unauthorized requests return 401.
- Authenticated users without required permissions return 403.
- Authorized users access protected resources successfully.
- TypeScript, ESLint, Prettier, build and Postman QA all passed.

---

## [2.4.0] - 2026-08-08 (Sprint 2.4 Current User Profile)

### Added

- Dedicated User module (`server/src/modules/user/`) for user profile operations.
- User service (`user.service.ts`) with `getProfile` method retrieving user profiles by ID via lean MongoDB queries.
- User controller (`user.controller.ts`) with `getCurrentUser` transport handler.
- User router (`user.route.ts`) mounting `GET /me` protected by `authenticateUser` middleware.
- Protected endpoint `GET /api/v1/users/me` returning sanitized user profiles.
- User profile response DTO (`UserResponseDto`) with explicit exclusions for `passwordHash`, `__v`, and raw `_id`.

### Changed

- Mounted `userRouter` under `/users` in the versioned API router (`/api/v1/users`).
- Decoupled user profile management from authentication endpoints.

### Verified

- `GET /api/v1/users/me` without Bearer token correctly returns `401 Unauthorized`.
- `GET /api/v1/users/me` with invalid or expired token correctly returns `401 Unauthorized`.
- `GET /api/v1/users/me` with valid Bearer token returns `200 OK` with sanitized user profile.
- Registration, login, `/auth/me`, and health endpoint regression tests passed.
- Strict TypeScript compilation (`type-check`), ESLint, and Prettier quality gates passed.

---

## [2.3.0] - 2026-08-07 (Sprint 2.3 Authentication Middleware)

### Added

- JWT authentication middleware (`authenticateUser`) for protecting secured API routes.
- Global Express Request type augmentation (`req.user`) using TypeScript declaration merging.
- Protected endpoint `GET /api/v1/auth/me` to return the authenticated user's identity.
- Automatic Bearer token authentication support for all future protected endpoints.
- Postman environment workflow for automatic JWT storage and reuse during API testing.

### Changed

- Centralized authentication logic into reusable middleware.
- Protected routes now rely on middleware instead of performing authentication inside controllers.
- Standardized authentication failures to return consistent `401 Unauthorized` responses without leaking implementation details.

### Verified

- Valid JWT successfully authenticates protected requests.
- Missing, malformed, expired, and invalid JWTs correctly return `401 Unauthorized`.
- Authenticated requests populate `req.user` with the minimal user identity.
- Registration, login, and health endpoint regression tests passed.
- TypeScript, ESLint, and Prettier quality gates passed.

---

## [2.2.0] - 2026-08-06 (Sprint 2.2 User Login & JWT Authentication)

### Added

- User login endpoint (`POST /api/v1/auth/login`) with secure email/password authentication.
- JWT access token generation using `jsonwebtoken` with HS256 signing.
- Shared JWT utility (`jwt.util.ts`) for centralized token generation and verification.
- Login request validation using Zod schemas.
- Environment-based JWT configuration (`JWT_ACCESS_SECRET` and `JWT_ACCESS_EXPIRES_IN`).
- Secure password verification using `bcryptjs.compare()`.

### Changed

- Extended the authentication module to support secure user login.
- Centralized JWT configuration within the shared application configuration.
- Standardized authentication responses using the existing API response envelope.

### Security

- Password hashes remain excluded from all API responses.
- JWT payload limited to minimal identity claims (`sub` and `email`).
- Uniform `401 Unauthorized` responses prevent user enumeration attacks.
- JWT secret and expiration are fully environment-driven.

### Verified

- Successful login with valid credentials.
- Invalid password handling.
- Unknown email handling.
- Login validation for malformed requests.
- JWT payload inspection and verification.
- Registration regression tests passed.
- Health endpoint regression tests passed.
- TypeScript, ESLint, and Prettier quality gates passed.

---

## [2.1.0] - 2026-08-04 (Sprint 2.1 User Registration)

### Added

- Feature-based authentication module (`server/src/modules/auth/`).
- User registration endpoint (`POST /api/v1/auth/register`).
- Registration request validation using Zod schemas.
- Password hashing using `bcryptjs` with 12 salt rounds.
- Duplicate email detection with HTTP `409 Conflict`.
- Duplicate username detection with HTTP `409 Conflict`.
- Structured authentication service, controller, validation, and routing layers.
- Standardized authentication API responses following the project's response envelope.
- Registration integrated into the versioned API router (`/api/v1/auth/register`).

### Changed

- Updated project README to reflect Sprint 2.1 functionality and current API surface.
- Improved backend feature organization following the approved feature-based architecture.
- Removed unnecessary Health module barrel exports in favor of direct module imports.
- Preserved original username casing while continuing to normalize email addresses.
- Refined authentication flow to maintain strict separation between validation, controller, service, and persistence layers.

### Fixed

- Resolved username casing issue during registration.
- Corrected authentication route integration.
- Improved registration validation flow.
- Verified secure password persistence using bcrypt hashing.
- Eliminated architecture inconsistencies discovered during Sprint 2.1 code review.

### Verified

- Successful user registration.
- Duplicate email validation.
- Duplicate username validation.
- Password complexity validation.
- Invalid email validation.
- Required field validation.
- Password hashing verification.
- MongoDB persistence.
- Health endpoints (`GET /health` and `GET /api/v1/health`).
- End-to-end registration workflow validated through Postman.

---

## [1.1.0] - 2026-08-03 (Sprint 1.1 Architectural Refinement & Cleanup)

### Changed

- Documentation restructured into a standardized hierarchy (`01-prd.md`, `02-srs.md`, `03-architecture.md`, `04-database.md`, `05-api.md`, `06-roadmap.md`, `07-testing.md`).
- AI guidance reorganized into domain-specific directories (`frontend/`, `backend/`, `prompts/`, `reviews/`).
- Design directory organized into `wireframes/`, `mockups/`, `logos/`, and `assets/`.
- Added GitHub governance templates including issue templates and pull request template.

### Removed

- Removed out-of-scope future sprint artifacts (`docker-compose.yml`, `docker-compose.dev.yml`, `server/Dockerfile`, `client/Dockerfile`, `.github/workflows/ci.yml`).
- Removed legacy `.eslintrc.cjs` configuration in favor of the root `eslint.config.mjs`.

---

## [1.0.0] - 2026-08-03 (Sprint 1 Foundation)

### Added

- Monorepo initialized using npm workspaces for client and server packages.
- Shared strict TypeScript 5.7 configuration (`tsconfig.base.json`).
- ESLint 9 and Prettier configuration with Husky and lint-staged pre-commit hooks.
- Domain-agnostic Express backend with centralized configuration, structured logging, resilient MongoDB connection manager, and global error handling.
- Operational health endpoints (`GET /health` and `GET /api/v1/health`).
- React 18 + Vite + Tailwind CSS frontend with cyberpunk-inspired dashboard foundation.
- Shared utilities and project-wide coding standards established.
