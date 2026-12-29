import fs from 'fs';
import mongoose from 'mongoose';
import { ActivityLog } from '../models/ActivityLog.js';
import { FinancialAuditLog } from '../models/FinancialAuditLog.js';
import { BackupRecord } from '../models/BackupRecord.js';
import { ReminderEvent } from '../models/ReminderEvent.js';
import { DeviceToken } from '../models/DeviceToken.js';
import { getDatabaseStatus } from '../config/database.js';
import { env } from '../config/env.js';
import { getFcmStatus } from '../services/firebaseService.js';
import { logActivity } from '../services/auditService.js';
import { verifyPassword } from '../services/authService.js';
import { getRuntimeSecurityPolicy } from '../services/securityPolicyService.js';
import { Admin } from '../models/Admin.js';
import {
  createDatabaseBackup,
  deleteBackupFileIfPresent,
  getBackupSubsystemStatus,
  resetBusinessDatabase,
  resolveSafeBackupPath,
  restoreFromBackupRecord,
} from '../services/backupService.js';
import { buildAddisAbabaDateTime, isValidDateStr } from '../utils/dateTime.js';
import { escapeRegex } from '../utils/phone.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function getHiddenAdminUsernames() {
  const hidden = await Admin.find({ isHidden: true }).select('username').lean();
  return hidden.map((h) => String(h.username || '').toLowerCase()).filter(Boolean);
}

export const getSecurityOverview = asyncHandler(async (req, res) => {
  const isDev = req.admin?.role === 'developer_admin';
  const admin = await Admin.findById(req.admin._id);
  const policy = await getRuntimeSecurityPolicy();
  const visibleAdminFilter = isDev ? {} : { isHidden: { $ne: true } };
  const totalAdminAccounts = await Admin.countDocuments(visibleAdminFilter);
  const hiddenUsernames = isDev ? [] : await getHiddenAdminUsernames();

  const eventFilter = {
    module: { $in: ['auth', 'settings', 'backup', 'restore'] },
  };
  if (hiddenUsernames.length > 0) {
    eventFilter.actorUsername = { $nin: hiddenUsernames };
  }

  const recentEvents = await ActivityLog.find(eventFilter)
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  const failedFilter = {
    module: 'auth',
    action: { $in: ['login_failure', 'account_locked'] },
    createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
  };
  if (hiddenUsernames.length > 0) {
    failedFilter.actorUsername = { $nin: hiddenUsernames };
  }
  const failedLogins24h = await ActivityLog.countDocuments(failedFilter);

  return res.status(200).json({
    success: true,
    data: {
      account: {
        username: admin.username,
        name: admin.name,
        email: admin.email,
        isActive: admin.isActive,
        singleAdminEnforced: totalAdminAccounts === 1,
        totalAccounts: totalAdminAccounts,
        lastLoginAt: admin.lastLoginAt,
        lastFailedLoginAt: admin.lastFailedLoginAt,
        passwordChangedAt: admin.passwordChangedAt,
        failedLoginAttempts: admin.failedLoginAttempts || 0,
        isLocked: admin.isLocked(),
        lockUntil: admin.lockUntil,
      },
      policy,
      failedLogins24h,
      recentEvents: recentEvents.map((e) => ({
        id: e._id.toString(),
        actorUsername: e.actorUsername,
        action: e.action,
        module: e.module,
        targetId: e.targetId,
        result: e.result,
        details: e.details,
        ipAddress: e.ipAddress,
        createdAt: e.createdAt,
      })),
    },
  });
});

export const getSystemHealth = asyncHandler(async (_req, res) => {
  const dbStatus = getDatabaseStatus();
  let dbPingMs = null;
  if (dbStatus.connected && mongoose.connection.db) {
    const start = Date.now();
    try {
      await mongoose.connection.db.admin().ping();
      dbPingMs = Date.now() - start;
    } catch {
      dbPingMs = null;
    }
  }

  let pendingReminders = 0;
  let activeDevices = 0;
  if (dbStatus.connected) {
    [pendingReminders, activeDevices] = await Promise.all([
      ReminderEvent.countDocuments({ status: 'Pending' }),
      DeviceToken.countDocuments({ isActive: true }),
    ]);
  }

  const fcm = getFcmStatus();
  const backup = getBackupSubsystemStatus();

  return res.status(200).json({
    success: true,
    data: {
      api: { status: 'healthy', version: '1.0.0', uptimeSeconds: Math.floor(process.uptime()) },
      database: {
        connected: dbStatus.connected,
        state: dbStatus.state,
        pingMs: dbPingMs,
        databaseName: dbStatus.database,
      },
      timezone: env.timezone,
      notifications: {
        fcmConfigured: fcm.configured,
        activeDevices,
        pendingReminders,
      },
      backup: {
        writable: backup.writable,
        archiveCount: backup.fileCount,
        mode: backup.mode,
      },
      checkedAt: new Date().toISOString(),
    },
  });
});

