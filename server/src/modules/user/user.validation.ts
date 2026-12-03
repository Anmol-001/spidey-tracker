import { z } from 'zod';
import { USER_ROLES } from './user.types.js';

/**
 * Zod schema for admin updates to a user's access (PATCH /users/:id).
 * Profile fields (username/email) are intentionally not editable here.
 * "At least one field" is enforced in UserService, which answers with its own 400 message.
 */
export const updateUserSchema = z
  .object({
    role: z
      .enum([USER_ROLES.CITIZEN, USER_ROLES.RESPONDER, USER_ROLES.ADMIN], {
        error: 'Invalid user role',
      })
      .optional(),
    isActive: z.boolean({ error: 'isActive must be a boolean' }).optional(),
  })
  .strict();

/**
 * Zod schema for listing users (GET /users)
 */
export const userQuerySchema = z
  .object({
    page: z.coerce
      .number({ error: 'Page must be a valid number' })
      .int('Page must be an integer')
      .min(1, 'Page must be at least 1')
      .default(1),
    limit: z.coerce
      .number({ error: 'Limit must be a valid number' })
      .int('Limit must be an integer')
      .min(1, 'Limit must be at least 1')
      .max(100, 'Limit cannot exceed 100')
      .default(20),
    role: z
      .enum([USER_ROLES.CITIZEN, USER_ROLES.RESPONDER, USER_ROLES.ADMIN], {
        error: 'Invalid role filter',
      })
      .optional(),
    // z.coerce.boolean() would turn "false" into true, so parse the literal strings
    isActive: z
      .enum(['true', 'false'], { error: 'isActive must be true or false' })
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

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UserQueryInput = z.infer<typeof userQuerySchema>;
