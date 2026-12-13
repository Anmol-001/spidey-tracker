/**
 * Refresh-token session settings (see docs/05-api.md §4 and docs/04-database.md)
 */

/** Number of salt rounds for bcrypt password hashing */
export const SALT_ROUNDS = 12;

/** Refresh cookie name; the cookie is httpOnly and only sent to /api/v1/auth */
export const REFRESH_COOKIE_NAME = 'spidey_refresh';

/** Cookie path: the refresh token never travels with ordinary API requests */
export const REFRESH_COOKIE_PATH = '/api/v1/auth';

/** Sliding session length: every refresh issues a new token valid this long */
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * A just-rotated token still yields an access token for this long, so tabs that
 * refresh at the same moment with the same cookie are not mistaken for token theft.
 */
export const REFRESH_TOKEN_REUSE_GRACE_MS = 30 * 1000;
