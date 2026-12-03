# API Specification & Endpoints

## 1. Base URL & Versioning

- Development Base URL: `http://localhost:5000`
- Current API Version: `v1` (`/api/v1`)

---

## 2. Standardized Envelope Structure

All HTTP responses adhere to the standard envelope:

```typescript
interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: {
    code: string;
    details?: unknown;
  };
}
```

---

## 3. Endpoints

### 3.1 Health Probe (Root)

- **Method**: `GET`
- **Route**: `/health`
- **Description**: Returns operational heartbeat.
- **Response `200 OK`**:

```json
{
  "success": true,
  "message": "Server is healthy",
  "data": {
    "status": "ok"
  }
}
```

### 3.2 Health Probe (Versioned)

- **Method**: `GET`
- **Route**: `/api/v1/health`
- **Description**: Versioned health check probe.
- **Response `200 OK`**:

```json
{
  "success": true,
  "message": "Server is healthy",
  "data": {
    "status": "ok"
  }
}
```

### 3.3 Readiness Probe

- **Method**: `GET`
- **Route**: `/health/ready` (also `/api/v1/health/ready`)
- **Description**: Reports whether the server can serve traffic, i.e. MongoDB is connected. Use it for load-balancer / container readiness checks; `/health` stays a pure liveness probe. Not rate-limited at `/health/ready`.
- **Response `200 OK`**:

```json
{
  "success": true,
  "message": "Server is ready",
  "data": { "status": "ok", "database": "connected" }
}
```

- **Response `503 Service Unavailable`**:

```json
{
  "success": false,
  "message": "Database unavailable",
  "error": {
    "code": "SERVICE_UNAVAILABLE",
    "details": { "status": "error", "database": "disconnected" }
  }
}
```

---

## 4. Authentication Endpoints

### 4.1 User Registration

- **Method**: `POST`
- **Route**: `/api/v1/auth/register`
- **Description**: Registers a new user account with encrypted password storage.
- **Request Headers**: `Content-Type: application/json`
- **Request Body**:

```json
{
  "username": "peterparker",
  "email": "peter.parker@dailybugle.com",
  "password": "Password123!"
}
```

- **Success Response `201 Created`** (registration does not sign in; new accounts are always `citizen`):

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": "66b1a2c3d4e5f6a7b8c9d0e1",
    "username": "peterparker",
    "email": "peter.parker@dailybugle.com",
    "createdAt": "2026-08-08T02:00:00.000Z",
    "updatedAt": "2026-08-08T02:00:00.000Z"
  }
}
```

- **Error Responses**:
  - `400 Bad Request`: Validation failure (e.g. invalid email format or weak password).
  - `409 Conflict`: Username or email already registered (`CONFLICT`).

---

### 4.2 User Login

- **Method**: `POST`
- **Route**: `/api/v1/auth/login`
- **Description**: Authenticates user credentials and starts a session: returns a short-lived JWT access token (`JWT_ACCESS_EXPIRES_IN`, 15 minutes by default) and sets the refresh token as an httpOnly cookie (see 4.4).
- **Request Headers**: `Content-Type: application/json`
- **Request Body**:

```json
{
  "email": "peter.parker@dailybugle.com",
  "password": "Password123!"
}
```

- **Success Response `200 OK`**:

```
Set-Cookie: spidey_refresh=<opaque token>; Max-Age=604800; Path=/api/v1/auth; HttpOnly; SameSite=Strict
            (plus "; Secure" when NODE_ENV=production)
```

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "66b1a2c3d4e5f6a7b8c9d0e1",
      "username": "peterparker",
      "email": "peter.parker@dailybugle.com",
      "createdAt": "2026-08-08T02:00:00.000Z",
      "updatedAt": "2026-08-08T02:00:00.000Z"
    }
  }
}
```

The refresh token never appears in a response body. Use `GET /api/v1/users/me` for the role.

