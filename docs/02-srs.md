# Software Requirements Specification (SRS)

## 1. System Architecture & Constraints

- **Platform Architecture**: Monorepo using npm workspaces (`@spidey-tracker/server`, `@spidey-tracker/client`).
- **Runtime**: Node.js >= 20.19 (required by Mongoose 9), Express 4.x, React 18, Vite 6.
- **Database**: MongoDB 7.x or later with Mongoose 9 ODM.
- **Communication Protocols**: HTTP/1.1 REST JSON API + WebSocket (Socket.IO).

---

## 2. Functional Requirements (all implemented as of Sprint 6.4)

### FR-1: Health & Telemetry Probing (Sprint 1)

- The system must provide root `/health` and versioned `/api/v1/health` endpoints.
- Response must include JSON payload: `{ success: true, message: "...", data: { status: "ok" } }`.

- Implemented: admins also get a live stream of server readings (`system:metrics`: database response, memory, event loop, connections, uptime) on the System page.

### FR-2: User Authentication & Roles (Sprint 2)

- Register and login with hashed passwords (bcrypt).
- Issue stateless JWTs and refresh tokens with secure HTTP-only cookies.

- Users change their own username, email and password (`PATCH /users/me`); the current password is required.

### FR-3: Sighting & Incident Management (Sprint 3)

- Create, read, update, and delete sighting documents with geolocation coordinates (`latitude`, `longitude`).
- Implemented: `POST /incidents`, `GET /incidents[/:id]`, `PATCH /incidents/:id` (report edits and triage), `/assign`, `/status`, `/verification` (responders and admins verify or dismiss a report), `DELETE /incidents/:id` (admin), photo attachments (`/incidents/:id/attachments`).

### FR-4: Geospatial Queries & Map Visualization (Sprint 4)

- Query incidents within bounding box or radial proximity ($near, $geoWithin).
- Implemented: `GET /incidents?bbox=minLng,minLat,maxLng,maxLat` and `?lat=&lng=&radiusKm=` (`$geoWithin` / `$centerSphere` on a `2dsphere` index). `GET /incidents/clusters?zoom=` groups the incidents in view into map clusters. The map view shows those clusters, and its radar scan ("Scan near me") searches a 1, 5 or 25 km radius around the browser's location. The report form can fill in the reporter's location.

### FR-5: Real-Time Event Dispatch (Sprint 5)

- Emit WebSocket events on incident creation/updates to connected clients.
- Implemented: `incident:created`, `incident:updated`, `incident:deleted`, `incident:assigned`, and `incident:progress`, which tells reporters when their incident is assigned, verified, dismissed, started, resolved or reopened (see `docs/05-api.md` §9).

---

## 3. Non-Functional Requirements

- **Performance**: API p95 response time < 50ms for telemetry probes.
- **Type Safety**: 100% strict TypeScript compilation with zero `any` usage.
- **Maintainability**: Clear separation into Clean Architecture layers.
