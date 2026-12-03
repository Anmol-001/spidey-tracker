import type { Types } from 'mongoose';

/**
 * Registration request input payload
 */
export type RegisterInput = {
  username: string;
  email: string;
  password: string;
};

/**
 * Explicitly constructed registration response representation
 */
export type RegisteredUser = {
  id: string;
  username: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Login request input payload
 */
export type LoginInput = {
  email: string;
  password: string;
};

/**
 * Explicitly constructed login response representation
 */
export type LoginResponse = {
  accessToken: string;
  user: RegisteredUser;
};

/**
 * Login result: the response body plus the refresh token the controller puts in a cookie
 */
export type LoginResult = LoginResponse & { refreshToken: string };

/**
 * Refresh result; refreshToken is absent when the presented token was already rotated
 * by a concurrent request (the browser already holds the newer cookie)
 */
export type RefreshResult = { accessToken: string; refreshToken?: string };

/**
 * Persisted refresh token. Only the SHA-256 hash of the token is stored.
 */
export interface IRefreshToken {
  tokenHash: string;
  userId: Types.ObjectId;
  /** Shared by every token rotated from the same login; revoked together */
  familyId: string;
  expiresAt: Date;
  /** Set when this token was exchanged for a newer one */
  rotatedAt: Date | null;
}
