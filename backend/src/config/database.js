import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';
import { seedInitialGenres } from '../utils/seedGenres.js';
import { seedInitialExpenseCategories } from '../utils/seedExpenseCategories.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const MAX_AUTO_RECONNECT_ATTEMPTS = 20;
const BASE_RETRY_MS = 3000;
const MAX_RETRY_MS = 30000;
const PING_CACHE_MS = 5000;
const KEEPALIVE_INTERVAL_MS = 4 * 60 * 1000;

let reconnectTimer = null;
let keepAliveTimer = null;
let inFlightConnectPromise = null;
let listenersBound = false;
let isShuttingDown = false;
let initialSeedDone = false;
let lastConnectionError = null;
let reconnectAttempt = 0;
let lastPingResult = { ok: false, latencyMs: null, checkedAt: 0 };

function hasValidMongoUri(uri) {
  if (!uri) return false;
  if (
    uri.includes('<DB_PASSWORD>') ||
    uri.includes('<db_password>') ||
    uri.includes('<YOUR_ATLAS_DB_PASSWORD>')
  ) {
    return false;
  }
  return uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://');
}

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function stopKeepAlive() {
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
}

function startKeepAlive() {
  if (keepAliveTimer || isShuttingDown) return;
  // Proactive lightweight ping every 4 minutes keeps Atlas/NAT sockets fresh & detects silent drops
  keepAliveTimer = setInterval(async () => {
    if (isShuttingDown) return;
    if (mongoose.connection.readyState !== 1) {
      if (!inFlightConnectPromise && !reconnectTimer) {
        scheduleReconnect();
      }
      return;
    }
    const check = await pingDatabase({ force: true, timeoutMs: 4000 });
    if (!check.ok && !isShuttingDown) {
      logger.warn('MongoDB keep-alive ping failed; scheduling recovery reconnect.');
      scheduleReconnect();
    }
  }, KEEPALIVE_INTERVAL_MS);
  if (typeof keepAliveTimer.unref === 'function') {
    keepAliveTimer.unref();
  }
}

function bindConnectionEvents() {
  if (listenersBound) return;
  listenersBound = true;

  mongoose.connection.on('connected', () => {
    reconnectAttempt = 0;
    lastConnectionError = null;
    clearReconnectTimer();
    lastPingResult = { ok: true, latencyMs: 0, checkedAt: Date.now() };
    logger.info(
      `MongoDB connected (database: ${mongoose.connection.name || env.mongodbDbName})`
    );
    startKeepAlive();
  });

  mongoose.connection.on('reconnected', () => {
    reconnectAttempt = 0;
    lastConnectionError = null;
    clearReconnectTimer();
    lastPingResult = { ok: true, latencyMs: 0, checkedAt: Date.now() };
    logger.info('MongoDB reconnected successfully');
    startKeepAlive();
  });

  mongoose.connection.on('error', (err) => {
    lastConnectionError = err?.message || 'MongoDB error';
    lastPingResult = { ok: false, latencyMs: null, checkedAt: Date.now() };
    logger.error('MongoDB connection error', { reason: lastConnectionError });
  });

  mongoose.connection.on('disconnected', () => {
    lastPingResult = { ok: false, latencyMs: null, checkedAt: Date.now() };
    logger.warn('MongoDB disconnected');
    if (!isShuttingDown && hasValidMongoUri(env.mongodbUri)) {
      scheduleReconnect();
    }
  });

  mongoose.connection.on('close', () => {
    lastPingResult = { ok: false, latencyMs: null, checkedAt: Date.now() };
    if (!isShuttingDown && hasValidMongoUri(env.mongodbUri)) {
      logger.warn('MongoDB connection closed unexpectedly; scheduling reconnect.');
      scheduleReconnect();
    }
  });
}

function scheduleReconnect() {
  if (reconnectTimer || isShuttingDown || inFlightConnectPromise) return;
  if (reconnectAttempt >= MAX_AUTO_RECONNECT_ATTEMPTS) {
    logger.warn(
      `MongoDB auto-reconnect paused after ${MAX_AUTO_RECONNECT_ATTEMPTS} consecutive attempts; will retry on next incoming request.`
    );
    return;
  }

  reconnectAttempt += 1;
  // Bounded exponential backoff with light jitter to avoid thundering herds
  const exp = Math.min(MAX_RETRY_MS, BASE_RETRY_MS * Math.pow(1.5, Math.min(reconnectAttempt, 6)));
  const jitter = Math.floor(Math.random() * 600);
  const delayMs = Math.min(MAX_RETRY_MS, Math.round(exp + jitter));

  logger.warn(
    `Scheduling MongoDB reconnect attempt #${reconnectAttempt}/${MAX_AUTO_RECONNECT_ATTEMPTS} in ${Math.round(delayMs / 1000)}s`
  );
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    if (isShuttingDown || mongoose.connection.readyState === 1 || inFlightConnectPromise) {
      return;
    }
    try {
      await connectDatabase({ scheduleOnFailure: true });
    } catch {
      // Logged inside connectDatabase
    }
  }, delayMs);
  if (typeof reconnectTimer.unref === 'function') {
    reconnectTimer.unref();
  }
}

