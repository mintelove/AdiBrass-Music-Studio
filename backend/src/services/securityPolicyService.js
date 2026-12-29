import { StudioSettings } from '../models/StudioSettings.js';
import { env } from '../config/env.js';

export function clampPolicy(raw = {}) {
  const num = (v, fallback, min, max) => {
    const parsed = Number(v);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  };

  return {
    sessionDurationHours: num(raw.sessionDurationHours, 8, 1, 72),
    maxLoginAttempts: num(raw.maxLoginAttempts, env.maxLoginAttempts, 3, 20),
    lockoutMinutes: num(raw.lockoutMinutes, env.lockoutMinutes, 5, 120),
    minPasswordLength: num(raw.minPasswordLength, 8, 8, 64),
  };
}

export async function getRuntimeSecurityPolicy() {
  try {
    const settings = await StudioSettings.findOne({ key: 'global' })
      .select('securitySettings')
      .lean();
    return clampPolicy(settings?.securitySettings || {});
  } catch {
    return clampPolicy({});
  }
}

export function validatePasswordAgainstPolicy(password, minLength = 8) {
  if (typeof password !== 'string' || password.length < minLength) {
    return `Password must be at least ${minLength} characters long.`;
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must contain at least one lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must contain at least one number.';
  }
  return null;
}
