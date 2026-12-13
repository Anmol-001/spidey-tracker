import { z } from 'zod';
import { requiredError } from '../../shared/utils/validation.util.js';

/**
 * Username regex: alphanumeric, underscores, hyphens (character set only)
 */
const USERNAME_REGEX = /^[a-zA-Z0-9_-]+$/;

/**
 * Password complexity regex: minimum 8 characters, at least 1 uppercase, 1 lowercase, 1 number, 1 special character
 */
const PASSWORD_COMPLEXITY_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

/**
 * Email normalized (trimmed, lower-cased) before its format is checked
 */
export const emailSchema = z
  .string(requiredError('Email is required'))
  .trim()
  .toLowerCase()
  .pipe(z.email('Invalid email address format'));

export const usernameSchema = z
  .string(requiredError('Username is required'))
  .trim()
  .min(3, 'Username must be at least 3 characters long')
  .max(30, 'Username cannot exceed 30 characters')
  .regex(
    USERNAME_REGEX,
    'Username can only contain alphanumeric characters, underscores, and hyphens',
  );

export const passwordSchema = z
  .string(requiredError('Password is required'))
  .min(8, 'Password must be at least 8 characters long')
  .regex(
    PASSWORD_COMPLEXITY_REGEX,
    'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
  );

/**
 * Validation schema for user registration request body
 */
export const registerSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
});

/**
 * Validation schema for user login request body
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string(requiredError('Password is required')).trim().min(1, 'Password is required'),
});
