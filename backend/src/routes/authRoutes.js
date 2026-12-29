import { Router } from 'express';
import {
  login,
  logout,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
} from '../controllers/authController.js';
import { requireAuth, requireDatabase } from '../middleware/authMiddleware.js';
import {
  loginLimiter,
  passwordRecoveryLimiter,
} from '../middleware/rateLimitMiddleware.js';
import {
  validate,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../middleware/validateMiddleware.js';

const router = Router();

router.post('/login', loginLimiter, requireDatabase, validate(loginSchema), login);
router.post('/logout', logout);
router.post(
  '/forgot-password',
  passwordRecoveryLimiter,
  requireDatabase,
  validate(forgotPasswordSchema),
  forgotPassword
);
router.post(
  '/reset-password',
  passwordRecoveryLimiter,
  requireDatabase,
  validate(resetPasswordSchema),
  resetPassword
);

router.get('/me', requireAuth, getMe);
router.patch('/profile', requireAuth, validate(updateProfileSchema), updateProfile);
router.post(
  '/change-password',
  requireAuth,
  validate(changePasswordSchema),
  changePassword
);

export default router;
