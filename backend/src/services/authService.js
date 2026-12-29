import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env, assertJwtConfigured } from '../config/env.js';

const BCRYPT_SALT_ROUNDS = 12;

export async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
}

export async function verifyPassword(plainPassword, passwordHash) {
  if (!plainPassword || !passwordHash) return false;
  return bcrypt.compare(plainPassword, passwordHash);
}

export function signAuthToken(admin, expiresInOverride = null) {
  assertJwtConfigured();
  const expiresIn = expiresInOverride || env.jwtExpiresIn;
  return jwt.sign(
    {
      sub: admin._id.toString(),
      role: 'admin',
      tv: admin.tokenVersion || 0,
    },
    env.jwtSecret,
    {
      expiresIn,
      issuer: 'adibrass-music-studio',
      audience: 'adibrass-admin',
    }
  );
}

export function verifyAuthToken(token) {
  assertJwtConfigured();
  return jwt.verify(token, env.jwtSecret, {
    issuer: 'adibrass-music-studio',
    audience: 'adibrass-admin',
  });
}

export function parseDurationToMs(duration) {
  const match = /^(\d+)([smhd])$/.exec(String(duration).trim());
  if (!match) return 8 * 60 * 60 * 1000;
  const amount = Number.parseInt(match[1], 10);
  const unitMap = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * unitMap[match[2]];
}

export function getAuthCookieOptions(maxAgeOverrideMs = null) {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.isProduction ? 'strict' : 'lax',
    path: '/',
    maxAge: maxAgeOverrideMs || parseDurationToMs(env.jwtExpiresIn),
  };
}

export function getClearCookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.isProduction ? 'strict' : 'lax',
    path: '/',
  };
}

export function createResetToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + env.passwordResetMinutes * 60 * 1000);
  return { rawToken, tokenHash, expiresAt };
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}
