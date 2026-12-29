import { DeviceToken } from '../models/DeviceToken.js';
import { logger } from '../utils/logger.js';

let firebaseApp = null;
let initAttempted = false;
let initError = null;

function parseServiceAccountFromEnv() {
  const rawJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    try {
      return JSON.parse(rawJson);
    } catch (err) {
      initError = 'Invalid FIREBASE_SERVICE_ACCOUNT_JSON format';
      logger.error('Failed to parse FIREBASE_SERVICE_ACCOUNT_JSON', { reason: err.message });
      return null;
    }
  }

  const projectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKeyRaw = (process.env.FIREBASE_PRIVATE_KEY || '').trim();

  if (projectId && clientEmail && privateKeyRaw) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
    };
  }

  return null;
}

export async function initializeFirebaseAdmin() {
  if (initAttempted) return Boolean(firebaseApp);
  initAttempted = true;

  const credentials = parseServiceAccountFromEnv();
  if (!credentials) {
    logger.info('Firebase Cloud Messaging (FCM) credentials not configured; push delivery will remain skipped.');
    return false;
  }

  try {
    const adminModule = await import('firebase-admin');
    const admin = adminModule.default || adminModule;

    if (admin.apps && admin.apps.length > 0) {
      firebaseApp = admin.apps[0];
    } else {
      firebaseApp = admin.initializeApp({
        credential: admin.credential.cert(credentials),
      });
    }

    initError = null;
    logger.info('Firebase Admin SDK initialized for FCM push notifications.');
    return true;
  } catch (err) {
    initError = err.message;
    logger.error('Firebase Admin SDK initialization failed', { reason: err.message });
    return false;
  }
}

export function isFcmConfigured() {
  return Boolean(firebaseApp);
}

export function getFcmStatus() {
  return {
    configured: Boolean(firebaseApp),
    hasEnvCredentials: Boolean(
      (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim() ||
        ((process.env.FIREBASE_PROJECT_ID || '').trim() &&
          (process.env.FIREBASE_CLIENT_EMAIL || '').trim() &&
          (process.env.FIREBASE_PRIVATE_KEY || '').trim())
    ),
    lastError: initError ? 'FCM initialization error' : null,
  };
}

/**
 * Sends FCM multicast notification to active Admin devices.
 * Deactivates invalid/unregistered tokens automatically.
 */
export async function sendPushToAdminDevices({ title, message, data = {} }) {
  const ready = await initializeFirebaseAdmin();
  if (!ready) {
    return { status: 'Skipped', sentCount: 0, failureCount: 0, error: 'FCM not configured' };
  }

  const devices = await DeviceToken.find({ isActive: true }).select('token');
  if (!devices.length) {
    return { status: 'Skipped', sentCount: 0, failureCount: 0, error: 'No active registered devices' };
  }

  const tokens = devices.map((d) => d.token);
  const stringData = Object.fromEntries(
    Object.entries(data).map(([k, v]) => [String(k), String(v ?? '')])
  );

  try {
    const adminModule = await import('firebase-admin');
    const admin = adminModule.default || adminModule;
    const response = await admin.messaging(firebaseApp).sendEachForMulticast({
      tokens,
      notification: {
        title: String(title).slice(0, 140),
        body: String(message).slice(0, 500),
      },
      data: stringData,
    });

    const invalidTokens = [];
    response.responses.forEach((resp, idx) => {
      if (!resp.success) {
        const code = resp.error?.code || '';
        if (
          code === 'messaging/registration-token-not-registered' ||
          code === 'messaging/invalid-registration-token'
        ) {
          invalidTokens.push(tokens[idx]);
        }
      }
    });

    if (invalidTokens.length > 0) {
      await DeviceToken.updateMany(
        { token: { $in: invalidTokens } },
        { $set: { isActive: false } }
      );
      logger.info(`Deactivated ${invalidTokens.length} invalid FCM token(s)`);
    }

    if (response.successCount > 0) {
      return {
        status: 'Sent',
        sentCount: response.successCount,
        failureCount: response.failureCount,
        error: '',
      };
    }

    return {
      status: 'Failed',
      sentCount: 0,
      failureCount: response.failureCount,
      error: response.responses[0]?.error?.message || 'All push deliveries failed',
    };
  } catch (err) {
    logger.error('FCM multicast send failed', { reason: err.message });
    return {
      status: 'Failed',
      sentCount: 0,
      failureCount: tokens.length,
      error: err.message,
    };
  }
}
