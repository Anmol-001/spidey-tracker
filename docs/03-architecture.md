# Clean Architecture & System Design

## 1. Monorepo Organization

```
civicpulse/
├── package.json              # Monorepo workspace configuration
├── tsconfig.base.json        # Shared base TypeScript options
├── eslint.config.mjs         # Monorepo ESLint 9 configuration
├── .prettierrc               # Shared code formatter configuration
├── .ai/                      # AI assistant context and rules
├── docs/                     # Comprehensive technical documentation
├── design/                   # UI mockups, assets, and design system
├── e2e/                      # Playwright end-to-end suite (start-server.mjs seeds an in-memory MongoDB)
├── playwright.config.ts      # Playwright configuration (npm run test:e2e)
├── server/                   # Domain-agnostic Express backend
│   ├── src/
│   │   ├── modules/          # Feature-based domain modules
│   │   │   ├── auth/         # Authentication module (controller, service, routes, validation, types)
│   │   │   ├── health/       # Health telemetry module (controller, service, routes, types)
│   │   │   ├── incident/     # Incident module (constants, types, model, dto, validation, service, controller, route)
│   │   │   └── user/         # User profile module (controller, service, routes, model, types, validation)
│   │   ├── shared/           # Cross-cutting infrastructure & utilities
│   │   │   ├── config/       # Zod config, logger, database manager
│   │   │   ├── middleware/   # Error handling, validation, auth (authenticateUser), RBAC (authorizeRoles), notFound
│   │   │   ├── socket/       # Real-time WebSocket gateway
│   │   │   ├── types/        # Global API contracts & express user augmentation (req.user with role)
│   │   │   └── utils/        # ApiError, ApiResponse, JWT utilities
│   │   ├── routes/           # Versioned API route aggregators (/api/v1)
│   │   ├── app.ts            # Express app assembly
│   │   └── server.ts         # Server bootstrapper & lifecycle
│   ├── package.json
│   └── tsconfig.json
└── client/                   # CivicPulse React + Vite frontend
    ├── src/
    │   ├── components/       # Primitive UI components & Layouts
    │   ├── features/         # Feature-sliced modules (health, incidents, auth, users)
    │   ├── pages/            # View pages (HomePage, NotFoundPage)
    │   ├── routes/           # React Router tree
    │   ├── services/         # Axios & Socket.IO clients
    │   ├── styles/           # Tailwind CSS directives
    │   ├── types/            # Client TypeScript interfaces
    │   └── utils/            # Utility helpers
    ├── package.json
    ├── tailwind.config.ts
    └── vite.config.ts
```

---

## 2. Unidirectional Data Flow & Request Pipeline

```
[Client SPA] ──(HTTP/WS)──> [Express App] ──> [authenticateUser] ──> [authorizeRoles]
                                                                            │
                                                                            ▼
                                                                     [Route Handler]
                                                                            │
                                                                            ▼
                                                                      [Controller]
                                                                            │
                                                                            ▼
                                                                        [Service]
                                                                            │
                                                                            ▼
                                                                   [Database / Mongoose]
```

---

## 3. Separation of Authentication vs. Authorization

| Layer              | Component                         | Responsibility                                                                                                                        | Failure Response   |
| :----------------- | :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ | :----------------- |
| **Authentication** | `authenticateUser`                | Verifies identity via JWT Bearer token and attaches database-verified user profile (`id`, `username`, `email`, `role`) to `req.user`. | `401 Unauthorized` |
| **Authorization**  | `authorizeRoles(...allowedRoles)` | Inspects `req.user.role` against permissible roles for the requested endpoint. Zero database lookups; purely policy enforcement.      | `403 Forbidden`    |

---

## 4. Protected Request Flow (Authentication & Authorization)

```text
[Client Request: HTTP Method + Path]
                │
                │ (Headers: Authorization: Bearer <JWT>)
                ▼
[authenticateUser Middleware]
                │
                ├── If missing / invalid / expired token ──► HTTP 401 Unauthorized
                │
                └── If valid token ──► Queries DB & populates req.user ({ id, username, email, role })
                                              │
                                              ▼
                                 [authorizeRoles(...allowedRoles) Middleware]
                                              │
                                              ├── If req.user.role NOT in allowedRoles ──► HTTP 403 Forbidden
                                              │
                                              └── If authorized (or route is unrestricted)
                                                            │
                                                            ▼
                                               [Domain Router (e.g. user.route.ts)]
                                                            │
                                                            ▼
                                               [Controller (e.g. user.controller.ts)]
                                                            │
                                                            ▼
                                               [Service Layer (e.g. user.service.ts)]
                                                            │
                                                            ▼
                                               [MongoDB Database (Mongoose)]
                                                            │
                                                            ▼
                                               [Sanitized Response DTO]
                                                            │
                                                            ▼
                                               [HTTP 200/201 Success Response Envelope]
```

---

## 5. Incident Module Architecture & Create Incident Flow