- **Error Responses**:
  - `400 Bad Request`: Missing or malformed email/password payload.
  - `401 Unauthorized`: Invalid email or password, or a deactivated account (`UNAUTHORIZED`, message `Invalid email or password.`).

---

### 4.3 Authentication Identity Probe

- **Method**: `GET`
- **Route**: `/api/v1/auth/me`
- **Description**: Protected test probe verifying active JWT authentication.
- **Request Headers**: `Authorization: Bearer <access_token>`
- **Success Response `200 OK`**:

```json
{
  "success": true,
  "message": "Authenticated user retrieved successfully",
  "data": {
    "id": "66b1a2c3d4e5f6a7b8c9d0e1",
    "username": "peterparker",
    "email": "peter.parker@dailybugle.com",
    "role": "citizen"
  }
}
```

- **Error Responses**:
  - `401 Unauthorized`: Missing, expired, or invalid Bearer token (`UNAUTHORIZED`).

---

### 4.4 Refresh Session

- **Method**: `POST`
- **Route**: `/api/v1/auth/refresh`
- **Description**: Exchanges the `spidey_refresh` cookie for a new access token. Every call **rotates** the cookie: a new refresh token valid for 7 days replaces the old one, so a session stays alive while it is used and ends after 7 idle days.
- **Request**: no body and no `Authorization` header; the browser sends the cookie (same-site requests only). Clients call it with credentials included (`withCredentials` / `credentials: 'include'`).
- **Success Response `200 OK`** (with a `Set-Cookie` header carrying the new refresh token):

