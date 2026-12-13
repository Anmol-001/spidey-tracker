/**
 * Roles recognised by the backend RBAC layer
 */
export type UserRole = 'citizen' | 'responder' | 'admin';

/** Body of PATCH /api/v1/users/me */
export interface ProfileChanges {
  currentPassword: string;
  username?: string;
  email?: string;
  newPassword?: string;
}

/**
 * Authenticated user profile (GET /api/v1/users/me)
 */
export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
