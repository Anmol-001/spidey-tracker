import { apiClient, unwrap } from '../../../services/api.client';
import type { ApiResponse, Paginated } from '../../../types/api.types';
import type { AuthUser, UserRole } from '../../auth/auth.types';

export interface UserFilters {
  page?: number;
  role?: UserRole;
  isActive?: 'true' | 'false';
}

export interface UserChanges {
  role?: UserRole;
  isActive?: boolean;
}

/** Admin user directory (GET /api/v1/users) */
export async function listUsers(filters: UserFilters): Promise<Paginated<AuthUser>> {
  const res = await apiClient.get<ApiResponse<Paginated<AuthUser>>>('/api/v1/users', {
    params: filters,
  });
  return unwrap(res.data);
}

/** Change a user's role and/or active status (PATCH /api/v1/users/:id) */
export async function updateUser(id: string, changes: UserChanges): Promise<AuthUser> {
  const res = await apiClient.patch<ApiResponse<AuthUser>>(`/api/v1/users/${id}`, changes);
  return unwrap(res.data);
}

/**
 * Lists active responders for assignment.
 * shortcut: first 100 responders only; add search/paging when teams grow past that.
 */
export async function listActiveResponders(): Promise<AuthUser[]> {
  const res = await apiClient.get<ApiResponse<Paginated<AuthUser>>>('/api/v1/users', {
    params: { role: 'responder', isActive: 'true', limit: 100 },
  });
  return unwrap(res.data).items;
}
