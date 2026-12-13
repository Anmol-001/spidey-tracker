import { z } from 'zod';

// Mirrors server/src/modules/auth/auth.validation.ts so users get instant feedback;
// the server remains the source of truth.
const USERNAME_REGEX = /^[a-zA-Z0-9_-]+$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

const email = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .pipe(z.email('Enter a valid email address'));

const username = z
  .string()
  .trim()
  .min(3, 'Username must be at least 3 characters long')
  .max(30, 'Username cannot exceed 30 characters')
  .regex(USERNAME_REGEX, 'Use only letters, numbers, underscores and hyphens');

const password = z
  .string()
  .regex(
    PASSWORD_REGEX,
    'At least 8 characters with an uppercase letter, a lowercase letter, a number and one of @$!%*?&',
  );

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z
  .object({
    username,
    email,
    password,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const profileSchema = z
  .object({
    username,
    email,
    /** Left empty to keep the current password */
    newPassword: z.union([z.literal(''), password]),
    confirmPassword: z.string(),
    currentPassword: z.string().min(1, 'Enter your current password to save changes'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type ProfileFormValues = z.infer<typeof profileSchema>;
export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