```json
{
  "success": true,
  "message": "Session refreshed",
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

- **Concurrent refreshes**: when two requests (e.g. two tabs) present the same cookie at once, only one rotates it. A token rotated less than 30 seconds ago still returns an access token, but without a new cookie: the browser already holds the newer one.
- **Reuse detection**: a replaced token presented again after those 30 seconds is treated as stolen. The whole session (every token issued since that login) is revoked and the call fails with `401`.
- **Error Responses**:
  - `401 Unauthorized`: missing, unknown, expired, revoked or reused cookie, or a deactivated account (`UNAUTHORIZED`, message `Session expired`). The response also clears the cookie.

---

### 4.5 Logout

- **Method**: `POST`
- **Route**: `/api/v1/auth/logout`
- **Description**: Ends the current session: revokes every refresh token of the session the cookie belongs to and clears the cookie. Needs no access token, so it works after the access token has expired. Idempotent.
- **Success Response**: `204 No Content`, with a `Set-Cookie` header that clears `spidey_refresh`.

---

## 5. User Profile Endpoints

### 5.1 Get Current User Profile

- **Method**: `GET`
- **Route**: `/api/v1/users/me`
- **Description**: Protected endpoint that queries the database using `req.user.id` and returns the sanitized user profile.
- **Authentication**: Required (`authenticateUser` middleware)
- **Request Headers**:
  - `Authorization: Bearer <access_token>`
- **Success Response `200 OK`**:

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

- **Error Responses**:
  - `401 Unauthorized`: Missing, expired, malformed, or invalid Bearer token, or the token's user no longer exists or is inactive (`UNAUTHORIZED`).

```json
{
  "success": false,
  "message": "Unauthorized",
  "error": {
    "code": "UNAUTHORIZED"
  }
}
```

---

### 5.2 List Users (Admin)

- **Method**: `GET`
- **Route**: `/api/v1/users`
- **Purpose**: Paginated user directory, newest first. Use `?role=responder&isActive=true` to pick assignees for 6.4.
- **Authentication**: Required. **Role**: `admin` only.
- **Query Parameters** (unknown parameters rejected):
  - `page` (optional, default `1`), `limit` (optional, 1–100, default `20`).
  - `role` (optional): `citizen`, `responder`, or `admin`.
  - `isActive` (optional): `true` or `false`.
- **Success Response `200 OK`**:

```json
{
  "success": true,
  "message": "Users retrieved successfully",
  "data": {
    "items": [
      {
        "id": "66b1a2c3d4e5f6a7b8c9d0f1",
        "username": "peter_p",
        "email": "peter@dailybugle.test",
        "role": "responder",
        "isActive": true,
        "createdAt": "2026-12-03T10:00:00.000Z",
        "updatedAt": "2026-12-03T10:00:00.000Z"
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

- **Error Responses**: `400 BAD_REQUEST` (invalid filter), `401 UNAUTHORIZED`, `403 FORBIDDEN` (non-admin).

---

### 5.3 Update User Role / Status (Admin)

- **Method**: `PATCH`
- **Route**: `/api/v1/users/:id`
- **Purpose**: Change a user's `role` and/or `isActive`. Username, email and password are not editable here.
- **Authentication**: Required. **Role**: `admin` only.
- **Request Body** (strict; at least one field):

```json
{
  "role": "responder",
  "isActive": true
}
```

- **Rules**:
  - Admins cannot demote or deactivate **their own** account (`403`), so at least one admin always remains.
  - Deactivation takes effect immediately: the user's existing tokens are rejected on the next request (`401`).
  - Demoting or deactivating a responder does not unassign their incidents; an admin should reassign them (6.4).
- **Success Response `200 OK`**: Sanitized user (as in 5.2) with message `User updated successfully`.
- **Error Responses**:
  - `400 BAD_REQUEST`: Malformed ID, invalid role/isActive, unknown fields, or empty body (`At least one of role or isActive is required`).
  - `401 UNAUTHORIZED`, `403 FORBIDDEN` (non-admin, or self-demotion/deactivation), `404 NOT_FOUND` (`User not found`).

---

### 5.4 Admin Bootstrap (CLI, not HTTP)

Registration always creates `citizen` accounts and no HTTP endpoint lets a non-admin gain a role. The first admin is created by an operator with database access:

```bash
# 1. Register the account normally (POST /api/v1/auth/register)
# 2. Promote it (uses MONGODB_URI from server/.env)
npm run admin:promote --workspace=server -- admin@example.com
# Production build:
node server/dist/scripts/promote-admin.js admin@example.com
```

The script sets `role: admin` and `isActive: true`, and exits non-zero if the database is unreachable or no account has that email. Further role changes are made through 5.3.

---

## 6. Incident Endpoints

### 6.1 Create Incident

- **Method**: `POST`
- **Route**: `/api/v1/incidents`
- **Purpose**: Creates and records a new incident in the system.
- **Authentication**: Required (`authenticateUser` middleware)
- **Request Headers**:
  - `Content-Type: application/json`
  - `Authorization: Bearer <access_token>`
- **Request Body**:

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

- **Backend-Managed Default Values**:
  - `createdBy`: Derived from `req.user.id` (authenticated user).
  - `status`: Automatically assigned to `"open"`.
  - `severity`: Automatically assigned to `"medium"`.
  - `assignedTo`: Automatically assigned to `null`.
  - Clients cannot submit `status`, `severity`, `createdBy`, or `assignedTo`; payloads containing these fields are rejected by strict validation.

- **Success Response `201 Created`**:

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

- **Error Responses**:
  - `400 Bad Request`: Validation failure (missing required fields, invalid category, coordinates out of range, or unauthorized/extra keys).

```json
{
  "success": false,
  "message": "Validation failed",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": [
      {
        "field": "category",
        "message": "Invalid category"
      }
    ]
  }
}
```

- `401 Unauthorized`: Missing, expired, malformed, or invalid Bearer token.

```json
{
  "success": false,
  "message": "Unauthorized",
  "error": {
    "code": "UNAUTHORIZED"
  }
}
```

### 6.2 List Incidents

- **Method**: `GET`
- **Route**: `/api/v1/incidents`
- **Purpose**: Query and retrieve a paginated list of incidents sorted newest-first.
- **Authentication**: Required (`authenticateUser` middleware; accessible by `citizen`, `responder`, `admin`).
- **Request Headers**:
  - `Authorization: Bearer <access_token>`
- **Query Parameters**:
  - `page` (optional): Page number, positive integer >= 1 (default: `1`).
  - `limit` (optional): Page size, integer between 1 and 100 (default: `20`, max: `100`).
  - `category` (optional): Filter by incident category (`crime`, `fire`, `accident`, `medical`, `natural_disaster`, `other`).
  - `severity` (optional): Filter by incident severity (`low`, `medium`, `high`, `critical`).
  - `status` (optional): Filter by incident status (`open`, `in_progress`, `resolved`).
  - `assignedTo` (optional): Filter by assigned responder's user ID (24-hex ObjectId). Responders use their own ID to list their workload.
  - `createdBy` (optional): Filter by reporter's user ID (24-hex ObjectId), e.g. a citizen's own reports.
  - _Note_: Filters combine using logical `AND`. Unknown query parameters are strictly rejected.
- **Sorting**: Newest first by `createdAt: -1`, with `_id: -1` as deterministic tie-breaker.
- **Success Response `200 OK`**:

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

- **Error Responses**:
  - `400 Bad Request`: Validation failure (invalid enum value, page < 1, limit > 100, non-integer numbers, or unrecognized query parameters).

```json
{
  "success": false,
  "message": "Validation failed",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": [
      {
        "field": "limit",
        "message": "Limit cannot exceed 100"
      }
    ]
  }
}
```

- `401 Unauthorized`: Missing or invalid Bearer token.

### 6.3 Get Incident by ID

- **Method**: `GET`
- **Route**: `/api/v1/incidents/:id`
- **Purpose**: Retrieves a single incident by its unique 24-hex-character ObjectId.
- **Authentication**: Required (`authenticateUser` middleware; accessible by `citizen`, `responder`, `admin`).
- **Request Headers**:
  - `Authorization: Bearer <access_token>`
- **Path Parameters**:
  - `id`: 24-character hexadecimal MongoDB ObjectId string.
- **Success Response `200 OK`**:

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
    "history": [],
    "users": {
      "66b1a2c3d4e5f6a7b8c9d0e1": {
        "id": "66b1a2c3d4e5f6a7b8c9d0e1",
        "username": "peter_p",
        "role": "citizen"
      }
    },
    "createdAt": "2026-08-08T15:00:00.000Z",
    "updatedAt": "2026-08-08T15:00:00.000Z"
  }
}
```

- **Note**: The detail response includes the incident's `history` audit trail (see 6.4/6.5) and a `users` map with the public identity (`id`, `username`, `role` — never email) of every user referenced by `createdBy`, `assignedTo` and the history. List responses (6.2) include neither. Assign (6.4) and status (6.5) responses return the same detail shape.
- **Error Responses**:
  - `400 Bad Request`: Malformed `id` parameter (invalid 24-character hexadecimal format).

```json
{
  "success": false,
  "message": "Validation failed",
  "error": {
    "code": "BAD_REQUEST",
    "details": [
      {
        "path": "id",
        "message": "Invalid incident ID format"
      }
    ]
  }
}
```

- `401 Unauthorized`: Missing or invalid Bearer token.
- `404 Not Found`: Incident not found for the given ObjectId.

```json
{
  "success": false,
  "message": "Incident not found",
  "error": {
    "code": "NOT_FOUND"
  }
}
```

---

### 6.4 Assign Incident

- **Method**: `PATCH`
- **Route**: `/api/v1/incidents/:id/assign`
- **Purpose**: Assigns or reassigns an incident to a responder. Status is unchanged.
- **Authentication**: Required. **Role**: `admin` only.
- **Request Body** (strict; unknown fields rejected):

```json
{
  "responderId": "66b1a2c3d4e5f6a7b8c9d0f1"
}
```

- **Rules**:
  - The target user must exist, have role `responder`, and be active.
  - Resolved incidents cannot be reassigned (reopen first).
  - Each assignment appends a `history` entry (`action: "assigned"`) in the same atomic update.
- **Success Response `200 OK`**: Incident detail DTO (as in 6.3) with message `Incident assigned successfully`.

```json
{
  "success": true,
  "message": "Incident assigned successfully",
  "data": {
    "id": "66b1a2c3d4e5f6a7b8c9d0e2",
    "status": "open",
    "assignedTo": "66b1a2c3d4e5f6a7b8c9d0f1",
    "history": [
      {
        "action": "assigned",
        "actor": "66b1a2c3d4e5f6a7b8c9d0a0",
        "fromStatus": null,
        "toStatus": null,
        "assignee": "66b1a2c3d4e5f6a7b8c9d0f1",
        "at": "2026-12-03T10:00:00.000Z"
      }
    ]
  }
}
```

_(Other incident fields omitted for brevity.)_

- **Error Responses**:
  - `400 BAD_REQUEST`: Malformed ID/body, or `Assignee must be an active responder`.
  - `401 UNAUTHORIZED`: Missing or invalid token.
  - `403 FORBIDDEN`: Caller is not an admin.
  - `404 NOT_FOUND`: Incident not found.
  - `409 CONFLICT`: `Resolved incidents cannot be reassigned`.

---

### 6.5 Update Incident Status

- **Method**: `PATCH`
- **Route**: `/api/v1/incidents/:id/status`
- **Purpose**: Moves an incident through its lifecycle.
- **Authentication**: Required. **Role**: `admin`, or the `responder` currently assigned to the incident.
- **Request Body** (strict):

```json
{
  "status": "in_progress"
}
```

- **Lifecycle**:

| From          | To            | Who                       | Extra rule                |
| ------------- | ------------- | ------------------------- | ------------------------- |
| `open`        | `in_progress` | admin, assigned responder | Incident must be assigned |
| `in_progress` | `resolved`    | admin, assigned responder | —                         |
| `resolved`    | `open`        | admin only (reopen)       | Assignee is kept          |

Any other transition (including same-status) is rejected with `409`.

- **Concurrency**: The update is applied only if the incident's `status` and `assignedTo` are unchanged since they were read. A concurrent change yields `409 CONFLICT` (`Incident was modified by another request. Reload and retry.`).
- **Audit**: Each change appends a `history` entry (`action: "status_changed"`, `fromStatus`, `toStatus`, `actor`, `at`).
- **Success Response `200 OK`**: Incident detail DTO with message `Incident status updated successfully`.
- **Error Responses**:
  - `400 BAD_REQUEST`: Malformed ID, invalid status value, or unknown body fields.
  - `401 UNAUTHORIZED`: Missing or invalid token.
  - `403 FORBIDDEN`: Citizen caller; responder not assigned to the incident; or non-admin reopening a resolved incident.
  - `404 NOT_FOUND`: Incident not found.
  - `409 CONFLICT`: Invalid transition, unassigned incident moved to `in_progress`, or concurrent modification.

---

## 7. Role-Based Access Control (RBAC)

Role-based authorization is enforced declaratively across protected routes via the `authorizeRoles(...allowedRoles)` middleware factory.

### 7.1 Supported Roles

- `citizen` — Standard user role with permissions to report sightings/incidents and view public data.
- `responder` — Emergency response personnel authorized to triage and update incident statuses.
- `admin` — System administrator with complete operational and administrative privileges.

### 7.2 Error Envelope for Forbidden Requests (`403 Forbidden`)

When an authenticated user attempts to access an endpoint requiring a higher privilege level, the server rejects the request with HTTP `403 Forbidden`:

```json
{
  "success": false,
  "message": "Forbidden: Insufficient permissions",
  "error": {
    "code": "FORBIDDEN"
  }
}
```

---

## 8. Security & Protection Controls (Sprint 3.4 Hardening)

### 8.1 Active Account Enforcement

All authentication gates (`authenticateUser` middleware and `POST /api/v1/auth/login`) verify that the account possesses `isActive === true`. Deactivated or suspended accounts are rejected with HTTP `401 Unauthorized` without leaking account status details.

### 8.2 Rate Limiting

Endpoints are protected against brute-force attacks and abuse using standard rate limiting with `RateLimit-*` headers:

- **Authentication Limiter**: Applied to `POST /api/v1/auth/login` and `POST /api/v1/auth/register` (10 requests per 1 minute window).
- **General API Limiter**: Applied to `/api/v1/*` routes (100 requests per 15 minute window, bypassing `/health` operational heartbeat probes).
- **Response Envelope `429 Too Many Requests`**:

```json
{
  "success": false,
  "message": "Too many authentication attempts. Please try again after a minute.",
  "error": {
    "code": "TOO_MANY_REQUESTS"
  }
}
```

### 8.3 Request Body Limit

Global request body parsing limit is strictly capped at **1MB** (`1mb`) for JSON and URL-encoded payloads, mitigating Denial of Service (DoS) memory exhaustion. Payloads exceeding this size are rejected with HTTP `413 Payload Too Large`.

### 8.4 Canonical User Profile vs Authentication Probe

- **`GET /api/v1/users/me`** is the **canonical user profile endpoint**, returning the complete sanitized user profile optimized to reuse verified authentication context without redundant database round-trips.
- **`GET /api/v1/auth/me`** is retained as a lightweight operational authentication and JWT token verification probe.

### 8.5 Sessions (Refresh Tokens)

- **Two tokens**: a short-lived JWT access token sent as `Authorization: Bearer` (kept in memory by the web client, never in `localStorage` / `sessionStorage`), and an opaque 256-bit refresh token in the `spidey_refresh` cookie.
- **Cookie**: `HttpOnly` (unreadable by page scripts), `SameSite=Strict` (never sent by cross-site requests, which blocks CSRF on `/refresh` and `/logout`), `Path=/api/v1/auth` (not sent with ordinary API calls), `Secure` in production.
- **Storage**: the `refresh_tokens` collection keeps only the SHA-256 hash of each token; a TTL index deletes expired ones.
- **Rotation and reuse detection**: see 4.4. Logout revokes the session (4.5); deactivating a user (`PATCH /users/:id` with `isActive: false`) deletes all of their sessions, so reactivation does not revive them.
- **Same-site requirement**: the web client and API must share a site (same origin, as in the Docker image, or `localhost` ports in development). A client on a different site would never receive the cookie.

---

## 9. Real-Time Events (Socket.IO)

- **Endpoint**: same origin as the API (`/socket.io`, proxied by Vite in development).
- **Authentication**: pass the access token in the handshake — `io(url, { auth: { token } })`. Missing, invalid or expired tokens and inactive users are rejected with `connect_error` `Unauthorized`.
- **Lifetime**: the server disconnects a socket when its access token expires, and immediately when an admin deactivates the user (`PATCH /users/:id` with `isActive: false`). The web client then renews its access token through `POST /auth/refresh` and reconnects; a rejected renewal (e.g. deactivated account) signs it out.

| Event               | Audience                    | Payload                           | Emitted after                            |
| :------------------ | :-------------------------- | :-------------------------------- | :--------------------------------------- |
| `incident:created`  | All authenticated sockets   | Incident summary (6.2 item shape) | `POST /incidents`                        |
| `incident:updated`  | All authenticated sockets   | Incident summary                  | `PATCH /incidents/:id/assign`, `/status` |
| `incident:assigned` | The assigned responder only | Incident summary                  | `PATCH /incidents/:id/assign`            |

Payloads never include `history` or `users`; clients refetch the detail endpoint when they need them. Events are emitted only after the database write succeeds.
