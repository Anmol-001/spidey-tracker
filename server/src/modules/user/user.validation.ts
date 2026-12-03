import { z } from 'zod';
import { USER_ROLES } from './user.types.js';

/**
 * Username validation regex: alphanumeric, underscores, hyphens (character set only)
 */
const USERNAME_REGEX = /^[a-zA-Z0-9_-]+$/;

/**
 * Password complexity regex: at least 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special character
 */
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

/**
 * Zod schema for creating a new user record
 */
export const createUserSchema = z.object({
  username: z
    .string({ required_error: 'Username is required' })
    .trim()
    .min(3, 'Username must be at least 3 characters long')
    .max(30, 'Username cannot exceed 30 characters')
    .regex(
      USERNAME_REGEX,
      'Username can only contain alphanumeric characters, underscores, and hyphens',
    ),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Invalid email address format'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters long')
    .regex(
      PASSWORD_REGEX,
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
    ),
  role: z
    .enum([USER_ROLES.CITIZEN, USER_ROLES.RESPONDER, USER_ROLES.ADMIN])
    .default(USER_ROLES.CITIZEN),
});

/**
 * Zod schema for admin updates to a user's access (PATCH /users/:id).
 * Profile fields (username/email) are intentionally not editable here.
 * "At least one field" is enforced in UserService (validateRequest requires a plain object schema).
 */
export const updateUserSchema = z
  .object({
    role: z
      .enum([USER_ROLES.CITIZEN, USER_ROLES.RESPONDER, USER_ROLES.ADMIN], {
        errorMap: () => ({ message: 'Invalid user role' }),
      })
      .optional(),
    isActive: z.boolean({ invalid_type_error: 'isActive must be a boolean' }).optional(),
  })
  .strict();

/**
 * Zod schema for listing users (GET /users)
 */
export const userQuerySchema = z
  .object({
    page: z.coerce
      .number({ invalid_type_error: 'Page must be a valid number' })
      .int('Page must be an integer')
      .min(1, 'Page must be at least 1')
      .default(1),
    limit: z.coerce
      .number({ invalid_type_error: 'Limit must be a valid number' })
      .int('Limit must be an integer')
      .min(1, 'Limit must be at least 1')
      .max(100, 'Limit cannot exceed 100')
      .default(20),
    role: z
      .enum([USER_ROLES.CITIZEN, USER_ROLES.RESPONDER, USER_ROLES.ADMIN], {
        errorMap: () => ({ message: 'Invalid role filter' }),
      })
      .optional(),
    // z.coerce.boolean() would turn "false" into true, so parse the literal strings
    isActive: z
      .enum(['true', 'false'], { errorMap: () => ({ message: 'isActive must be true or false' }) })
      .transform((v) => v === 'true')
      .optional(),
  })
  .strict();

/**
 * Zod schema for route param ID validation (MongoDB ObjectId)
 */
export const userIdParamSchema = z
  .object({
    id: z
      .string()
      .trim()
      .regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format'),
  })
  .strict();

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UserQueryInput = z.infer<typeof userQuerySchema>;