export async function connectDatabase({ scheduleOnFailure = true } = {}) {
  bindConnectionEvents();
  mongoose.set('strictQuery', true);
  mongoose.set('bufferTimeoutMS', 10000);
  isShuttingDown = false;

  if (!hasValidMongoUri(env.mongodbUri)) {
    lastConnectionError =
      'MONGODB_URI is missing or still contains a placeholder password in backend/.env';
    logger.warn(lastConnectionError);
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    return true;
  }

  // Single shared in-flight connection promise — prevents duplicate concurrent mongoose.connect() calls
  if (inFlightConnectPromise) {
    return inFlightConnectPromise;
  }

  clearReconnectTimer();

  inFlightConnectPromise = (async () => {
    try {
      await mongoose.connect(env.mongodbUri, {
        dbName: env.mongodbDbName,
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        maxIdleTimeMS: 120000,
        heartbeatFrequencyMS: 10000,
        maxPoolSize: 10,
        minPoolSize: 1,
        retryWrites: true,
        retryReads: true,
        family: 4,
        autoIndex: !env.isProduction,
      });

      lastConnectionError = null;
      reconnectAttempt = 0;
      lastPingResult = { ok: true, latencyMs: 0, checkedAt: Date.now() };
      startKeepAlive();

      // Seed defaults once on initial boot — never slow down subsequent reconnect recoveries
      if (!initialSeedDone) {
        await seedInitialGenres();
        await seedInitialExpenseCategories();
        initialSeedDone = true;
      }
      return true;
    } catch (err) {
      lastConnectionError = err?.message || 'Failed to connect to MongoDB Atlas';
      lastPingResult = { ok: false, latencyMs: null, checkedAt: Date.now() };
      logger.error('Failed to connect to MongoDB Atlas', { reason: lastConnectionError });
      if (scheduleOnFailure && !isShuttingDown) {
        scheduleReconnect();
      }
      return false;
    } finally {
      inFlightConnectPromise = null;
    }
  })();

  return inFlightConnectPromise;
}

/**
 * Lightweight real connectivity check using MongoDB admin ping.
 * Caches result briefly (5s) unless force=true to avoid flooding Atlas.
 */
export async function pingDatabase({ force = false, timeoutMs = 4000 } = {}) {
  const now = Date.now();
  if (!force && lastPingResult.checkedAt > 0 && now - lastPingResult.checkedAt < PING_CACHE_MS) {
    return lastPingResult;
  }

  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    lastPingResult = { ok: false, latencyMs: null, checkedAt: now };
    return lastPingResult;
  }

  const startedAt = Date.now();
  let timerId = null;
  try {
    await Promise.race([
      mongoose.connection.db.admin().ping(),
      new Promise((_, reject) => {
        timerId = setTimeout(() => reject(new Error('MongoDB ping timeout')), timeoutMs);
      }),
    ]);
    const latencyMs = Date.now() - startedAt;
    lastPingResult = { ok: true, latencyMs, checkedAt: Date.now() };
    lastConnectionError = null;
    return lastPingResult;
  } catch (err) {
    lastConnectionError = err?.message || 'MongoDB ping failed';
    lastPingResult = { ok: false, latencyMs: null, checkedAt: Date.now() };
    logger.warn('MongoDB ping failed', { reason: lastConnectionError });
    return lastPingResult;
  } finally {
    if (timerId) clearTimeout(timerId);
  }
}

/**
 * Ensures the backend has a healthy MongoDB connection before handling a DB request.
 * Safely awaits an in-flight reconnect or triggers a fresh recovery attempt when idle/dropped.
 */
export async function ensureDatabaseConnected({ timeoutMs = 8000 } = {}) {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (!hasValidMongoUri(env.mongodbUri)) {
    return false;
  }

  // Allow request-triggered recovery even if background auto-retries cooled down
  if (reconnectAttempt >= MAX_AUTO_RECONNECT_ATTEMPTS) {
    reconnectAttempt = 0;
  }

  let timerId = null;
  try {
    const ok = await Promise.race([
      connectDatabase({ scheduleOnFailure: true }),
      new Promise((resolve) => {
        timerId = setTimeout(() => resolve(false), timeoutMs);
      }),
    ]);
    return Boolean(ok && mongoose.connection.readyState === 1);
  } finally {
    if (timerId) clearTimeout(timerId);
  }
}

export async function disconnectDatabase() {
  isShuttingDown = true;
  clearReconnectTimer();
  stopKeepAlive();
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    logger.info('MongoDB connection closed cleanly');
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  const connected = readyState === 1;
  return {
    state: READY_STATE_LABELS[readyState] || 'unknown',
    connected,
    database: connected ? mongoose.connection.name : env.mongodbDbName,
    configured: hasValidMongoUri(env.mongodbUri),
    reconnectAttempt,
    isReconnecting: Boolean(inFlightConnectPromise || reconnectTimer),
    latencyMs: connected ? lastPingResult.latencyMs : null,
    lastCheckedAt: lastPingResult.checkedAt ? new Date(lastPingResult.checkedAt).toISOString() : null,
    lastError: connected ? null : lastConnectionError ? 'Connection unavailable' : null,
  };
}
