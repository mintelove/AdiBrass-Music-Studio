import { env } from '../config/env.js';
import { Admin } from '../models/Admin.js';
import {
  hashPassword,
  verifyPassword,
  signAuthToken,
  getAuthCookieOptions,
  getClearCookieOptions,
  createResetToken,
  hashToken,
  verifyAuthToken,
} from '../services/authService.js';
import {
  getRuntimeSecurityPolicy,
  validatePasswordAgainstPolicy,
} from '../services/securityPolicyService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logger } from '../utils/logger.js';
import { logActivity } from '../services/auditService.js';

const INVALID_CREDENTIALS_MSG = 'Invalid username/email or password.';
const FORGOT_PASSWORD_GENERIC_MSG =
  'If an active Admin account matches that username or email, a password reset instruction has been generated. Contact your studio administrator if email delivery is not configured.';

export const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.validatedBody;
  const normalized = identifier.trim().toLowerCase();
  const policy = await getRuntimeSecurityPolicy();

  const admin = await Admin.findOne({
    $or: [{ username: normalized }, { email: normalized }],
  }).select('+passwordHash');

  if (!admin || !admin.isActive || !['admin', 'developer_admin'].includes(admin.role)) {
    await logActivity({
      req,
      actorUsername: normalized,
      action: 'login_failure',
      module: 'auth',
      result: 'Failure',
      details: 'Invalid credentials',
    });
    throw new AppError(INVALID_CREDENTIALS_MSG, 401, 'INVALID_CREDENTIALS');
  }

  if (admin.isLocked()) {
    await logActivity({
      req,
      actorId: admin._id.toString(),
      actorUsername: admin.username,
      action: 'login_failure',
      module: 'auth',
      targetId: admin._id.toString(),
      result: 'Failure',
      details: 'Attempt during temporary lockout',
    });
    throw new AppError(
      'Account is temporarily locked due to repeated failed login attempts. Please try again later.',
      423,
      'ACCOUNT_LOCKED'
    );
  }

  const isMatch = await verifyPassword(password, admin.passwordHash);
  if (!isMatch) {
    admin.failedLoginAttempts += 1;
    admin.lastFailedLoginAt = new Date();
    let lockedNow = false;
    if (admin.failedLoginAttempts >= policy.maxLoginAttempts) {
      admin.lockUntil = new Date(Date.now() + policy.lockoutMinutes * 60 * 1000);
      admin.failedLoginAttempts = 0;
      lockedNow = true;
      logger.warn('Admin account temporarily locked after repeated failed login attempts', {
        adminId: admin._id.toString(),
        lockoutMinutes: policy.lockoutMinutes,
      });
    }
    await admin.save();

    await logActivity({
      req,
      actorId: admin._id.toString(),
      actorUsername: admin.username,
      action: lockedNow ? 'account_locked' : 'login_failure',
      module: 'auth',
      targetId: admin._id.toString(),
      result: 'Failure',
      details: lockedNow
        ? `Account locked for ${policy.lockoutMinutes} minutes`
        : 'Invalid password',
    });
    throw new AppError(INVALID_CREDENTIALS_MSG, 401, 'INVALID_CREDENTIALS');
  }

  admin.failedLoginAttempts = 0;
  admin.lockUntil = null;
  admin.lastLoginAt = new Date();
  await admin.save();

  const expiresIn = `${policy.sessionDurationHours}h`;
  const maxAgeMs = policy.sessionDurationHours * 60 * 60 * 1000;
  const token = signAuthToken(admin, expiresIn);
  res.cookie(env.cookieName, token, getAuthCookieOptions(maxAgeMs));

  logger.info('Admin login succeeded', { adminId: admin._id.toString() });
  await logActivity({
    req,
    actorId: admin._id.toString(),
    actorUsername: admin.username,
    action: 'login_success',
    module: 'auth',
    targetId: admin._id.toString(),
  });

  return res.status(200).json({
    success: true,
    data: {
      admin: admin.toJSON(),
      expiresIn,
    },
  });
});

