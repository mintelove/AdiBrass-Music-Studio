import { ActivityLog } from '../models/ActivityLog.js';
import { logger } from '../utils/logger.js';

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|cookie|authorization|privatekey|private_key|uri|connectionstring|serviceaccount/i;

export function sanitizeAuditPayload(value, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeAuditPayload(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        clean[k] = '[REDACTED]';
      } else {
        clean[k] = sanitizeAuditPayload(v, depth + 1);
      }
    }
    return clean;
  }
  if (typeof value === 'string' && value.length > 400) {
    return `${value.slice(0, 400)}...`;
  }
  return value;
}

export async function logActivity({
  req = null,
  actorId = null,
  actorUsername = null,
  action,
  module,
  targetId = null,
  changes = null,
  result = 'Success',
  details = '',
}) {
  try {
    const resolvedActorId = actorId || req?.admin?._id?.toString() || null;
    const resolvedUsername = actorUsername || req?.admin?.username || 'system';
    const requestId = req?.headers?.['x-request-id'] || null;
    const ipAddress =
      (req?.headers?.['x-forwarded-for'] || '').toString().split(',')[0].trim() ||
      req?.socket?.remoteAddress ||
      null;

    await ActivityLog.create({
      actorId: resolvedActorId,
      actorUsername: resolvedUsername,
      action,
      module,
      targetId: targetId ? String(targetId) : null,
      changes: changes ? sanitizeAuditPayload(changes) : null,
      requestId: requestId ? String(requestId).slice(0, 80) : null,
      ipAddress: ipAddress ? String(ipAddress).slice(0, 64) : null,
      result,
      details: String(details || '').slice(0, 500),
    });
  } catch (err) {
    logger.warn('Failed to write audit log entry', { action, module, reason: err.message });
  }
}
