import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import { BackupRecord } from '../models/BackupRecord.js';
import { getNextSequenceId } from '../utils/idGenerator.js';
import { logger } from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Stored strictly OUTSIDE publicly served frontend directories
const BACKUP_DIR = path.resolve(__dirname, '../../storage/backups');
const SAFE_FILENAME_RX = /^adibrass-backup-[a-zA-Z0-9_-]+\.json\.gz$/;

// Application collections included in backups (credentials & secrets excluded!)
const BACKUP_COLLECTIONS = [
  'artists',
  'music_genres',
  'music_projects',
  'appointments',
  'studio_settings',
  'notifications',
  'reminder_events',
  'payments',
  'refunds',
  'expense_categories',
  'expenses',
  'financial_audit_logs',
  'activity_logs',
  'counters',
];

export function ensureBackupDir() {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
  return BACKUP_DIR;
}

export function isValidBackupFileName(fileName) {
  return typeof fileName === 'string' && SAFE_FILENAME_RX.test(fileName);
}

/**
 * Strictly resolves a backup file path inside BACKUP_DIR to prevent path traversal.
 */
export function resolveSafeBackupPath(fileName) {
  if (!isValidBackupFileName(fileName)) {
    throw new Error('Invalid backup filename format.');
  }
  const base = path.basename(fileName);
  const full = path.resolve(BACKUP_DIR, base);
  if (!full.startsWith(BACKUP_DIR + path.sep)) {
    throw new Error('Backup path traversal blocked.');
  }
  return full;
}

export function computeSha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function validateBackupManifest(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Backup payload is not a valid JSON object.' };
  }
  if (parsed.app !== 'adibrass-music-studio' || !parsed.version || !parsed.createdAt) {
    return { valid: false, error: 'Missing required Adibrass backup manifest metadata.' };
  }
  if (!parsed.data || typeof parsed.data !== 'object') {
    return { valid: false, error: 'Backup payload missing collection data object.' };
  }
  for (const col of Object.keys(parsed.data)) {
    if (!BACKUP_COLLECTIONS.includes(col)) {
      return { valid: false, error: `Unexpected collection in backup: ${col}` };
    }
    if (!Array.isArray(parsed.data[col])) {
      return { valid: false, error: `Collection "${col}" is not an array.` };
    }
  }
  return { valid: true, error: null };
}

export function getBackupSubsystemStatus() {
  try {
    ensureBackupDir();
    fs.accessSync(BACKUP_DIR, fs.constants.W_OK | fs.constants.R_OK);
    const files = fs.readdirSync(BACKUP_DIR).filter(isValidBackupFileName);
    return { writable: true, fileCount: files.length, mode: 'json_gzip_archive' };
  } catch {
    return { writable: false, fileCount: 0, mode: 'json_gzip_archive' };
  }
}

export async function createDatabaseBackup({ type = 'manual', createdBy = 'admin' } = {}) {
  ensureBackupDir();
  const backupId = await getNextSequenceId('backup', 'ADS-BKP', 4);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `adibrass-backup-${backupId.toLowerCase()}-${stamp}.json.gz`;
  const targetPath = resolveSafeBackupPath(fileName);

  const db = mongoose.connection.db;
  const data = {};
  const documentCounts = {};
  const collections = [];

  for (const name of BACKUP_COLLECTIONS) {
    try {
      const exists = await db.listCollections({ name }).hasNext();
      if (!exists) continue;
      const docs = await db.collection(name).find({}).toArray();
      data[name] = docs;
      documentCounts[name] = docs.length;
      collections.push(name);
    } catch (err) {
      logger.warn(`Skipping collection "${name}" during backup`, { reason: err.message });
    }
  }

  const payload = {
    app: 'adibrass-music-studio',
    version: '1.0.0',
    format: 'mongo-json-gzip',
    backupId,
    createdAt: new Date().toISOString(),
    createdBy,
    note: 'Credentials, .env files, Firebase private keys, and Admin password hashes are excluded.',
    collections,
    documentCounts,
    data,
  };

  const jsonBuffer = Buffer.from(JSON.stringify(payload), 'utf8');
  const gzBuffer = zlib.gzipSync(jsonBuffer);
  const checksumSha256 = computeSha256(gzBuffer);

  // Atomic temp-file write -> rename
  const tempPath = `${targetPath}.tmp`;
  fs.writeFileSync(tempPath, gzBuffer);
  fs.renameSync(tempPath, targetPath);

  const record = await BackupRecord.create({
    backupId,
    fileName,
    type,
    status: 'Completed',
    sizeBytes: gzBuffer.length,
    checksumSha256,
    collections,
    documentCounts,
    createdBy,
  });

  return record;
}

export async function verifyAndLoadBackup(backupRecord) {
  const fullPath = resolveSafeBackupPath(backupRecord.fileName);
  if (!fs.existsSync(fullPath)) {
    throw new Error('Backup file is missing from server storage.');
  }
  const gzBuffer = fs.readFileSync(fullPath);
  const actualHash = computeSha256(gzBuffer);
  if (backupRecord.checksumSha256 && actualHash !== backupRecord.checksumSha256) {
    throw new Error('Backup integrity verification failed (SHA-256 checksum mismatch).');
  }
  const raw = zlib.gunzipSync(gzBuffer).toString('utf8');
  const parsed = JSON.parse(raw);
  const check = validateBackupManifest(parsed);
  if (!check.valid) {
    throw new Error(check.error);
  }
  return parsed;
}

export async function restoreFromBackupRecord(backupRecord, performedBy = 'admin') {
  const parsed = await verifyAndLoadBackup(backupRecord);

  // Always create a safety pre-restore backup first
  const preRestoreBackup = await createDatabaseBackup({
    type: 'pre_restore',
    createdBy: performedBy,
  });

  const db = mongoose.connection.db;
  const restoredCounts = {};

  for (const [colName, docs] of Object.entries(parsed.data)) {
    if (!BACKUP_COLLECTIONS.includes(colName)) continue;
    const collection = db.collection(colName);
    await collection.deleteMany({});
    if (docs.length > 0) {
      await collection.insertMany(docs, { ordered: false });
    }
    restoredCounts[colName] = docs.length;
  }

  return {
    preRestoreBackupId: preRestoreBackup.backupId,
    restoredCounts,
  };
}

export function deleteBackupFileIfPresent(fileName) {
  try {
    const fullPath = resolveSafeBackupPath(fileName);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch (err) {
    logger.warn('Could not delete backup file', { reason: err.message });
  }
}
