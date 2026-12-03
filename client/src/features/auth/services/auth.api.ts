import { apiClient, unwrap } from '../../../services/api.client';
import type { ApiResponse } from '../../../types/api.types';
import type { AuthUser } from '../auth.types';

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
 * Fetches the canonical profile (including role) of the signed-in user.
 */
export async function getCurrentUser(): Promise<AuthUser> {
  const res = await apiClient.get<ApiResponse<AuthUser>>('/api/v1/users/me');
  return unwrap(res.data);
}
