# 📈 Project Progress

## Project Overview

**Project:** CivicPulse (formerly Spidey Tracker)

**Architecture:** Full-Stack MERN Monorepo

**Development Methodology:** Sprint-Based Development

**Current Status:** v1 delivered (Sprints 1–6.4); Sprint 7.0 rebranded it as CivicPulse ✅

---

# Sprint Progress

| Sprint      | Status      | Description                                                                                |
| ----------- | ----------- | ------------------------------------------------------------------------------------------ |
| Sprint 1    | ✅ Complete | Project foundation, monorepo setup, health module, shared architecture                     |
| Sprint 1.1  | ✅ Complete | Architectural refinement, cleanup, documentation improvements                              |
| Sprint 2.1  | ✅ Complete | User registration, authentication module, password hashing, validation                     |
| Sprint 2.2  | ✅ Complete | User login, JWT access token generation, login validation, secure authentication           |
| Sprint 2.3  | ✅ Complete | JWT authentication middleware, protected routes, authenticated user endpoint               |
| Sprint 2.4  | ✅ Complete | User profile module, service, controller, routes, GET /api/v1/users/me, DTO                |
| Sprint 2.5  | ✅ Complete | Role-based authorization middleware (authorizeRoles), role-aware request context           |
| Sprint 3.1  | ✅ Complete | Incident domain constants, types, and Mongoose persistence model                           |
| Sprint 3.2  | ✅ Complete | Create Incident API (POST /api/v1/incidents), Zod validation, backend defaults             |
| Sprint 3.3  | ✅ Complete | Incident Retrieval APIs (GET /api/v1/incidents, GET /api/v1/incidents/:id)                 |
| Sprint 3.4  | ✅ Complete | Backend Hardening (Rate limiting, active account checks, 1MB payload cap, profile opt)     |
| Sprint 3.5  | ✅ Complete | Automated Testing (Vitest, Supertest, MongoMemoryServer, integration & unit suites)        |
| Sprint 3.6  | ✅ Complete | Incident assignment, status lifecycle, audit history, optimistic concurrency               |
| Sprint 3.7  | ✅ Complete | Admin bootstrap CLI, user directory & role/status management APIs                          |
| Sprint 3.8  | ✅ Complete | Frontend foundation: auth flow, authenticated API client, role-protected routes            |
| Sprint 3.9  | ✅ Complete | Incident experience: map-picker reporting, filtered list, detail + lifecycle actions       |
| Sprint 3.10 | ✅ Complete | Admin console, incident map view, "Reported by me", usernames in history                   |
| Sprint 4.0  | ✅ Complete | Real-time updates: authenticated Socket.IO, live refresh, assignment notices               |
| Sprint 5.0  | ✅ Complete | Production readiness: Docker, CI, config hardening, readiness probe, deployment guide      |
| Sprint 5.1  | ✅ Complete | Refresh-token sessions (httpOnly cookie, rotation, reuse detection), Zod 4 upgrade         |
| Sprint 5.2  | ✅ Complete | Dashboard & analytics: `GET /incidents/stats` aggregation, live `/dashboard` page          |
| Sprint 6.0  | ✅ Complete | Incident editing & severity triage, admin delete, bbox / radius geo queries, Mongoose 9    |
| Sprint 6.1  | ✅ Complete | Photo attachments (up to 5, local disk / Docker volume, EXIF stripped in the browser)      |
| Sprint 6.2  | ✅ Complete | Playwright E2E suite in CI, tag-driven release workflow (GHCR image + GitHub release)      |
| Sprint 6.3  | ✅ Complete | Map clustering, radar scan ("Scan near me", "Use my location"), live reporter notices      |
| Sprint 6.4  | ✅ Complete | Report verification, live system metrics for admins, profile and password editing          |
| Sprint 7.0  | ✅ Complete | CivicPulse: civic categories and design, "me too" support, proof photo to resolve, map fit |

---

# Completed Features

## Backend

### Core Infrastructure

- ✅ Express + TypeScript backend
- ✅ MongoDB Atlas integration
- ✅ Health monitoring endpoints
- ✅ Live system metrics for admins (`system:metrics` over Socket.IO)
- ✅ Structured logging
- ✅ Centralized error handling
- ✅ Standardized API response envelopes
- ✅ Zod request validation
- ✅ Feature-based architecture

### Authentication & Authorization