export const listActivityLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const moduleFilter = String(req.query.module || '').trim();
  const resultFilter = String(req.query.result || '').trim();
  const q = String(req.query.search || req.query.q || '').trim();

  const dateCond = {};
  if (req.query.fromDate && isValidDateStr(req.query.fromDate)) {
    dateCond.$gte = buildAddisAbabaDateTime(req.query.fromDate, '00:00');
  }
  if (req.query.toDate && isValidDateStr(req.query.toDate)) {
    dateCond.$lte = buildAddisAbabaDateTime(req.query.toDate, '23:59');
  }
  const hasDate = Object.keys(dateCond).length > 0;

  const includeActivity = !moduleFilter || moduleFilter !== 'finance';
  const includeFinance = !moduleFilter || moduleFilter === 'finance';

  let actRows = [];
  let finRows = [];

  if (includeActivity) {
    const f = {};
    if (moduleFilter) f.module = moduleFilter;
    if (resultFilter && ['Success', 'Failure'].includes(resultFilter)) f.result = resultFilter;
    if (hasDate) f.createdAt = dateCond;
    if (req.admin?.role !== 'developer_admin') {
      const hiddenUsernames = await getHiddenAdminUsernames();
      if (hiddenUsernames.length > 0) {
        f.actorUsername = { $nin: hiddenUsernames };
      }
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      f.$or = [{ actorUsername: rx }, { action: rx }, { targetId: rx }, { details: rx }];
    }
    actRows = await ActivityLog.find(f).sort({ createdAt: -1 }).limit(300).lean();
  }

  if (includeFinance && resultFilter !== 'Failure') {
    const ff = {};
    if (hasDate) ff.createdAt = dateCond;
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      ff.$or = [{ performedBy: rx }, { action: rx }, { entityId: rx }, { reason: rx }];
    }
    finRows = await FinancialAuditLog.find(ff).sort({ createdAt: -1 }).limit(300).lean();
  }

  const merged = [
    ...actRows.map((a) => ({
      id: a._id.toString(),
      source: 'activity',
      actorUsername: a.actorUsername,
      action: a.action,
      module: a.module,
      targetId: a.targetId,
      result: a.result,
      details: a.details,
      changes: a.changes,
      ipAddress: a.ipAddress,
      requestId: a.requestId,
      createdAt: a.createdAt,
    })),
    ...finRows.map((f) => ({
      id: `fin-${f._id.toString()}`,
      source: 'financial_audit',
      actorUsername: f.performedBy,
      action: f.action,
      module: 'finance',
      targetId: f.entityId,
      result: 'Success',
      details: f.reason || (f.amount !== null ? `Amount: ${f.amount} ETB` : ''),
      changes: { previousState: f.previousState, newState: f.newState },
      ipAddress: null,
      requestId: null,
      createdAt: f.createdAt,
    })),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const total = merged.length;
  const start = (page - 1) * limit;
  const items = merged.slice(start, start + limit);

  return res.status(200).json({
    success: true,
    data: {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const listBackups = asyncHandler(async (_req, res) => {
  const items = await BackupRecord.find({}).sort({ createdAt: -1 }).limit(50);
  return res.status(200).json({
    success: true,
    data: { items: items.map((b) => b.toJSON()) },
  });
});

export const triggerManualBackup = asyncHandler(async (req, res) => {
  const record = await createDatabaseBackup({
    type: 'manual',
    createdBy: req.admin?.username || 'admin',
  });

  await logActivity({
    req,
    action: 'backup_created',
    module: 'backup',
    targetId: record.backupId,
    changes: { sizeBytes: record.sizeBytes, collections: record.collections.length },
    details: `Manual backup ${record.backupId} created`,
  });

  return res.status(201).json({
    success: true,
    message: `Backup ${record.backupId} created successfully.`,
    data: { backup: record.toJSON() },
  });
});

export const downloadBackup = asyncHandler(async (req, res) => {
  const backupId = String(req.params.backupId || '').trim().toUpperCase();
  const record = await BackupRecord.findOne({ backupId });
  if (!record) {
    throw new AppError('Backup record not found.', 404, 'BACKUP_NOT_FOUND');
  }

  let fullPath;
  try {
    fullPath = resolveSafeBackupPath(record.fileName);
  } catch {
    throw new AppError('Invalid backup archive path.', 400, 'INVALID_BACKUP');
  }

  if (!fs.existsSync(fullPath)) {
    throw new AppError('Backup archive file is missing on server.', 404, 'BACKUP_FILE_MISSING');
  }

  await logActivity({
    req,
    action: 'backup_downloaded',
    module: 'backup',
    targetId: record.backupId,
  });

  res.setHeader('Content-Type', 'application/gzip');
  res.setHeader('Content-Disposition', `attachment; filename="${record.fileName}"`);
  return fs.createReadStream(fullPath).pipe(res);
});

export const deleteBackup = asyncHandler(async (req, res) => {
  const backupId = String(req.params.backupId || '').trim().toUpperCase();
  const record = await BackupRecord.findOne({ backupId });
  if (!record) {
    throw new AppError('Backup record not found.', 404, 'BACKUP_NOT_FOUND');
  }

  deleteBackupFileIfPresent(record.fileName);
  await BackupRecord.deleteOne({ _id: record._id });

  await logActivity({
    req,
    action: 'backup_deleted',
    module: 'backup',
    targetId: backupId,
  });

  return res.status(200).json({
    success: true,
    message: `Backup ${backupId} deleted.`,
  });
});

export const restoreBackup = asyncHandler(async (req, res) => {
  const backupId = String(req.params.backupId || '').trim().toUpperCase();
  const record = await BackupRecord.findOne({ backupId });
  if (!record) {
    throw new AppError('Backup record not found.', 404, 'BACKUP_NOT_FOUND');
  }

  await logActivity({
    req,
    action: 'restore_initiated',
    module: 'restore',
    targetId: backupId,
  });

  try {
    const result = await restoreFromBackupRecord(record, req.admin?.username || 'admin');
    await logActivity({
      req,
      action: 'restore_completed',
      module: 'restore',
      targetId: backupId,
      changes: result,
      details: `Restored from ${backupId}; pre-restore backup: ${result.preRestoreBackupId}`,
    });

    return res.status(200).json({
      success: true,
      message: `Database restored from ${backupId}. Safety snapshot: ${result.preRestoreBackupId}.`,
      data: result,
    });
  } catch (err) {
    await logActivity({
      req,
      action: 'restore_failed',
      module: 'restore',
      targetId: backupId,
      result: 'Failure',
      details: err.message,
    });
    throw new AppError(`Restore failed: ${err.message}`, 400, 'RESTORE_FAILED');
  }
});

/**
 * Permanently clears all business data collections while strictly preserving
 * Admin accounts, essential settings, schemas, indexes, backup archives, and audit logs.
 * Requires authenticated Admin + matching double password confirmation + explicit phrase.
 */
export const resetDatabase = asyncHandler(async (req, res) => {
  const { currentPassword, confirmPassword, confirmation } = req.body;

  if (!req.admin || !['admin', 'developer_admin'].includes(req.admin.role)) {
    await logActivity({
      req,
      action: 'database_reset_denied',
      module: 'system',
      result: 'Failure',
      details: 'Unauthorized role attempted database reset.',
    });
    throw new AppError('Administrator permission is required.', 403, 'FORBIDDEN');
  }

  if (confirmation !== 'RESET ENTIRE DATABASE') {
    await logActivity({
      req,
      action: 'database_reset_failed',
      module: 'system',
      result: 'Failure',
      details: 'Invalid confirmation phrase supplied.',
    });
    throw new AppError('Type RESET ENTIRE DATABASE to confirm.', 400, 'INVALID_CONFIRMATION');
  }

  if (!currentPassword || !confirmPassword || currentPassword !== confirmPassword) {
    await logActivity({
      req,
      action: 'database_reset_failed',
      module: 'system',
      result: 'Failure',
      details: 'Password confirmation mismatch.',
    });
    throw new AppError(
      'Password confirmation does not match the current password.',
      400,
      'PASSWORD_MISMATCH'
    );
  }

  const admin = await Admin.findById(req.admin._id).select('+passwordHash');
  if (!admin || !admin.isActive) {
    throw new AppError('Active administrator account not found.', 401, 'UNAUTHORIZED');
  }

  const passwordValid = await verifyPassword(currentPassword, admin.passwordHash);
  if (!passwordValid) {
    await logActivity({
      req,
      action: 'database_reset_failed',
      module: 'system',
      result: 'Failure',
      details: 'Incorrect administrator password provided.',
    });
    throw new AppError('Incorrect administrator password.', 401, 'INVALID_PASSWORD');
  }

  await logActivity({
    req,
    action: 'database_reset_initiated',
    module: 'system',
    details: 'Authorized administrator initiated full business database reset.',
  });

  try {
    const result = await resetBusinessDatabase({ performedBy: admin.username });
    const actualPreservedAdmins = await Admin.countDocuments({});
    const visiblePreservedAdmins =
      admin.role === 'developer_admin'
        ? actualPreservedAdmins
        : await Admin.countDocuments({ isHidden: { $ne: true } });

    await logActivity({
      req,
      action: 'database_reset_completed',
      module: 'system',
      targetId: result.preResetBackupId || null,
      changes: {
        totalDeleted: result.totalDeleted,
        deletedCounts: result.deletedCounts,
        resetCounters: result.resetCounters,
      },
      details: `Cleared ${result.totalDeleted} business records; snapshot: ${result.preResetBackupId || 'none'}.`,
    });

    return res.status(200).json({
      success: true,
      message: `Database reset complete. ${result.totalDeleted} business records removed. Safety snapshot: ${result.preResetBackupId}.`,
      data: {
        ...result,
        preservedAdminCount: visiblePreservedAdmins,
      },
    });
  } catch (err) {
    await logActivity({
      req,
      action: 'database_reset_failed',
      module: 'system',
      result: 'Failure',
      details: err.message,
    });
    const status = err.statusCode === 409 ? 409 : err.statusCode === 503 ? 503 : 500;
    const code = status === 409 ? 'RESET_IN_PROGRESS' : 'RESET_FAILED';
    throw new AppError(`Database reset aborted: ${err.message}`, status, code);
  }
});
