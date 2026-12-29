import rateLimit from 'express-rate-limit';

const rateLimitMessage = (message) => ({
  success: false,
  error: {
    code: 'RATE_LIMITED',
    message,
  },
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitMessage('Too many requests. Please wait a few minutes and try again.'),
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitMessage(
    'Too many failed login attempts. Please wait 15 minutes before trying again.'
  ),
});

export const passwordRecoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: rateLimitMessage(
    'Too many password reset requests. Please wait 15 minutes and try again.'
  ),
});