- ✅ User registration
- ✅ User login
- ✅ Password hashing using bcryptjs
- ✅ Duplicate email detection
- ✅ Duplicate username detection
- ✅ JWT access token generation
- ✅ JWT verification
- ✅ JWT authentication middleware (`authenticateUser`)
- ✅ Bearer token authentication
- ✅ Protected API routes
- ✅ Authenticated user identity probe (`GET /api/v1/auth/me`)
- ✅ Express Request type augmentation (`req.user` with `id`, `username`, `email`, `role`)
- ✅ Role-based authorization middleware (`authorizeRoles`)
- ✅ Granular role access control (`citizen`, `responder`, `admin`)
- ✅ Standardized `401 Unauthorized` and `403 Forbidden` error handling
- ✅ Refresh-token sessions (`POST /auth/refresh`, `POST /auth/logout`): httpOnly `SameSite=Strict` cookie, hashed storage with TTL, rotation with 30 s concurrency grace, reuse detection, revocation on logout and deactivation

### User Profile Module

- ✅ Dedicated User profile module (`server/src/modules/user/`)
- ✅ User profile endpoint (`GET /api/v1/users/me`)
- ✅ Sanitized user profile DTO (`UserResponseDto`)
- ✅ Lean MongoDB profile retrieval excluding sensitive fields
- ✅ Profile editing (`PATCH /api/v1/users/me`): username, email, password; needs the current password, a new password ends every session
- ✅ Admin user directory (`GET /api/v1/users`) with `role` / `isActive` filters and pagination
- ✅ Admin role & status management (`PATCH /api/v1/users/:id`) with self-lockout protection
- ✅ Admin bootstrap CLI (`npm run admin:promote --workspace=server -- <email>`), no HTTP role elevation

### Incident Management Module

- ✅ Dedicated Incident module (`server/src/modules/incident/`)
- ✅ Incident creation endpoint (`POST /api/v1/incidents`)
- ✅ Protected incident reporting with JWT authentication
- ✅ Strict Zod payload validation (`createIncidentSchema`)
- ✅ Backend-managed default values (`status = OPEN`, `severity = MEDIUM`, `assignedTo = null`, `createdBy = req.user.id`)
- ✅ Incident response DTO (`IncidentResponseDto`)
- ✅ Incident Mongoose schema and model with optimized indexing
- ✅ Incident list retrieval endpoint (`GET /api/v1/incidents`) with offset pagination and query filtering
- ✅ Deterministic newest-first incident ordering (`{ createdAt: -1, _id: -1 }`)
- ✅ Incident detail endpoint (`GET /api/v1/incidents/:id`) with strict 24-hex ObjectId validation and 404 handling
- ✅ Sanitized incident pagination DTOs and query validation schemas
- ✅ Incident assignment endpoint (`PATCH /api/v1/incidents/:id/assign`, admin-only, active responders only)
- ✅ Status lifecycle endpoint (`PATCH /api/v1/incidents/:id/status`): `open → in_progress → resolved`, admin-only reopen
- ✅ Embedded `history` audit trail written atomically with each change (exposed on detail endpoint)
- ✅ Optimistic concurrency via conditional `findOneAndUpdate` (409 on concurrent modification)
- ✅ `assignedTo` filter on `GET /api/v1/incidents` for responder workloads
- ✅ Dashboard statistics endpoint (`GET /api/v1/incidents/stats`, responder/admin): status / severity / category counts, unassigned count, 14-day reports per day in the caller's time zone, responder workload
- ✅ Incident editing (`PATCH /api/v1/incidents/:id`): reporter edits while open, assigned responder triages severity / category, admin any field; changed fields recorded in history
- ✅ Report verification (`PATCH /api/v1/incidents/:id/verification`): `unverified` / `verified` / `dismissed`, filter on list and map, reset when the reporter edits
- ✅ Admin moderation: `DELETE /api/v1/incidents/:id` (photos deleted too, `incident:deleted` broadcast)
- ✅ Geospatial queries: `bbox` and `lat` / `lng` / `radiusKm` filters, GeoJSON `location` with `2dsphere` index, startup backfill
- ✅ Map clusters (`GET /api/v1/incidents/clusters?zoom=`): one `$group` per Web Mercator grid cell, same filters as the list, capped at 500 clusters
- ✅ Reporter notifications: `incident:progress` to the reporter's room when someone else assigns their incident or changes its status
- ✅ Photo attachments: up to 5 JPEG / PNG / WebP per incident (5 MB each), type read from file bytes, stored under `UPLOADS_DIR`, served to signed-in users only

### Quality Assurance

- ✅ TypeScript strict compilation
- ✅ ESLint validation
- ✅ Prettier formatting
- ✅ Postman API testing
- ✅ Authentication regression testing
- ✅ Role-based authorization testing
- ✅ Incident creation functional and security testing
- ✅ Incident retrieval, pagination, filtering, and detail verification
- ✅ Comprehensive automated testing foundation (Vitest, Supertest, MongoMemoryServer)
- ✅ Authentication integration test suite (registration, duplicate checks, login, inactive accounts)
- ✅ Security & hardening test suite (auth rate limit, 413 payload cap, health bypass, RBAC 401/403)
- ✅ User profile integration test suite (sanitization, no password leak, single-query optimization)
- ✅ Incident creation, listing, filtering, pagination, and detail integration test suites
- ✅ Incident statistics integration test suite (RBAC, zero-fill, counts, workload, time-zone day buckets)
- ✅ Incident edit / delete, geospatial filter and photo attachment integration suites
- ✅ Map cluster suite and `incident:progress` socket tests
- ✅ Report verification suite, profile update and `system:metrics` tests
- ✅ Playwright end-to-end suite (7 browser scenarios) in CI
- ✅ Unit tests for JWT utility and Zod validation middleware

