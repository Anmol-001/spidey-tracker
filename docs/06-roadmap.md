# Project Milestone Roadmap

```
Sprint 1: Foundation ──> Sprint 2: Auth ──> Sprint 3: Incidents & UI ──> Sprint 4: Real-time ──> Sprint 5: Production, Sessions & Dashboard ──> Sprint 6: Editing, Geo, Photos, E2E & Map Clustering
```

Sprint-by-sprint detail lives in `PROJECT_PROGRESS.md` and `CHANGELOG.md`.

| Sprint              | Milestone                             |     Status      | Key Deliverables                                                                                                                                                                                         |
| :------------------ | :------------------------------------ | :-------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sprint 1 & 1.1**  | **Monorepo Foundation & Review**      | **COMPLETE ✅** | Clean Architecture, npm workspaces, strict TypeScript, ESLint 9, Prettier, Health probes, Cyberpunk UI telemetry card, comprehensive documentation.                                                      |
| **Sprint 2.x**      | **Authentication & User Management**  | **COMPLETE ✅** | User registration, login, bcrypt hashing, JWT access tokens, auth middleware, user profiles, RBAC.                                                                                                       |
| **Sprint 3.1–3.5**  | **Incident API & Testing**            | **COMPLETE ✅** | Incident create / list / detail, filtering and pagination, rate limiting and payload caps, Vitest + Supertest + in-memory MongoDB suites.                                                                |
| **Sprint 3.6–3.7**  | **Incident Lifecycle & Admin**        | **COMPLETE ✅** | Assignment, status lifecycle, audit history, optimistic concurrency, admin bootstrap CLI, user role / status management.                                                                                 |
| **Sprint 3.8–3.10** | **Frontend & Maps**                   | **COMPLETE ✅** | Auth screens, route guards, Leaflet map picker and overview map, incident list / detail with role-aware actions, admin console.                                                                          |
| **Sprint 4.0**      | **Real-Time Updates**                 | **COMPLETE ✅** | Authenticated Socket.IO gateway, live incident refresh, assignment notices.                                                                                                                              |
| **Sprint 5.0**      | **Production Readiness**              | **COMPLETE ✅** | Multi-stage Dockerfile, Docker Compose, GitHub Actions CI, config hardening, readiness probe, deployment guide.                                                                                          |
| **Sprint 5.1**      | **Sessions & Zod 4**                  | **COMPLETE ✅** | Refresh-token sessions (httpOnly cookie, rotation, reuse detection, revocation), in-memory access token with silent renewal, Zod 4 upgrade.                                                              |
| **Sprint 5.2**      | **Dashboard & Analytics**             | **COMPLETE ✅** | `GET /incidents/stats` aggregation (counts, 14-day reports in the caller's time zone, responder workload), live `/dashboard` page.                                                                       |
| **Sprint 6.0**      | **Editing, Moderation & Geospatial**  | **COMPLETE ✅** | `PATCH /incidents/:id` (reporter edits, responder severity triage, admin), admin delete, bounding-box and radius queries on a `2dsphere` index, map loads its visible area, Mongoose 9 security upgrade. |
| **Sprint 6.1**      | **Photo Attachments**                 | **COMPLETE ✅** | Up to 5 photos per incident on local disk / Docker volume, content checked from the file bytes, served to signed-in users only, EXIF stripped in the browser.                                            |
| **Sprint 6.2**      | **E2E & Release Packaging**           | **COMPLETE ✅** | Playwright suite in CI, tag-driven release workflow (GHCR image + GitHub release).                                                                                                                       |
| **Sprint 6.3**      | **Clustering, Radar & Notifications** | **COMPLETE ✅** | `GET /incidents/clusters` and a clustered map, radar scan ("Scan near me" with a 1 / 5 / 25 km radius), "Use my location" on the report form, live `incident:progress` notices for reporters.            |

**Status:** the PRD's v1 scope is complete, including the map clustering, radar scanning and instant notifications from its roadmap (Sprint 6.3). Not built: "telemetry streaming", which the PRD names but does not define. Not scheduled: running more than one app instance (needs the Socket.IO Redis adapter), object storage for photos, notifications outside the app.
