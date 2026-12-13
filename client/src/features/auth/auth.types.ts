/**
 * Roles recognised by the backend RBAC layer
 */
export type UserRole = 'citizen' | 'responder' | 'admin';

/** What each role is called in the interface (the API keeps the generic role names) */
export const ROLE_LABELS: Record<UserRole, string> = {
  citizen: 'Resident',
  responder: 'Field officer',
  admin: 'Admin',
};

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