---

## Frontend

- ✅ React + Vite foundation
- ✅ TypeScript setup
- ✅ Tailwind CSS integration
- ✅ Cyberpunk-inspired UI foundation
- ✅ Backend connectivity
- ✅ Health status indicator
- ✅ Login & registration screens (react-hook-form + Zod, server errors surfaced)
- ✅ Session handling: `useAuth` (token store + `/users/me` query), auto sign-in after registration, sign out
- ✅ Authenticated API client (Bearer interceptor; 401 clears the session)
- ✅ Route guards: `RequireAuth` (optional `roles`) and `GuestOnly`; protected `/account` page
- ✅ Shared UI primitives: `Input`, `Alert`, `Spinner`, `Select`, `Textarea`
- ✅ Report-incident page with Leaflet location picker and coordinate inputs (`/incidents/new`)
- ✅ Incident list with URL-synced status / category / severity filters, pagination, responder "Assigned to me" (`/incidents`)
- ✅ Incident detail with map, history timeline and role-aware actions: admin assign/reassign/reopen, assignee start/resolve (`/incidents/:id`)
- ✅ Incident pages code-split (Leaflet in its own chunk); client unit tests with Vitest
- ✅ Admin console (`/admin/users`): role and activation management
- ✅ System page (`/admin/system`), profile form on `/account`, verify / dismiss actions with badge and filter
- ✅ Incident map overview, "Reported by me" scope, usernames in history
- ✅ Real-time incident refresh and assignment notices over Socket.IO, plus progress notices for reporters (assigned, started, resolved, reopened)
- ✅ Sessions survive reloads and token expiry: in-memory access token, one shared refresh on `401` or socket cut-off, request replay; no token in Web Storage
- ✅ Login and register pages code-split (form libraries out of the main bundle: 434 kB)
- ✅ Live dashboard (`/dashboard`, responder/admin): stat tiles, reports-per-day chart with table view, severity / category bars, responder workload
- ✅ Edit report page (`/incidents/:id/edit`), severity / category triage and admin delete on the incident page
- ✅ Photos: picker on the report form, gallery with add / remove on the incident page, browser-side re-encoding strips EXIF
- ✅ Map view clusters the incidents inside the visible area (numbered bubbles that zoom in)
- ✅ Radar scan on the map ("Scan near me", 1 / 5 / 25 km around the browser's location) and "Use my location" on the report form

---

## Deployment

- ✅ Production server serves the built client (single origin) with immutable asset caching
- ✅ Startup validation: required `MONGODB_URI`, strong `JWT_ACCESS_SECRET`; `TRUST_PROXY` setting
- ✅ Readiness probe `/health/ready` (database state); database connection retries
- ✅ Multi-stage Dockerfile (non-root) + docker-compose (app + MongoDB)
- ✅ GitHub Actions CI running every quality gate and the image build
- ✅ Deployment & operations guide (`docs/08-deployment.md`)
- ✅ Persistent `uploads` volume for photos (Dockerfile + Compose)
- ✅ CI `e2e` job (Playwright, Chromium)
- ✅ Release workflow: `v*` tag → image on GitHub Container Registry + GitHub release

---

# Next Milestone

None scheduled: the PRD's v1 scope is complete, including the verification status, system health metrics / telemetry streaming and profile management that a check against the PRD found missing (Sprint 6.4). Candidates beyond v1: horizontal scaling (Socket.IO Redis adapter), object storage for photos, notifications outside the app.

---

# Overall Progress

| Module              |                  Progress |
| ------------------- | ------------------------: |
| Foundation          | ████████████████████ 100% |
| Authentication      | ████████████████████ 100% |
| Authorization       | ████████████████████ 100% |
| Incident Management | ████████████████████ 100% |
| Automated Testing   | ████████████████████ 100% |
| Maps & Geolocation  | ████████████████████ 100% |
| Real-Time Features  | ████████████████████ 100% |
| Frontend            | ████████████████████ 100% |
| Deployment          | ████████████████████ 100% |
| Dashboard           | ████████████████████ 100% |
| Attachments         | ████████████████████ 100% |
| E2E & Release       | ████████████████████ 100% |
| CivicPulse rebrand  | ████████████████████ 100% |

---

**Last Updated:** 2026-12-14