export const logout = asyncHandler(async (req, res) => {
  // Revoke active server-side token version if present
  try {
    let token = req.cookies?.[env.cookieName] || null;
    const authHeader = req.headers.authorization;
    if (!token && authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
    if (token) {
      const payload = verifyAuthToken(token);
      if (payload?.sub) {
        const admin = await Admin.findByIdAndUpdate(
          payload.sub,
          { $inc: { tokenVersion: 1 } },
          { new: true }
        );
        if (admin) {
          await logActivity({
            req,
            actorId: admin._id.toString(),
            actorUsername: admin.username,
            action: 'logout',
            module: 'auth',
            targetId: admin._id.toString(),
          });
        }
      }
    }
  } catch {
    // Still clear cookie cleanly even if token was already expired/invalid
  }

  res.clearCookie(env.cookieName, getClearCookieOptions());
  return res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      admin: req.admin.toJSON(),
    },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, username, email } = req.validatedBody;
  const admin = req.admin;

  const existing = await Admin.findOne({
    _id: { $ne: admin._id },
    $or: [{ username }, { email }],
  });

  if (existing) {
    // Never reveal hidden developer account existence to default admin
    const isHiddenConflict = Boolean(existing.isHidden) && req.admin.role !== 'developer_admin';
    if (isHiddenConflict) {
      throw new AppError(
        'That username or email is reserved and cannot be used.',
        409,
        'RESERVED_VALUE'
      );
    }
    const conflictField = existing.username === username ? 'username' : 'email';
    throw new AppError(
      `That ${conflictField} is already assigned to another account.`,
      409,
      'DUPLICATE_VALUE'
    );
  }

  admin.name = name;
  admin.username = username;
  admin.email = email;
  await admin.save();

  await logActivity({
    req,
    actorId: admin._id.toString(),
    actorUsername: admin.username,
    action: 'profile_updated',
    module: 'auth',
    targetId: admin._id.toString(),
  });

  return res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    data: {
      admin: admin.toJSON(),
    },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.validatedBody;
  const policy = await getRuntimeSecurityPolicy();

  const policyErr = validatePasswordAgainstPolicy(newPassword, policy.minPasswordLength);
  if (policyErr) {
    throw new AppError(policyErr, 400, 'WEAK_PASSWORD');
  }

  const admin = await Admin.findById(req.admin._id).select('+passwordHash');
  if (!admin) {
    throw new AppError('Account not found.', 404, 'NOT_FOUND');
  }

  const isCurrentValid = await verifyPassword(currentPassword, admin.passwordHash);
  if (!isCurrentValid) {
    await logActivity({
      req,
      actorId: admin._id.toString(),
      actorUsername: admin.username,
      action: 'password_change_failed',
      module: 'auth',
      targetId: admin._id.toString(),
      result: 'Failure',
      details: 'Incorrect current password',
    });
    throw new AppError('Current password is incorrect.', 400, 'INVALID_CURRENT_PASSWORD');
  }

  admin.passwordHash = await hashPassword(newPassword);
  admin.passwordChangedAt = new Date();
  admin.tokenVersion = (admin.tokenVersion || 0) + 1;
  admin.failedLoginAttempts = 0;
  admin.lockUntil = null;
  admin.resetTokenHash = null;
  admin.resetTokenExpiresAt = null;
  await admin.save();

  // Require re-login after security-sensitive password change
  res.clearCookie(env.cookieName, getClearCookieOptions());

  logger.info('Admin password changed; all previous sessions revoked', {
    adminId: admin._id.toString(),
  });
  await logActivity({
    req,
    actorId: admin._id.toString(),
    actorUsername: admin.username,
    action: 'password_changed',
    module: 'auth',
    targetId: admin._id.toString(),
    details: 'Password changed; sessions revoked and re-login required',
  });

  return res.status(200).json({
    success: true,
    requireRelogin: true,
    message: 'Password updated successfully. Please sign in again with your new password.',
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { identifier } = req.validatedBody;
  const normalized = identifier.trim().toLowerCase();

  // Never generate reset tokens for hidden protected developer accounts via public forgot-password
  const admin = await Admin.findOne({
    $or: [{ username: normalized }, { email: normalized }],
    isActive: true,
    isHidden: { $ne: true },
  }).select('+resetTokenHash +resetTokenExpiresAt');

  if (admin) {
    const { rawToken, tokenHash, expiresAt } = createResetToken();
    admin.resetTokenHash = tokenHash;
    admin.resetTokenExpiresAt = expiresAt;
    await admin.save();

    await logActivity({
      req,
      actorId: admin._id.toString(),
      actorUsername: admin.username,
      action: 'password_reset_requested',
      module: 'auth',
      targetId: admin._id.toString(),
    });

    if (!env.isProduction) {
      logger.warn('[DEV ONLY] Password reset token created (configure SMTP before production)', {
        adminId: admin._id.toString(),
        tokenLength: rawToken.length,
      });
    }
  }

  return res.status(200).json({
    success: true,
    message: FORGOT_PASSWORD_GENERIC_MSG,
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.validatedBody;
  const policy = await getRuntimeSecurityPolicy();

  const policyErr = validatePasswordAgainstPolicy(newPassword, policy.minPasswordLength);
  if (policyErr) {
    throw new AppError(policyErr, 400, 'WEAK_PASSWORD');
  }

  const tokenHash = hashToken(token);
  const admin = await Admin.findOne({
    resetTokenHash: tokenHash,
    resetTokenExpiresAt: { $gt: new Date() },
    isActive: true,
  }).select('+passwordHash +resetTokenHash +resetTokenExpiresAt');

  if (!admin) {
    throw new AppError(
      'This password reset token is invalid or has expired.',
      400,
      'INVALID_RESET_TOKEN'
    );
  }

  admin.passwordHash = await hashPassword(newPassword);
  admin.passwordChangedAt = new Date();
  admin.tokenVersion = (admin.tokenVersion || 0) + 1;
  admin.resetTokenHash = null;
  admin.resetTokenExpiresAt = null;
  admin.failedLoginAttempts = 0;
  admin.lockUntil = null;
  await admin.save();

  res.clearCookie(env.cookieName, getClearCookieOptions());
  await logActivity({
    req,
    actorId: admin._id.toString(),
    actorUsername: admin.username,
    action: 'password_reset_completed',
    module: 'auth',
    targetId: admin._id.toString(),
  });

  return res.status(200).json({
    success: true,
    message: 'Password has been reset. Please sign in with your new password.',
  });
});
