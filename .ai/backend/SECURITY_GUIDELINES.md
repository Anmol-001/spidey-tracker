# Backend Security Guidelines

## 1. HTTP Security Headers

- Helmet middleware enabled with secure HTTP headers (`X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`).
- Secure CORS origin whitelisting matching `CORS_ORIGIN` environment variable.

## 2. Input Validation & Sanitization

- All request bodies and query parameters must be validated via Zod schemas before reaching controllers.
- Trim and sanitize string inputs to protect against XSS and injection attacks.

## 3. Secret Management

- Zero hardcoded secrets, API keys, or database credentials.
- All secrets must be loaded via `.env` and validated at startup by Zod in `src/shared/config/config.ts`.

## 4. Sessions

- Access tokens are short-lived JWTs (`JWT_ACCESS_EXPIRES_IN`, 15 min) sent as `Authorization: Bearer`; the client keeps them in memory only, never in Web Storage.
- Refresh tokens are opaque random values in the `spidey_refresh` cookie (httpOnly, `SameSite=Strict`, `Path=/api/v1/auth`, `Secure` in production). Store only their SHA-256 hash (`refresh_tokens`), rotate on every use, and revoke the family on reuse or logout.
- Anything that takes access away from a user (deactivation) must also delete their refresh tokens and disconnect their sockets. A password change deletes the refresh tokens too.
- Changes to a user's own credentials require the current password (`PATCH /users/me`), and a wrong one answers `403`: the client treats `401` as an expired session.
