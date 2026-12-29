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

const parseOrigins = (raw) =>
  (raw || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: parsePositiveInt(process.env.PORT, 5000),
  timezone: process.env.TZ || 'Africa/Addis_Ababa',
  clientUrls: parseOrigins(process.env.CLIENT_URL),

  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  mongodbDbName: (process.env.MONGODB_DB_NAME || 'adibrass_music_studio').trim(),

  jwtSecret: (process.env.JWT_SECRET || '').trim(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  cookieName: process.env.COOKIE_NAME || 'adibrass_token',
  cookieSecure:
    process.env.COOKIE_SECURE === 'true' ||
    (process.env.COOKIE_SECURE !== 'false' && process.env.NODE_ENV === 'production'),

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