### 5.1 Request Pipeline

```text
Client
  │
  ▼ (POST /api/v1/incidents with Bearer Token + Body)
authenticateUser Middleware
  │ (Validates JWT & populates req.user)
  ▼
validateRequest(createIncidentSchema)
  │ (Strict Zod validation; rejects extra/unauthorized properties)
  ▼
IncidentController (createIncident)
  │ (Extracts req.body and req.user.id; calls incidentService)
  ▼
IncidentService (createIncident)
  │ (Applies server defaults: status = OPEN, severity = MEDIUM, assignedTo = null, createdBy = userId)
  ▼
Incident Model (Mongoose)
  │ (Validates schema constraints & writes to MongoDB)
  ▼
MongoDB
  │
  ▼
Sanitized IncidentResponseDto
  │
  ▼
HTTP 201 Created (ApiResponse Envelope)
```

### 5.2 Separation of Responsibilities

| Layer           | Component                                         | Responsibility                                                                                                                                                                                        |
| :-------------- | :------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Validation**  | `incident.validation.ts` (`createIncidentSchema`) | Validates payload boundaries using Zod with `.strict()`. Rejects unknown/forbidden fields (`status`, `severity`, `createdBy`, `assignedTo`).                                                          |
| **Controller**  | `incident.controller.ts` (`IncidentController`)   | Thin HTTP transport layer. Extracts request data, invokes `IncidentService`, formats response via `successResponse(res, 201, ...)`, and passes errors to `next(error)`. Contains zero business logic. |
| **Service**     | `incident.service.ts` (`IncidentService`)         | Pure domain business logic. Completely independent of Express. Applies backend-controlled defaults, manages persistence transformations, and maps documents to `IncidentResponseDto`.                 |
| **Persistence** | `incident.model.ts` (`Incident`)                  | Mongoose persistence layer with schema constraints, enum restrictions, timestamps, and database indexing.                                                                                             |

### 5.3 Approved Business Rules & Ownership

Clients reporting incidents **cannot** supply:

- `status`
- `severity`
- `createdBy`
- `assignedTo`

These fields are strictly managed and assigned by the backend:

- `createdBy` = `req.user.id` (derived from authenticated session)
- `status` = `INCIDENT_STATUS.OPEN` (`"open"`)
- `severity` = `INCIDENT_SEVERITY.MEDIUM` (`"medium"`)
- `assignedTo` = `null`

After creation (`IncidentService.updateIncident`, `PATCH /incidents/:id`):

- The **reporter** may edit the report (title, description, category, address, location) only while the incident is `open`.
- The **assigned responder** triages `severity` and `category`.
- **Admins** may change any of these fields and delete incidents (moderation).
- `status`, `assignedTo` and `verification` change only through their own endpoints (`/status`, `/assign`, `/verification`).
- Any **responder** or **admin** may verify or dismiss a report. A reporter's later edit returns it to `unverified`.

### 5.4 Geospatial Data

`latitude` / `longitude` stay the API's fields. The model derives a GeoJSON `location` point from them on save (and the service sets it together with edited coordinates), indexed `2dsphere` for radius queries (`$geoWithin` / `$centerSphere`). Map bounding boxes use plain range queries on `latitude` / `longitude` (indexed together), which match the rectangular map viewport exactly and handle boxes crossing the antimeridian. Incidents stored before `location` existed are backfilled once when the server connects.

Map clusters (`GET /incidents/clusters`) come from one aggregation over the same filter as the list:

1. Each incident's position is projected to Web Mercator, as Leaflet draws it.
2. Incidents are grouped by grid cell. There are `4 · 2^zoom` cells across the world, so a cell is about 64 px on screen. From zoom 17, incidents are grouped by `_id`, so each one stands alone.
3. Each cluster keeps its count, average position and first incident.

The client never downloads more than 500 clusters, whatever the zoom, and the response still reports the full total. The radar scan and "Use my location" use the browser's Geolocation API. The browser shares a position only with a secure page (HTTPS or localhost), and the position is never stored. A radar scan only adds the existing radius filter to the cluster query.

### 5.5 Photo Attachments

Photos are files on local disk (`UPLOADS_DIR`, a Docker volume in production), named `<uuid><ext>`; the incident document holds their metadata. Uploads are raw request bodies parsed by `express.raw` only on the upload route and only after authentication; the format is identified from magic bytes. Files are served through an authenticated route rather than as static files, so incident photos are exactly as private as incidents. Deleting a photo or an incident deletes the files.

---

## 6. System Metrics Stream

`server/src/modules/health/telemetry.service.ts` reads the process and pings the database every 3 seconds, and emits `system:metrics` to the `admins` Socket.IO room. It does nothing while no admin is connected, and each reading waits for the last one, so a slow database cannot pile them up. Admin sockets join the room when they connect; changing a user's role drops their sockets, so a demoted admin stops receiving readings at once. Nothing is stored: for history or alerts, point a monitoring tool at `/health/ready`.
