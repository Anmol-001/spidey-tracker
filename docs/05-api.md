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
Set-Cookie: refresh_token=<opaque token>; Max-Age=604800; Path=/api/v1/auth; HttpOnly; SameSite=Strict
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
- **Description**: Exchanges the `refresh_token` cookie for a new access token. Every call **rotates** the cookie: a new refresh token valid for 7 days replaces the old one, so a session stays alive while it is used and ends after 7 idle days.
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
- **Success Response**: `204 No Content`, with a `Set-Cookie` header that clears `refresh_token`.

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

### 5.1.1 Update Current User Profile

- **Method**: `PATCH`
- **Route**: `/api/v1/users/me`
- **Purpose**: Change your own username, email and/or password.
- **Authentication**: Required (any role). Counts against the authentication rate limit (8.2).
- **Request Body** (strict; `currentPassword` plus at least one other field; same rules as registration):

```json
{
  "currentPassword": "StrongPassword123!",
  "username": "asha_rao",
  "email": "peter@dailybugle.com",
  "newPassword": "EvenStronger456!"
}
```

- **Rules**:
  - A new password ends every session of the account, including the caller's. Sign in again with the new password (the web client does this by itself). Access tokens already issued keep working until they expire (15 minutes by default).
- **Success Response `200 OK`**: Sanitized user (as in 5.1) with message `Profile updated successfully`.
- **Error Responses**:
  - `400 BAD_REQUEST`: Invalid values, unknown fields (e.g. `role`), or nothing to update.
  - `401 UNAUTHORIZED`: Missing or invalid token.
  - `403 FORBIDDEN`: `Current password is incorrect`.
  - `409 CONFLICT`: The username or email is taken.
  - `429 TOO_MANY_REQUESTS`: More than 10 attempts in a minute.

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
        "username": "aarav_shah",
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
  - A role change applies from the next request. It also drops the user's live sockets, which reconnect with the new role.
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
  "title": "Deep pothole outside the bus depot",
  "description": "Wide pothole in the left lane outside Kothrud depot; two-wheelers swerve around it.",
  "category": "roads",
  "latitude": 18.5074,
  "longitude": 73.8077,
  "address": "Kothrud Depot, Paud Road, Pune"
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
    "title": "Deep pothole outside the bus depot",
    "description": "Wide pothole in the left lane outside Kothrud depot; two-wheelers swerve around it.",
    "category": "roads",
    "severity": "medium",
    "status": "open",
    "verification": "unverified",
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
- **Purpose**: Query and retrieve a paginated list of incidents, newest first unless `sort` says otherwise. Each item carries `supportCount` and, for the caller, `supportedByMe`; the supporter list itself is never returned.
- **Authentication**: Required (`authenticateUser` middleware; accessible by `citizen`, `responder`, `admin`).
- **Request Headers**:
  - `Authorization: Bearer <access_token>`
