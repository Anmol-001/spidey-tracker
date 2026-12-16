# CivicPulse

[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20.19%2B%20%7C%2022.x-green.svg)](https://nodejs.org/)

**Report civic issues in your city and follow them until they are fixed.**

CivicPulse is a full-stack MERN app for the everyday problems a municipal ward is responsible for: potholes, garbage that was not collected, broken streetlights, water supply, blocked drains, stray animals and fallen trees. Residents report an issue with a photo and a pin on the map. Ward staff verify it, set its priority and assign a field officer. The resident is told live at every step, and an issue can only be closed with a photo of the finished work.

The backend stays domain-agnostic (generic incidents, locations, attachments and supporters), so the same core can be white-labelled for other reporting use cases; only the category list and the frontend are civic.

---

# 🏛️ System Architecture

CivicPulse is organized as an **npm workspaces monorepo**:

```text
civicpulse/
├── .ai/             # AI context, frontend/backend architecture & review standards
├── .github/         # CI workflows, issue and PR templates
├── client/          # React 18 + Vite + TypeScript + Tailwind CSS frontend
├── design/          # Design system, wireframes, mockups, logos and assets
├── docs/            # PRD, SRS, Architecture, Database, API, Roadmap & Testing
├── e2e/             # Playwright browser tests
├── server/          # Node.js + Express + TypeScript + MongoDB backend
├── package.json     # Monorepo workspace orchestrator
└── tsconfig.base.json
```

---

# 📚 Documentation

Detailed project documentation is available inside the **docs/** directory.

- Product Requirements Document (PRD)
- Software Requirements Specification (SRS)
- Clean Architecture
- Database Design
- API Specification
- Project Roadmap
- Testing Strategy

---

# ✨ What it does

## For residents

- Report an issue in under a minute: title, description, category, a pin on the map ("Use my location" works), and up to 5 photos
- **"Me too"**: back an existing report instead of filing a duplicate. The count is public and the list can be sorted by most supported, so widely felt problems rise to the top
- Live notices when your report is verified, assigned, started or resolved
- Browse issues as a list or a clustered map, filter by status, category and severity, or show the issues near you (1, 5 or 25 km)
- Before-and-after photos on every resolved issue

## For field officers

- An "Assigned to me" view, live notice of new assignments
- Verify or dismiss reports, set severity and category
- Start work, then upload photos of the finished work. **Resolving requires at least one "after" photo**, and those photos stay as evidence while the issue is resolved

## For ward admins

- Verify reports and assign field officers
- A live dashboard: totals, reports per day, severity and category breakdowns, field officer workload
- User management: make residents field officers or admins, deactivate accounts
- Live server readings (database response, memory, event loop, connections, uptime)

## Issue categories

Roads & potholes · Garbage & waste · Streetlights · Water supply · Drainage & sewage · Stray animals · Trees · Other

---

# 🧱 Engineering

## Backend

- Express + TypeScript (strict), layered Route → Controller → Service → Model
- MongoDB with Mongoose; `2dsphere` index for radius search, bounding-box queries and server-side map clustering (each cluster carries its bounds so the map can fit them)
- Zod validation on every request; standardized response envelopes; centralized error handling
- JWT access tokens kept in memory by the client, plus refresh-token sessions in an httpOnly, `SameSite=Strict` cookie: rotated on every refresh, reuse detection, revoked on logout and deactivation
- Role-based access control (resident, field officer, admin, stored as `citizen`, `responder`, `admin`)
- Socket.IO for live updates: list and detail refreshes, assignment notices, reporter progress notices, admin system metrics. Broadcasts never include per-viewer fields
- Atomic, race-safe updates: conditional `findOneAndUpdate` for status transitions, supporter counts and per-kind photo limits
- Photo uploads checked by their file bytes, stored under random names, served only to signed-in users; the client strips EXIF (GPS) data first
- Rate limiting, 1 MB body limit (5 MB for photos), Helmet CSP, production config checks
- Structured logging with `LOG_LEVEL`; server faults log their stack, rejected requests log at `info`

## Frontend

- React 18 + Vite + TypeScript + Tailwind CSS, TanStack Query, React Hook Form + Zod
- Leaflet maps: location picker, clustered overview, "Issues near me"
- Modern, minimal design set in Anek (Indian signage-style type); accessible and works on phones

## Quality

- 170+ backend integration and unit tests against a real MongoDB (mongodb-memory-server)
- Client unit tests (Vitest) and Playwright end-to-end tests for every main flow
- ESLint, Prettier, Husky + lint-staged, GitHub Actions CI (quality gates, e2e, Docker build)

---

# 🚀 Quick Start

## Prerequisites

- Node.js **20.19+** or **22.x**
- npm **10.x** or newer
- MongoDB Atlas (recommended) or local MongoDB

---

## Installation

```bash
git clone https://github.com/Anmol-001/spidey-tracker.git civicpulse

cd civicpulse

npm install
```

---

## Environment Setup

```bash
cp server/.env.example server/.env

cp client/.env.example client/.env
```

Configure the server environment variables:

```env
PORT=5000

MONGODB_URI=your_mongodb_connection_string

JWT_ACCESS_SECRET=your_secure_secret

JWT_ACCESS_EXPIRES_IN=15m

LOG_LEVEL=info
```

---

## Running the Project

```bash
npm run dev
```

or individually

```bash
npm run dev:server

npm run dev:client
```

### Create the first admin

Registration only creates residents. Register your account, then promote it from the command line:

```bash
npm run admin:promote --workspace=server -- you@example.com
```

Admins can then make other users field officers or admins on the Users page, or through `PATCH /api/v1/users/:id` (see [docs/05-api.md](docs/05-api.md) §5.2–5.4).

### Upgrading a database from Spidey Tracker

The default database name is now `civicpulse`. To keep using data stored by an earlier version, point `MONGODB_URI` at the old database (for example `.../spidey_tracker`) and run the migration once. It moves retired categories to `other`, adds support fields and tags existing photos as report photos; running it again changes nothing.

```bash
npm run db:migrate --workspace=server
```

The session cookie was renamed too, so everyone signs in again once after the upgrade.

---

# 🛠️ Available Scripts

| Command                                                   | Description                                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| npm run dev                                               | Start client and server                                                                      |
| npm run dev:server                                        | Start backend only                                                                           |
| npm run dev:client                                        | Start frontend only                                                                          |
| npm run build                                             | Build all workspaces                                                                         |
| npm run type-check                                        | TypeScript validation                                                                        |
| npm run lint                                              | ESLint                                                                                       |
| npm run lint:fix                                          | Fix ESLint issues                                                                            |
| npm run format                                            | Format using Prettier                                                                        |
| npm run format:check                                      | Verify formatting                                                                            |
| npm test                                                  | Run backend and client test suites                                                           |
| npm run test:e2e                                          | Build, then run the Playwright browser suite (first time: `npx playwright install chromium`) |
| npm run admin:promote --workspace=server -- &lt;email&gt; | Promote a registered account to admin                                                        |
| npm run db:migrate --workspace=server                     | Bring a database from an earlier version up to date (safe to repeat)                         |

---

# 📡 API Endpoints

## Health

| Method | Endpoint         |                                                        |
| ------ | ---------------- | ------------------------------------------------------ |
| GET    | `/health`        | Liveness                                               |
| GET    | `/api/v1/health` | Liveness (versioned)                                   |
| GET    | `/health/ready`  | Readiness: `200` when MongoDB is connected, else `503` |

Returns

```json
{
  "success": true,
  "message": "Server is healthy",
  "data": {
    "status": "ok"
  }
}
```

---

## Authentication

### Register

```http
POST /api/v1/auth/register
```

Registers a new user.

---

### Login

```http
POST /api/v1/auth/login
```

Authenticates a user, returns a JWT access token and sets the `refresh_token` session cookie (httpOnly).

---

### Refresh Session

```http
POST /api/v1/auth/refresh
```

Exchanges the session cookie for a new access token and rotates the cookie. Sessions end after 7 idle days.

---

### Logout

```http
POST /api/v1/auth/logout
```

Revokes the session and clears the cookie (`204 No Content`).

---

### Authenticated Identity Probe

```http
GET /api/v1/auth/me
```

Protected test endpoint verifying token authentication.

Requires

```text
Authorization: Bearer <access_token>
```

---

## User Profile

### Get Current User Profile

```http
GET /api/v1/users/me
```

Protected endpoint returning the full, sanitized user profile from the database.

Requires

```text
Authorization: Bearer <access_token>
```

Returns

```json
{
  "success": true,
  "message": "User profile retrieved successfully",
  "data": {
    "id": "66b1a2c3d4e5f6a7b8c9d0e1",
    "username": "peterparker",
    "email": "peter.parker@dailybugle.com",
    "role": "citizen",
    "isActive": true,
    "createdAt": "2026-08-08T02:00:00.000Z",
    "updatedAt": "2026-08-08T02:00:00.000Z"
  }
}
```

## Incident Management

### Report Incident

```http
POST /api/v1/incidents
```

Protected endpoint to report a new incident.

Requires

```text
Authorization: Bearer <access_token>
```

Request Body

```json
{
  "title": "Deep pothole outside the bus depot",
  "description": "Wide pothole in the left lane outside Kothrud depot; two-wheelers swerve around it.",
  "category": "roads",
  "latitude": 18.5074,
  "longitude": 73.8077,
  "address": "Kothrud Depot, Paud Road, Pune"
}
```

Returns `201 Created`

```json
{
  "success": true,
  "message": "Incident reported successfully",
  "data": {
    "id": "66b1a2c3d4e5f6a7b8c9d0e2",
    "title": "Deep pothole outside the bus depot",
    "description": "Wide pothole in the left lane outside Kothrud depot; two-wheelers swerve around it.",
    "category": "roads",
    "severity": "medium",
    "status": "open",
    "latitude": 18.5074,
    "longitude": 73.8077,
    "address": "Kothrud Depot, Paud Road, Pune",
    "createdBy": "66b1a2c3d4e5f6a7b8c9d0e1",
    "assignedTo": null,
    "supportCount": 0,
    "supportedByMe": false,
    "createdAt": "2026-08-08T15:00:00.000Z",
    "updatedAt": "2026-08-08T15:00:00.000Z"
  }
}
```

- **Authentication Requirement**: Valid Bearer token required for all roles (`citizen`, `responder`, `admin`).
- **Validation Behavior**: Strict schema validation ensures coordinate bounds, required string lengths, valid categories, and rejects unauthorized properties (`status`, `severity`, `createdBy`, `assignedTo`).
- **Default Backend Fields**: Automatically assigns `status = open`, `severity = medium`, `assignedTo = null`, and associates `createdBy` with the authenticated user ID.

---

### List Incidents

```http
GET /api/v1/incidents?page=1&limit=20&status=open&severity=medium&category=roads&sort=most_supported
```

Protected endpoint to retrieve a paginated list of incidents, newest first or most supported first.

Requires

```text
Authorization: Bearer <access_token>
```

Query Parameters:

- `page`: Page number (integer >= 1, default: `1`)
- `limit`: Items per page (integer 1-100, default: `20`)
- `sort`: `newest` (default) or `most_supported` (ties newest first)
- `category`: Optional filter (`roads`, `garbage`, `streetlights`, `water_supply`, `drainage`, `stray_animals`, `trees`, `other`)
- `severity`: Optional filter (`low`, `medium`, `high`, `critical`)
- `status`: Optional filter (`open`, `in_progress`, `resolved`)
- `bbox`: Optional map area `minLng,minLat,maxLng,maxLat` (may cross the antimeridian)
- `lat`, `lng`, `radiusKm`: Optional radius search; give all three together

Returns `200 OK`

```json
{
  "success": true,
  "message": "Incidents retrieved successfully",
  "data": {
    "items": [
      {
        "id": "66b1a2c3d4e5f6a7b8c9d0e2",
        "title": "Deep pothole outside the bus depot",
        "description": "Wide pothole in the left lane outside Kothrud depot; two-wheelers swerve around it.",
        "category": "roads",
        "severity": "medium",
        "status": "open",
        "latitude": 18.5074,
        "longitude": 73.8077,
        "address": "Kothrud Depot, Paud Road, Pune",
        "createdBy": "66b1a2c3d4e5f6a7b8c9d0e1",
        "assignedTo": null,
        "supportCount": 4,
        "supportedByMe": true,
        "createdAt": "2026-08-08T15:00:00.000Z",
        "updatedAt": "2026-08-08T15:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

---

### Get Incident by ID

```http
GET /api/v1/incidents/:id
```

Protected endpoint to retrieve a specific incident by its 24-character hex ObjectId.

Requires

```text
Authorization: Bearer <access_token>
```

Returns `200 OK`

```json
{
  "success": true,
  "message": "Incident retrieved successfully",
  "data": {
    "id": "66b1a2c3d4e5f6a7b8c9d0e2",
    "title": "Deep pothole outside the bus depot",
    "description": "Wide pothole in the left lane outside Kothrud depot; two-wheelers swerve around it.",
    "category": "roads",
    "severity": "medium",
    "status": "open",
    "latitude": 18.5074,
    "longitude": 73.8077,
    "address": "Kothrud Depot, Paud Road, Pune",
    "createdBy": "66b1a2c3d4e5f6a7b8c9d0e1",
    "assignedTo": null,
    "supportCount": 0,
    "supportedByMe": false,
    "createdAt": "2026-08-08T15:00:00.000Z",
    "updatedAt": "2026-08-08T15:00:00.000Z"
  }
}
```

---

### More Incident Endpoints

| Method | Path                                                | Who                                                       |
| ------ | --------------------------------------------------- | --------------------------------------------------------- |
| PATCH  | `/api/v1/incidents/:id`                             | Reporter (while open), assigned responder (triage), admin |
| DELETE | `/api/v1/incidents/:id`                             | Admin                                                     |
| PATCH  | `/api/v1/incidents/:id/assign`                      | Admin                                                     |
| PATCH  | `/api/v1/incidents/:id/status`                      | Assigned responder, admin                                 |
| PATCH  | `/api/v1/incidents/:id/verification`                | Responder, admin                                          |
| GET    | `/api/v1/incidents/stats`                           | Responder, admin                                          |
| GET    | `/api/v1/incidents/clusters`                        | Any signed-in user (map clusters for a zoom level)        |
| POST   | `/api/v1/incidents/:id/support`                     | Any signed-in user except the reporter ("me too")         |
| DELETE | `/api/v1/incidents/:id/support`                     | Any signed-in user (withdraw support)                     |
| POST   | `/api/v1/incidents/:id/attachments?kind=report`     | Reporter, assigned responder, admin (raw image body)      |
| POST   | `/api/v1/incidents/:id/attachments?kind=resolution` | Assigned responder, admin; required before resolving      |
| GET    | `/api/v1/incidents/:id/attachments/:attachmentId`   | Any signed-in user                                        |
| DELETE | `/api/v1/incidents/:id/attachments/:attachmentId`   | Uploader, admin (resolution photos stay while resolved)   |

Request and response details: [docs/05-api.md](docs/05-api.md) §6.

---

# 🔒 Authentication & Authorization Flow

```text
Register
      │
      ▼
Login
      │
      ▼
JWT Access Token
      │
      ▼
Authorization: Bearer <token>
      │
      ▼
authenticateUser Middleware (verifies token, loads role from DB, populates req.user)
      │
      ▼
authorizeRoles(...allowedRoles) Middleware (validates req.user.role)
      │
      ▼
Protected Controllers (e.g. UserController, IncidentController)
      │
      ▼
Domain Services (e.g. userService, incidentService)
      │
      ▼
Sanitized DTO Response
```

Sessions: login also sets the httpOnly `refresh_token` cookie. When the access token expires (a `401`, or the server closing the socket), the client calls `POST /api/v1/auth/refresh` once, stores the new access token in memory and retries; a reload restores the session the same way. See [docs/05-api.md](docs/05-api.md) §4.4 and §8.5.

---

# 🛡️ Coding Standards

- Strict TypeScript (`noImplicitAny`)
- Layered Architecture (Controller → Service → Model)
- Domain-agnostic backend
- Standardized API response envelopes
- Reusable middleware
- Centralized error handling
- JWT-based authentication
- Role-based authorization

---

# 🧪 Quality Assurance

Every sprint undergoes:

- Functional testing
- Regression testing
- API testing using Postman
- JWT validation
- Role-based authorization verification
- TypeScript compilation
- ESLint verification
- Prettier verification
- Automated suites: Vitest + Supertest on an in-memory MongoDB (server), Vitest (client), Playwright in Chromium (end to end), all run in CI

---

# 🗺️ Project Roadmap

## ✅ Completed

- Sprint 1 – Project Foundation
- Sprint 1.1 – Architecture Cleanup
- Sprint 2.1 – User Registration
- Sprint 2.2 – User Login & JWT Authentication
- Sprint 2.3 – JWT Authentication Middleware
- Sprint 2.4 – Current User Profile Module
- Sprint 2.5 – Role-Based Authorization
- Sprint 3.1 – Incident Domain & Persistence Layer
- Sprint 3.2 – Create Incident API
- Sprint 3.3 – Incident Retrieval APIs
- Sprint 3.4 – Backend Hardening
- Sprint 3.5 – Automated Backend Testing
- Sprint 3.6 – Incident Assignment & Status Lifecycle
- Sprint 3.7 – Admin Bootstrap & User Management
- Sprint 3.8 – Frontend Foundation (auth flow, protected routes)
- Sprint 3.9 – Incident Experience (report, list, detail, lifecycle actions)
- Sprint 3.10 – Admin Console & Incident Map
- Sprint 4.0 – Real-Time Updates (Socket.IO)

- Sprint 5.0 – Production Readiness (Docker, CI, config hardening, deployment guide)
- Sprint 5.1 – Refresh-Token Sessions & Zod 4 Upgrade
- Sprint 5.2 – Dashboard & Analytics
- Sprint 6.0 – Incident Editing, Moderation & Geospatial Queries
- Sprint 6.1 – Photo Attachments
- Sprint 6.2 – E2E Tests & Release Packaging
- Sprint 6.3 – Map Clustering, Radar Scan & Reporter Notifications
- Sprint 6.4 – Report Verification, System Metrics & Profile Editing
- Sprint 7.0 – CivicPulse: civic categories and light design, "me too" support, proof photo to resolve, map fit to cluster bounds

## 📅 Planned

Ideas beyond v1 are listed in [docs/06-roadmap.md](docs/06-roadmap.md).

---

# 📄 License

This project is licensed under the MIT License.

See the **LICENSE** file for details.
