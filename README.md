# 🕷️ Spidey Tracker

[![License: MIT](https://img.shields.io/badge/License-MIT-red.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20.19%2B%20%7C%2022.x-green.svg)](https://nodejs.org/)

A production-grade, full-stack MERN monorepo sighting and incident tracking platform. While the frontend presents a high-tech Spider-Man visual interface, the backend is built on a strictly generic, domain-agnostic tracking architecture ready to support **SignalScout**, **Disaster Tracker**, **Wildlife Tracker**, **Lost Pet Tracker**, or **Emergency Response Tracker**.

---

# 🏛️ System Architecture

Spidey Tracker is organized as an **npm workspaces monorepo**:

```text
SpideyTracker/
├── .ai/             # AI context, frontend/backend architecture & review standards
├── .github/         # Issue and PR templates
├── client/          # React 18 + Vite + TypeScript + Tailwind CSS frontend
├── design/          # Design system, wireframes, mockups, logos and assets
├── docs/            # PRD, SRS, Architecture, Database, API, Roadmap & Testing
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

# ✨ Current Features

## Backend

### Core Infrastructure

- Express + TypeScript backend
- MongoDB Atlas integration
- Strict TypeScript configuration
- Zod request validation
- Standardized API response envelopes
- Centralized error handling
- Structured logging
- Health monitoring endpoints
- Live system metrics streamed to admins over Socket.IO (database response, memory, event loop, connections, uptime)

### Authentication & Authorization

- User Registration
- User Login
- Password hashing with bcryptjs (12 salt rounds)
- JWT Access Token generation (short-lived, kept in memory by the client)
- Refresh-token sessions: httpOnly, `SameSite=Strict` cookie, rotated on every refresh, reuse detection, revoked on logout and deactivation
- JWT Authentication Middleware (`authenticateUser`)
- Role-Based Authorization Middleware (`authorizeRoles`)
- Role-aware request context (`req.user.role`)
- Bearer Token authentication
- Protected API routes with granular role-based access control
- Authenticated auth probe endpoint (`GET /api/v1/auth/me`)
- Dedicated User Profile module (`GET /api/v1/users/me`)
- Profile editing (`PATCH /api/v1/users/me`): username, email and password, confirmed with the current password; a new password ends every session
- Sanitized user profile DTO (`UserResponseDto`)
- Duplicate username detection
- Duplicate email detection

### Incident Management

- Incident domain module
- Create Incident API (`POST /api/v1/incidents`)
- List Incidents API (`GET /api/v1/incidents`) with offset pagination, filtering, and deterministic ordering
- Incident Detail API (`GET /api/v1/incidents/:id`) with 24-hex ObjectId validation and 404 handling
- Incident Statistics API (`GET /api/v1/incidents/stats`, responder/admin) for the dashboard
- Incident editing (`PATCH /api/v1/incidents/:id`): reporters edit open reports, the assigned responder triages severity and category, admins change anything; every edit is recorded in the history
- Report verification (`PATCH /api/v1/incidents/:id/verification`): responders and admins verify or dismiss a report; a reporter's later edit sends it back for checking
- Admin moderation (`DELETE /api/v1/incidents/:id`)
- Geospatial queries: incidents in a map bounding box (`bbox`) or within a radius of a point (`lat`, `lng`, `radiusKm`) on a `2dsphere` index
- Map clusters (`GET /api/v1/incidents/clusters?zoom=`): groups the incidents in view for any zoom level
- Reporter notifications: `incident:progress` tells reporters live when their incident is assigned, verified, dismissed, started, resolved or reopened
- Photo attachments: up to 5 JPEG / PNG / WebP photos per incident (5MB each), stored on local disk or a Docker volume
- Protected incident reporting for authenticated users
- Strict Zod request validation for incident creation and query parameters
- Secure backend-managed incident defaults (`createdBy`, `status`, `severity`, `assignedTo`)
- Incident persistence with MongoDB and optimized schema indexes

### Security Features

- Password hashes strictly excluded from all API responses and database transforms
- JWT secrets and expiration fully environment-driven
- Real-time role and active account (`isActive`) verification directly sourced from MongoDB during authentication
- Rate-limiting protection via `express-rate-limit` (targeted auth limiter on login/register, general limiter on API routes)
- Request body payload ceiling strictly enforced at 1MB to prevent DoS memory exhaustion (5MB for photo uploads)
- Photo uploads checked by their file bytes rather than the declared type, stored under random names and served only to signed-in users; the web client strips EXIF metadata (such as GPS position) before uploading
- Single database lookup optimization on canonical `/api/v1/users/me` endpoint
- Fail-safe authorization error handling returning standardized `401 Unauthorized`, `403 Forbidden`, and `429 Too Many Requests` envelopes
- Production startup refuses a missing `MONGODB_URI` or a weak / placeholder `JWT_ACCESS_SECRET`; database URIs are never logged
- No token in Web Storage: the access token lives in memory; the refresh token is an httpOnly, `SameSite=Strict` cookie stored server-side only as a SHA-256 hash

### Code Quality

- ESLint
- Prettier
- Husky
- lint-staged
- Strict typing
- Layered architecture (Controller → Service → Model)

---

## Frontend

- React 18 + Vite
- TypeScript
- Tailwind CSS
- Cyberpunk-inspired dashboard
- Health status indicator
- Sign in / registration with client-side validation
- Session-aware navigation and role-protected routes (`/account`)
- Incident reporting with a Leaflet map location picker
- Incident list with URL-synced filters, pagination and an "Assigned to me" view for responders
- Incident detail with map, history timeline, and role-aware actions (assign, start, resolve, reopen)
- Incident map overview and "Reported by me" / "Assigned to me" views
- Admin console for roles and account activation (`/admin/users`)
- Live system readings for admins (`/admin/system`)
- Profile and password editing (`/account`)
- Verify / dismiss actions, verification badge and filter for incidents
- Real-time updates over Socket.IO (live lists and detail pages, assignment notices, progress notices for reporters)
- Live dashboard for responders and admins (`/dashboard`): status counts, reports per day, severity / category breakdowns, responder workload
- Report editing (`/incidents/:id/edit`), severity / category triage and admin delete on the incident page
- Photos on the report form and the incident page
- Map view that clusters the incidents in the visible area as you pan and zoom
- Radar scan on the map ("Scan near me": your location, with a 1, 5 or 25 km radius)
- "Use my location" on the report form

---

# 🚀 Quick Start

## Prerequisites

- Node.js **20.19+** or **22.x**
- npm **10.x** or newer
- MongoDB Atlas (recommended) or local MongoDB

---

## Installation

```bash
git clone https://github.com/Anmol-001/spidey-tracker.git

cd SpideyTracker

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

Registration only creates citizens. Register your account, then promote it from the command line:

```bash
npm run admin:promote --workspace=server -- you@example.com
```

Admins can then grant `responder` / `admin` roles through `PATCH /api/v1/users/:id` (see [docs/05-api.md](docs/05-api.md) §5.2–5.4).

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

Authenticates a user, returns a JWT access token and sets the `spidey_refresh` session cookie (httpOnly).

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
  "title": "Bank robbery in progress",
  "description": "Armed robbery reported at Financial District branch.",
  "category": "crime",
  "latitude": 40.7128,
  "longitude": -74.006,
  "address": "123 Wall St, New York, NY"
}
```

Returns `201 Created`

```json
{
  "success": true,
  "message": "Incident reported successfully",
  "data": {
    "id": "66b1a2c3d4e5f6a7b8c9d0e2",
    "title": "Bank robbery in progress",
    "description": "Armed robbery reported at Financial District branch.",
    "category": "crime",
    "severity": "medium",
    "status": "open",
    "latitude": 40.7128,
    "longitude": -74.006,
    "address": "123 Wall St, New York, NY",
    "createdBy": "66b1a2c3d4e5f6a7b8c9d0e1",
    "assignedTo": null,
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
GET /api/v1/incidents?page=1&limit=20&status=open&severity=medium&category=crime
```

Protected endpoint to retrieve a paginated list of incidents sorted newest-first.

Requires

```text
Authorization: Bearer <access_token>
```

Query Parameters:

- `page`: Page number (integer >= 1, default: `1`)
- `limit`: Items per page (integer 1-100, default: `20`)
- `category`: Optional filter (`crime`, `fire`, `accident`, `medical`, `natural_disaster`, `other`)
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
        "title": "Bank robbery in progress",
        "description": "Armed robbery reported at Financial District branch.",
        "category": "crime",
        "severity": "medium",
        "status": "open",
        "latitude": 40.7128,
        "longitude": -74.006,
        "address": "123 Wall St, New York, NY",
        "createdBy": "66b1a2c3d4e5f6a7b8c9d0e1",
        "assignedTo": null,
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
    "title": "Bank robbery in progress",
    "description": "Armed robbery reported at Financial District branch.",
    "category": "crime",
    "severity": "medium",
    "status": "open",
    "latitude": 40.7128,
    "longitude": -74.006,
    "address": "123 Wall St, New York, NY",
    "createdBy": "66b1a2c3d4e5f6a7b8c9d0e1",
    "assignedTo": null,
    "createdAt": "2026-08-08T15:00:00.000Z",
    "updatedAt": "2026-08-08T15:00:00.000Z"
  }
}
```

---

### More Incident Endpoints

| Method | Path                                              | Who                                                       |
| ------ | ------------------------------------------------- | --------------------------------------------------------- |
| PATCH  | `/api/v1/incidents/:id`                           | Reporter (while open), assigned responder (triage), admin |
| DELETE | `/api/v1/incidents/:id`                           | Admin                                                     |
| PATCH  | `/api/v1/incidents/:id/assign`                    | Admin                                                     |
| PATCH  | `/api/v1/incidents/:id/status`                    | Assigned responder, admin                                 |
| PATCH  | `/api/v1/incidents/:id/verification`              | Responder, admin                                          |
| GET    | `/api/v1/incidents/stats`                         | Responder, admin                                          |
| GET    | `/api/v1/incidents/clusters`                      | Any signed-in user (map clusters for a zoom level)        |
| POST   | `/api/v1/incidents/:id/attachments`               | Reporter, assigned responder, admin (raw image body)      |
| GET    | `/api/v1/incidents/:id/attachments/:attachmentId` | Any signed-in user                                        |
| DELETE | `/api/v1/incidents/:id/attachments/:attachmentId` | Uploader, admin                                           |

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

Sessions: login also sets the httpOnly `spidey_refresh` cookie. When the access token expires (a `401`, or the server closing the socket), the client calls `POST /api/v1/auth/refresh` once, stores the new access token in memory and retries; a reload restores the session the same way. See [docs/05-api.md](docs/05-api.md) §4.4 and §8.5.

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

## 📅 Planned

Nothing scheduled: the v1 scope is complete. Ideas beyond v1 are listed in [docs/06-roadmap.md](docs/06-roadmap.md).

---

# 📄 License

This project is licensed under the MIT License.

See the **LICENSE** file for details.
