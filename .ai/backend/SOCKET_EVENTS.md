# WebSocket & Real-Time Event Architecture

## 1. Gateway Lifecycle

- Socket.IO gateway: `server/src/shared/socket/socket.server.ts` (`socketManager`), initialized in `server.ts` on the HTTP server.
- Handshake auth: `{ auth: { token } }` verified with `resolveAuthenticatedUser` (same rules as HTTP `authenticateUser`). Sockets are cut when the token expires or the user is deactivated or given another role (`socketManager.disconnectUser`); the client then renews its access token and reconnects.
- Rooms: `authenticated` (every signed-in socket) `user:<id>` (personal notifications) and `admins` (system metrics).
- `socketManager.emitToRoom` is a no-op when the gateway is not initialized, so services publish unconditionally and HTTP-only tests are unaffected.

## 2. Event Taxonomy

All events follow `[domain]:[action]`. Publish from the domain's `*.events.ts` module **after** the database write succeeds; payloads are summary DTOs (never audit trails, emails or secrets).

| Event               | Room            | Publisher                                                                                                                       |
| ------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `incident:created`  | `authenticated` | `incidentEvents.created` (IncidentService.create)                                                                               |
| `incident:updated`  | `authenticated` | `incidentEvents.updated` (assign / status / verification changes, edits, photos added or removed)                               |
| `incident:deleted`  | `authenticated` | `incidentEvents.deleted` (admin delete; payload `{ id }`)                                                                       |
| `incident:assigned` | `user:<id>`     | `incidentEvents.assigned` (assignment)                                                                                          |
| `incident:progress` | `user:<id>`     | `incidentEvents.progress` (reporter; assignment, verification or status change by someone else; payload `{ action, incident }`) |
| `system:metrics`    | `admins`        | `publishMetrics` (health module, every 3 s; not tied to a database write)                                                       |

## 3. Client

- `client/src/services/socket.client.ts` connects with the current access token; `useIncidentRealtime` (mounted via `RealtimeNotifications` in `AppLayout`) invalidates incident list, detail and stats queries on events and shows notices for assignments (`incident:assigned`) and for progress on the user's own reports (`incident:progress`). On a server-side cut (`io server disconnect`) or an `Unauthorized` handshake error it calls `refreshSession()`; the new token reconnects the socket.
- Tests: `server/tests/integration/realtime/socket.test.ts`.
