# Project Milestone Roadmap

```
Sprint 1: Foundation ──> Sprint 2: Auth ──> Sprint 3: Incidents & UI ──> Sprint 4: Real-time ──> Sprint 5: Production & Sessions ──> Backlog
```

Sprint-by-sprint detail lives in `PROJECT_PROGRESS.md` and `CHANGELOG.md`.

| Sprint              | Milestone                            |     Status      | Key Deliverables                                                                                                                                    |
| :------------------ | :----------------------------------- | :-------------: | :-------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sprint 1 & 1.1**  | **Monorepo Foundation & Review**     | **COMPLETE ✅** | Clean Architecture, npm workspaces, strict TypeScript, ESLint 9, Prettier, Health probes, Cyberpunk UI telemetry card, comprehensive documentation. |
| **Sprint 2.x**      | **Authentication & User Management** | **COMPLETE ✅** | User registration, login, bcrypt hashing, JWT access tokens, auth middleware, user profiles, RBAC.                                                  |
| **Sprint 3.1–3.5**  | **Incident API & Testing**           | **COMPLETE ✅** | Incident create / list / detail, filtering and pagination, rate limiting and payload caps, Vitest + Supertest + in-memory MongoDB suites.           |
| **Sprint 3.6–3.7**  | **Incident Lifecycle & Admin**       | **COMPLETE ✅** | Assignment, status lifecycle, audit history, optimistic concurrency, admin bootstrap CLI, user role / status management.                            |
| **Sprint 3.8–3.10** | **Frontend & Maps**                  | **COMPLETE ✅** | Auth screens, route guards, Leaflet map picker and overview map, incident list / detail with role-aware actions, admin console.                     |
| **Sprint 4.0**      | **Real-Time Updates**                | **COMPLETE ✅** | Authenticated Socket.IO gateway, live incident refresh, assignment notices.                                                                         |
| **Sprint 5.0**      | **Production Readiness**             | **COMPLETE ✅** | Multi-stage Dockerfile, Docker Compose, GitHub Actions CI, config hardening, readiness probe, deployment guide.                                     |
| **Sprint 5.1**      | **Sessions & Zod 4**                 | **COMPLETE ✅** | Refresh-token sessions (httpOnly cookie, rotation, reuse detection, revocation), in-memory access token with silent renewal, Zod 4 upgrade.         |
| **Backlog**         | **Attachments & Analytics**          |  _PLANNED ⏳_   | Incident photo / file attachments, dashboard & analytics, browser E2E suite (Playwright) in CI.                                                     |