- **Query Parameters**:
  - `page` (optional): Page number, positive integer >= 1 (default: `1`).
  - `limit` (optional): Page size, integer between 1 and 100 (default: `20`, max: `100`).
  - `sort` (optional): `newest` (default) or `most_supported` (most supporters first, ties newest first).
  - `category` (optional): Filter by incident category (`roads`, `garbage`, `streetlights`, `water_supply`, `drainage`, `stray_animals`, `trees`, `other`). These are the civic issue types; the list lives in `incident.constants.ts`, the backend's one white-label point.
  - `severity` (optional): Filter by incident severity (`low`, `medium`, `high`, `critical`).
  - `status` (optional): Filter by incident status (`open`, `in_progress`, `resolved`).
  - `verification` (optional): Filter by verification (`unverified`, `verified`, `dismissed`).
  - `assignedTo` (optional): Filter by assigned responder's user ID (24-hex ObjectId). Responders use their own ID to list their workload.
  - `createdBy` (optional): Filter by reporter's user ID (24-hex ObjectId), e.g. a citizen's own reports.
  - `bbox` (optional): Map viewport `minLng,minLat,maxLng,maxLat` (e.g. `-74.1,40.6,-73.9,40.8`). `minLng > maxLng` means the box crosses the antimeridian. The web client's map view sends the visible area to the clusters endpoint (6.10).
  - `lat`, `lng`, `radiusKm` (optional, all three together): incidents within `radiusKm` (0 < r ≤ 20000) of the point, measured on the sphere (`$geoWithin` / `$centerSphere` on the `2dsphere`-indexed `location`).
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
        "title": "Deep pothole outside the bus depot",
        "description": "Wide pothole in the left lane outside Kothrud depot; two-wheelers swerve around it.",
        "category": "roads",
        "severity": "medium",
        "status": "open",
        "verification": "unverified",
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
    "title": "Deep pothole outside the bus depot",
    "description": "Wide pothole in the left lane outside Kothrud depot; two-wheelers swerve around it.",
    "category": "roads",
    "severity": "medium",
    "status": "open",
    "verification": "unverified",
    "latitude": 18.5074,
    "longitude": 73.8077,
    "address": "Kothrud Depot, Paud Road, Pune",
    "createdBy": "66b1a2c3d4e5f6a7b8c9d0e1",
    "assignedTo": null,
    "supportCount": 0,
    "supportedByMe": false,
    "history": [],
    "attachments": [],
    "users": {
      "66b1a2c3d4e5f6a7b8c9d0e1": {
        "id": "66b1a2c3d4e5f6a7b8c9d0e1",
        "username": "aarav_shah",
        "role": "citizen"
      }
    },
    "createdAt": "2026-08-08T15:00:00.000Z",
    "updatedAt": "2026-08-08T15:00:00.000Z"
  }
}
```

- **Note**: The detail response includes the incident's `history` audit trail (see 6.4, 6.5 and 6.7; `updated` entries list the changed `fields`), its photo `attachments` (6.9) and a `users` map with the public identity (`id`, `username`, `role` — never email) of every user referenced by `createdBy`, `assignedTo`, the history and the attachments. List responses (6.2) include none of these. Every mutation (6.4, 6.5, 6.7, 6.9) returns the same detail shape.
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
| `in_progress` | `resolved`    | admin, assigned responder | Needs a resolution photo  |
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
  - `409 CONFLICT`: Invalid transition, unassigned incident moved to `in_progress`, resolving without a resolution photo (`Add a photo of the finished work before marking this incident resolved`, see 6.9), or concurrent modification.

---

### 6.6 Incident Statistics (Dashboard)

- **Method**: `GET`
- **Route**: `/api/v1/incidents/stats`
- **Purpose**: Aggregate counts for the dashboard. All counts cover every incident.
- **Authentication**: Required. **Role**: `responder`, `admin`.
- **Query Parameters** (strict):
  - `tz` (optional): IANA time zone used to bucket `daily` into calendar days (default: `UTC`), e.g. `Asia/Kolkata`. The web client sends the browser's zone.
- **Success Response `200 OK`** (message `Incident statistics retrieved successfully`):

```json
{
  "total": 6,
  "byStatus": { "open": 2, "in_progress": 2, "resolved": 2 },
  "bySeverity": { "low": 1, "medium": 3, "high": 1, "critical": 1 },
  "byCategory": {
    "roads": 2,
    "garbage": 1,
    "streetlights": 0,
    "water_supply": 0,
    "drainage": 0,
    "stray_animals": 0,
    "trees": 0,
    "other": 3
  },
  "unassigned": 1,
  "daily": [
    { "date": "2026-11-28", "reported": 0 },
    { "date": "2026-12-11", "reported": 2 }
  ],
  "workload": [
    { "id": "6650f0c2e4b0a1a2b3c4d5e6", "username": "peter", "active": 2, "resolved": 1 }
  ]
}
```

- **Fields**:
  - `byStatus` / `bySeverity` / `byCategory`: every enum value is present (zero when unused).
  - `unassigned`: unresolved incidents (`open` or `in_progress`) with no assignee, not counting dismissed reports.
  - `daily`: exactly 14 consecutive days ending today (in `tz`), oldest first, zero-filled. (Example shortened.)
  - `workload`: every active responder plus anyone still holding incidents (e.g. a deactivated responder), sorted by `active` descending then username. `active` counts assigned `open` / `in_progress` incidents; `resolved` counts resolved incidents they hold. Only `id` and `username` are exposed.
- **Error Responses**:
  - `400 BAD_REQUEST`: Unknown time zone or unknown query parameters.
  - `401 UNAUTHORIZED`: Missing or invalid token.
  - `403 FORBIDDEN`: Citizen caller.

---

### 6.7 Edit Incident

- **Method**: `PATCH`
- **Route**: `/api/v1/incidents/:id`
- **Purpose**: Edit an incident's report or triage it.
- **Authentication**: Required. Which fields a caller may change depends on who they are:

| Caller                          | Fields                                                                 |
| ------------------------------- | ---------------------------------------------------------------------- |
| Reporter, while `status: open`  | `title`, `description`, `category`, `address`, `latitude`, `longitude` |
| The assigned responder (triage) | `severity`, `category`                                                 |
| Admin                           | all of the above                                                       |

- **Request Body** (strict, at least one field; same rules as 6.1, plus `severity`). An empty `address` clears it.

```json
{
  "severity": "critical",
  "category": "drainage"
}
```

- **Verification**: when the reporter edits a verified or dismissed report, it returns to `unverified` (listed in the entry's `fields`), because staff checked the old text. Edits by the assigned responder or an admin keep it.
- **Audit**: one `history` entry (`action: "updated"`, `fields: [...]`, `actor`, `at`) listing only the fields whose value changed. A request that changes nothing writes nothing.
- **Concurrency**: applied only if `status` and `assignedTo` are unchanged since they were read (`409 CONFLICT` otherwise).
- **Success Response `200 OK`**: Incident detail DTO with message `Incident updated successfully`; emits `incident:updated`.
- **Error Responses**:
  - `400 BAD_REQUEST`: Empty body, unknown fields (e.g. `status`, which has its own endpoint), invalid values.
  - `401 UNAUTHORIZED`: Missing or invalid token.
  - `403 FORBIDDEN`: `You cannot change: severity` (lists the fields), or `Reports can only be edited while the incident is open`.
  - `404 NOT_FOUND`: Incident not found.
  - `409 CONFLICT`: Concurrent modification.

---

### 6.8 Delete Incident (Moderation)

- **Method**: `DELETE`
- **Route**: `/api/v1/incidents/:id`
- **Authentication**: Required. **Role**: `admin`.
- **Behaviour**: Permanently deletes the incident and its stored photos.
- **Success Response**: `204 No Content`; emits `incident:deleted` with `{ "id": "<incidentId>" }`.
- **Error Responses**: `401`, `403` (not an admin), `404` (not found).

---

### 6.9 Photo Attachments

Photos come in two kinds: `report` photos show the problem, `resolution` photos show the finished work. Each kind allows up to **5** photos, **5 MB** each, JPEG, PNG or WebP, so report photos can never use up the room for a resolution photo. Files are stored under `UPLOADS_DIR` (see `docs/08-deployment.md`); MongoDB keeps their metadata in `incident.attachments`:

```json
{
  "id": "3f0d1c8e-2a4b-4c6d-9e8f-0a1b2c3d4e5f",
  "kind": "report",
  "contentType": "image/jpeg",
  "size": 482113,
  "uploadedBy": "66b1a2c3d4e5f6a7b8c9d0e1",
  "uploadedAt": "2026-12-11T10:00:00.000Z"
}
```

| Method   | Route                                               | Who                                   | Success               |
| -------- | --------------------------------------------------- | ------------------------------------- | --------------------- |
| `POST`   | `/api/v1/incidents/:id/attachments?kind=report`     | Reporter, assigned responder, admin   | `201` incident detail |
| `POST`   | `/api/v1/incidents/:id/attachments?kind=resolution` | Assigned responder, admin, unresolved | `201` incident detail |
| `GET`    | `/api/v1/incidents/:id/attachments/:attachmentId`   | Any authenticated user                | `200` the image bytes |
| `DELETE` | `/api/v1/incidents/:id/attachments/:attachmentId`   | Uploader, admin (see below)           | `200` incident detail |

- **Kind**: `kind` defaults to `report`. Resolving an incident (6.5) requires at least one `resolution` photo. While the incident is resolved, its resolution photos cannot be removed and no new ones can be added; reopening it allows both again. Photos stored before kinds existed count as `report`.
- **Upload**: the request body is the raw image with `Content-Type: image/jpeg`, `image/png` or `image/webp` (no multipart). The server identifies the format from the file's magic bytes, never from the header, and stores it under a random UUID. The web client re-encodes photos to JPEG (max 2048 px) before uploading, which removes EXIF metadata such as GPS position.
- **Download**: requires the Bearer token (the web client fetches it as a blob). Responses carry the stored `Content-Type` and `Cache-Control: private, max-age=31536000, immutable` (an attachment ID never changes content).
- **Errors**: `400` malformed IDs; `401`; `403` (not allowed to add / remove); `404` incident or photo not found; `409 CONFLICT` when the kind's limit is reached (`An incident can have at most 5 report photos` / `... photos of the finished work`), or for resolution photos on a resolved incident; `413 PAYLOAD_TOO_LARGE` over 5 MB; `415 UNSUPPORTED_MEDIA_TYPE` when the body is not a JPEG, PNG or WebP image.
- Upload and removal emit `incident:updated`.

### 6.10 Map Clusters

- **Method**: `GET`
- **Route**: `/api/v1/incidents/clusters`
- **Purpose**: Groups the matching incidents into map clusters, so a map can show every incident in view at any zoom without loading each one. Incidents in the same grid cell share a cluster. A cell is about 64 px wide on screen at the given zoom (Web Mercator, 256 px tiles).
- **Authentication**: Required (any role).
- **Query Parameters** (strict):
  - `zoom` (required): map zoom level, an integer from 0 to 22. From zoom **17** (street level) every incident is its own cluster.
  - `status`, `verification`, `severity`, `category`, `assignedTo`, `createdBy`, `bbox`, and `lat` + `lng` + `radiusKm`: as in 6.2. The web client sends its visible area as `bbox`. During an "Issues near me" search it also sends the user's position with a 1, 5 or 25 km radius.
- **Success Response `200 OK`** (message `Incident clusters retrieved successfully`):

```json
{
  "clusters": [
    {
      "latitude": 18.52031,
      "longitude": 73.85612,
      "count": 3,
      "bounds": { "south": 18.5198, "west": 73.8556, "north": 18.5209, "east": 73.8567 },
      "incident": null
    },
    {
      "latitude": 18.5074,
      "longitude": 73.8077,
      "count": 1,
      "bounds": { "south": 18.5074, "west": 73.8077, "north": 18.5074, "east": 73.8077 },
      "incident": { "id": "66b1a2c3d4e5f6a7b8c9d0e2", "title": "Deep pothole", "status": "open" }
    }
  ],
  "total": 4
}
```

- **Fields**:
  - `latitude` / `longitude`: the average position of the incidents in the cluster.
  - `bounds`: the smallest box holding every incident in the cluster. The web client fits its first view to the union of all bounds, so incidents that share one cluster at country zoom (a whole city) still open at city zoom, and clicking a cluster zooms to its bounds.
  - `incident`: the incident's `id`, `title` and `status` when `count` is 1; otherwise `null`. Zooming in splits the cluster.
  - `clusters`: largest first, at most **500**. `total` counts every matching incident, including any in clusters past the cap.
- **Error Responses**:
  - `400 VALIDATION_ERROR` for any of these:
    - `zoom` is missing or invalid.
    - A filter is invalid.
    - `lat`, `lng` and `radiusKm` are not all given together.
    - The query has unknown parameters (`page` and `limit` included).
  - `401 UNAUTHORIZED`: the token is missing or invalid.

---

### 6.11 Verify or Dismiss a Report

- **Method**: `PATCH`
- **Route**: `/api/v1/incidents/:id/verification`
- **Purpose**: Records whether staff have confirmed a report. Verification is separate from the status lifecycle (6.5): it blocks no status change or assignment.
- **Authentication**: Required. **Role**: any `responder` or `admin`, assigned to the incident or not.
- **Request Body** (strict):

```json
{
  "verification": "verified"
}
```

- **Values**: `unverified` (every new report), `verified`, `dismissed` (false, duplicate or not actionable). Any value may follow any other.
- **Audit**: one `history` entry (`action: "verification_changed"`, `verification`, `actor`, `at`). Setting the current value again writes nothing.
- **Success Response `200 OK`**: Incident detail DTO with message `Incident verification updated successfully`; emits `incident:updated`, and `incident:progress` to the reporter.
- **Error Responses**: `400 BAD_REQUEST` (malformed ID, invalid value), `401 UNAUTHORIZED`, `403 FORBIDDEN` (citizen caller), `404 NOT_FOUND`.

### 6.12 Support a Report ("Me too")

- **Methods**: `POST` (back the incident) and `DELETE` (withdraw)
- **Route**: `/api/v1/incidents/:id/support`
- **Purpose**: Lets people affected by the same problem back an existing report instead of filing a duplicate. The count is public; `GET /incidents?sort=most_supported` ranks by it.
- **Authentication**: Required (any role). The reporter cannot back their own report.
- **Rules**:
  - Each user counts once. Repeating `POST`, or a `DELETE` by someone who never supported, changes nothing and still returns `200`.
  - Resolved incidents cannot be backed; existing support stays.
  - Supporting is not an edit: `updatedAt` and `history` are unchanged.
  - Updates are atomic (conditional `$push` / `$pull` with `$inc`), so concurrent supporters are counted exactly.
- **Success Response `200 OK`** (messages `Support recorded` / `Support withdrawn`):

```json
{
  "id": "66b1a2c3d4e5f6a7b8c9d0e2",
  "supportCount": 4,
  "supportedByMe": true
}
```

- **Events**: emits `incident:updated` with the new `supportCount`. Broadcast payloads never include `supportedByMe`, which describes the requester, not the recipient.
- **Error Responses**: `400 BAD_REQUEST` (malformed ID, or the caller reported the incident: `You reported this incident, so it already counts you`), `401 UNAUTHORIZED`, `404 NOT_FOUND`, `409 CONFLICT` (`Resolved incidents cannot be supported`).

---

## 7. Role-Based Access Control (RBAC)

Role-based authorization is enforced declaratively across protected routes via the `authorizeRoles(...allowedRoles)` middleware factory.

### 7.1 Supported Roles

- `citizen` — Resident: reports issues, backs other reports ("me too") and follows their progress.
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

- **Authentication Limiter**: Applied to `POST /api/v1/auth/login`, `POST /api/v1/auth/register` and `PATCH /api/v1/users/me` (one shared budget of 10 requests per 1 minute window).
- **General API Limiter**: Applied to `/api/v1/*` routes (1000 requests per IP per 15 minute window, bypassing `/health` operational heartbeat probes).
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

Global request body parsing limit is strictly capped at **1MB** (`1mb`) for JSON and URL-encoded payloads, mitigating Denial of Service (DoS) memory exhaustion. Photo uploads (6.9) are parsed by their own route, after authentication, with a **5MB** limit. Payloads exceeding the limit are rejected with HTTP `413 Payload Too Large` (`Request entity too large. Maximum size is 1MB.` / `5MB.`).

### 8.4 Canonical User Profile vs Authentication Probe

- **`GET /api/v1/users/me`** is the **canonical user profile endpoint**, returning the complete sanitized user profile optimized to reuse verified authentication context without redundant database round-trips.
- **`GET /api/v1/auth/me`** is retained as a lightweight operational authentication and JWT token verification probe.

### 8.5 Sessions (Refresh Tokens)

- **Two tokens**: a short-lived JWT access token sent as `Authorization: Bearer` (kept in memory by the web client, never in `localStorage` / `sessionStorage`), and an opaque 256-bit refresh token in the `refresh_token` cookie.
- **Cookie**: `HttpOnly` (unreadable by page scripts), `SameSite=Strict` (never sent by cross-site requests, which blocks CSRF on `/refresh` and `/logout`), `Path=/api/v1/auth` (not sent with ordinary API calls), `Secure` in production.
- **Storage**: the `refresh_tokens` collection keeps only the SHA-256 hash of each token; a TTL index deletes expired ones.
- **Rotation and reuse detection**: see 4.4. Logout revokes the session (4.5); deactivating a user (`PATCH /users/:id` with `isActive: false`) deletes all of their sessions, so reactivation does not revive them. Changing the password (5.1.1) deletes them too.
- **Same-site requirement**: the web client and API must share a site (same origin, as in the Docker image, or `localhost` ports in development). A client on a different site would never receive the cookie.

---

## 9. Real-Time Events (Socket.IO)

- **Endpoint**: same origin as the API (`/socket.io`, proxied by Vite in development).
- **Authentication**: pass the access token in the handshake — `io(url, { auth: { token } })`. Missing, invalid or expired tokens and inactive users are rejected with `connect_error` `Unauthorized`.
- **Lifetime**: the server disconnects a socket when its access token expires, and immediately when an admin deactivates the user or changes their role (`PATCH /users/:id`). The web client then renews its access token through `POST /auth/refresh` and reconnects; a rejected renewal (e.g. deactivated account) signs it out.

| Event               | Audience                    | Payload                                                                                 | Emitted after                                          |
| :------------------ | :-------------------------- | :-------------------------------------------------------------------------------------- | :----------------------------------------------------- |
| `incident:created`  | All authenticated sockets   | Incident summary (6.2 item shape)                                                       | `POST /incidents`                                      |
| `incident:updated`  | All authenticated sockets   | Incident summary                                                                        | Assign, status, verification, edit, photo add / remove |
| `incident:deleted`  | All authenticated sockets   | `{ "id": "<incidentId>" }`                                                              | `DELETE /incidents/:id`                                |
| `incident:assigned` | The assigned responder only | Incident summary                                                                        | `PATCH /incidents/:id/assign`                          |
| `incident:progress` | The reporter only           | `{ "action": "assigned" \| "status_changed" \| "verification_changed", "incident": … }` | Assign, status change, verification                    |
| `system:metrics`    | Admins only                 | System reading (below)                                                                  | Every 3 seconds while an admin is connected            |

Payloads never include `history`, `attachments` or `users`; clients refetch the detail endpoint when they need them. Events are emitted only after the database write succeeds.

`incident:progress` tells the reporter that their incident was assigned, verified, dismissed or changed status. `incident` is the summary, and its `status` and `verification` hold the new values. It is not sent for the reporter's own changes, nor for an assignment to the reporter (that user gets `incident:assigned` instead). The web client shows it as a notice, for example "Work started on your report".

`system:metrics` streams the server's own health to the admin **System** page:

```json
{
  "at": "2026-12-13T10:00:00.000Z",
  "status": "ok",
  "uptime": 86400,
  "databaseLatencyMs": 2.1,
  "memoryRssBytes": 155189248,
  "heapUsedBytes": 79691776,
  "eventLoopUtilization": 0.03,
  "liveConnections": 12
}
```

`status` is `degraded` and `databaseLatencyMs` is `null` when the database does not answer. `eventLoopUtilization` (0 to 1) covers the time since the previous reading. Readings describe the process that sent them and are not stored.
