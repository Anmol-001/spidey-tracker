import { apiClient, unwrap } from '../../../services/api.client';
import type { ApiResponse } from '../../../types/api.types';
import type { AuthUser, ProfileChanges } from '../auth.types';

/**
 * Authenticates with email/password and returns the JWT access token.
 */
export async function login(payload: { email: string; password: string }): Promise<string> {
  const res = await apiClient.post<ApiResponse<{ accessToken: string }>>(
    '/api/v1/auth/login',
    payload,
  );
  return unwrap(res.data).accessToken;
}

/**
 * Ends the session on the server: revokes the refresh token and clears its cookie.
 */
export async function logout(): Promise<void> {
  await apiClient.post('/api/v1/auth/logout');
}

/**
 * Registers a new citizen account (does not sign in).
 */
export async function register(payload: {
  username: string;
  email: string;
  password: string;
}): Promise<void> {
  await apiClient.post<ApiResponse<unknown>>('/api/v1/auth/register', payload);
}

/**
 * Changes the signed-in user's username, email and/or password.
 * A new password ends every session, so the caller has to sign in again.
 */
export async function updateProfile(changes: ProfileChanges): Promise<AuthUser> {
  const res = await apiClient.patch<ApiResponse<AuthUser>>('/api/v1/users/me', changes);
  return unwrap(res.data);
}

/**
 * Fetches the canonical profile (including role) of the signed-in user.
 */
export async function getCurrentUser(): Promise<AuthUser> {
  const res = await apiClient.get<ApiResponse<AuthUser>>('/api/v1/users/me');
  return unwrap(res.data);
}
