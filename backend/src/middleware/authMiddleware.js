import { env } from '../config/env.js';
import { ensureDatabaseConnected } from '../config/database.js';
import { Admin } from '../models/Admin.js';
import { verifyAuthToken } from '../services/authService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const requireDatabase = asyncHandler(async (_req, _res, next) => {
  const ready = await ensureDatabaseConnected({ timeoutMs: 8500 });
  if (!ready) {
    throw new AppError(
      'Database connection is currently unavailable. Please try again in a moment.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }
  return next();
});

export function isDeveloperAdmin(admin) {
  return Boolean(admin && admin.role === 'developer_admin');
}

export function isAuthorizedAdmin(admin) {
  return Boolean(admin && (admin.role === 'admin' || admin.role === 'developer_admin'));
}

export const requireDeveloperAdmin = asyncHandler(async (req, _res, next) => {
  if (!isDeveloperAdmin(req.admin)) {
    throw new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN');
  }
  return next();
});

export const requireAuth = asyncHandler(async (req, _res, next) => {
  let token = req.cookies?.[env.cookieName] || null;
  const authHeader = req.headers.authorization;
  if (!token && authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  }

  if (!token) {
    throw new AppError('Authentication required.', 401, 'UNAUTHENTICATED');
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    throw new AppError('Your session has expired or is invalid. Please sign in again.', 401, 'INVALID_SESSION');
  }

  const ready = await ensureDatabaseConnected({ timeoutMs: 8500 });
  if (!ready) {
    throw new AppError(
      'Database connection is currently unavailable. Please try again in a moment.',
      503,
      'DATABASE_UNAVAILABLE'
    );
  }

  const admin = await Admin.findById(payload.sub);
  if (!admin || !admin.isActive || !isAuthorizedAdmin(admin)) {
    throw new AppError('Your session is no longer valid. Please sign in again.', 401, 'INVALID_SESSION');
  }

  // Enforce server-side token revocation on logout / password change / reset
  if (typeof payload.tv === 'number' && payload.tv !== (admin.tokenVersion || 0)) {
    throw new AppError('Your session was revoked. Please sign in again.', 401, 'SESSION_REVOKED');
  }

  if (admin.changedPasswordAfter(payload.iat)) {
    throw new AppError('Password was recently changed. Please sign in again.', 401, 'SESSION_REVOKED');
  }

  req.admin = admin;
  next();
});
