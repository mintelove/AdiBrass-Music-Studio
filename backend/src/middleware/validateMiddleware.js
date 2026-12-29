import { z } from 'zod';
import { AppError } from '../utils/AppError.js';

const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password must be at most 128 characters long.')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.');

export const loginSchema = z.object({
  identifier: z
    .string({ required_error: 'Username or email is required.' })
    .trim()
    .min(1, 'Username or email is required.')
    .max(120, 'Username or email is too long.'),
  password: z
    .string({ required_error: 'Password is required.' })
    .min(1, 'Password is required.')
    .max(128, 'Password is too long.'),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(80, 'Name must be at most 80 characters.'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters.')
    .max(40, 'Username must be at most 40 characters.')
    .regex(/^[a-z0-9._-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens.'),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address.').max(120),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.').max(128),
    newPassword: strongPassword,
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New password and confirmation do not match.',
    path: ['confirmPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password.',
    path: ['newPassword'],
  });

export const forgotPasswordSchema = z.object({
  identifier: z
    .string({ required_error: 'Username or email is required.' })
    .trim()
    .min(1, 'Username or email is required.')
    .max(120),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(32, 'Invalid reset token.').max(256),
    newPassword: strongPassword,
    confirmPassword: z.string().min(1, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New password and confirmation do not match.',
    path: ['confirmPassword'],
  });

export function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const err = new AppError(
        firstIssue?.message || 'Invalid request input.',
        400,
        'VALIDATION_ERROR'
      );
      err.details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(err);
    }
    req.validatedBody = result.data;
    return next();
  };
}
