import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseOrigins = (...rawValues) => {
  const seen = new Set();
  for (const raw of rawValues) {
    if (!raw) continue;
    for (const part of String(raw).split(',')) {
      const clean = part.trim().replace(/\/+$/, '');
      if (clean) seen.add(clean);
    }
  }
  return seen.size > 0 ? Array.from(seen) : ['http://localhost:5173'];
};

const isRenderHosted = (process.env.RENDER || '').trim().toLowerCase() === 'true';
const normalizedNodeEnv = (process.env.NODE_ENV || 'development').trim().toLowerCase();
const isProd = normalizedNodeEnv === 'production';
const rawCookieSecure = (process.env.COOKIE_SECURE || '').trim().toLowerCase();
const cookieSecureVal =
  isRenderHosted ||
  rawCookieSecure === 'true' ||
  (rawCookieSecure !== 'false' && isProd);

const rawSameSite = (process.env.COOKIE_SAMESITE || '').trim().toLowerCase();
const cookieSameSite =
  rawSameSite === 'none' || rawSameSite === 'lax' || rawSameSite === 'strict'
    ? rawSameSite
    : cookieSecureVal
    ? 'none' // Required for separate Render frontend/backend HTTPS subdomains
    : 'lax';

export const env = {
  nodeEnv: normalizedNodeEnv,
  isProduction: isProd,
  port: parsePositiveInt(process.env.PORT, 5000),
  timezone: (process.env.TZ || 'Africa/Addis_Ababa').trim(),
  // Support CLIENT_URL, CORS_ORIGINS, and FRONTEND_URL seamlessly
  clientUrls: parseOrigins(
    process.env.CLIENT_URL,
    process.env.CORS_ORIGINS,
    process.env.FRONTEND_URL
  ),

  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  mongodbDbName: (process.env.MONGODB_DB_NAME || 'adibrass_music_studio').trim(),

  jwtSecret: (process.env.JWT_SECRET || '').trim(),
  jwtExpiresIn: (process.env.JWT_EXPIRES_IN || '8h').trim(),
  cookieName: (process.env.COOKIE_NAME || 'adibrass_token').trim(),
  cookieSecure: cookieSecureVal,
  cookieSameSite,

  maxLoginAttempts: parsePositiveInt(process.env.MAX_LOGIN_ATTEMPTS, 5),
  lockoutMinutes: parsePositiveInt(process.env.LOCKOUT_MINUTES, 15),
  passwordResetMinutes: parsePositiveInt(process.env.PASSWORD_RESET_MINUTES, 15),

  initialAdmin: {
    name: (process.env.INITIAL_ADMIN_NAME || '').trim(),
    username: (process.env.INITIAL_ADMIN_USERNAME || '').trim().toLowerCase(),
    email: (process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase(),
    password: process.env.INITIAL_ADMIN_PASSWORD || '',
  },
};

export function assertJwtConfigured() {
  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET must be set in backend/.env and be at least 32 characters long.'
    );
  }
}
