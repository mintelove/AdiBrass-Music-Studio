import { createRequire } from 'module';
import { PushSubscription } from '../models/PushSubscription.js';
import { logger } from '../utils/logger.js';

const require = createRequire(import.meta.url);
const webpush = require('web-push');

let configured = false;
let initAttempted = false;
let initError = null;

function loadVapidConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:admin@adibrass.studio').trim();
  return { publicKey, privateKey, subject };
}

export function initializeWebPush() {
  if (initAttempted) return configured;
  initAttempted = true;

  const { publicKey, privateKey, subject } = loadVapidConfig();
  if (!publicKey || !privateKey) {
    configured = false;
    initError = 'VAPID keys not configured';
    logger.info('Web Push (VAPID) keys not configured; browser push delivery will remain skipped.');
    return false;
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    configured = true;
    initError = null;
    logger.info('Web Push (VAPID) initialized for browser push notifications.');
    return true;
  } catch (err) {
    configured = false;
    initError = err.message;
    logger.error('Failed to initialize Web Push (VAPID)', { reason: err.message });
    return false;
  }
}

export function getWebPushPublicKey() {
  const { publicKey, privateKey, subject } = loadVapidConfig();
  return {
    configured: Boolean(publicKey && privateKey && initializeWebPush()),
    publicKey: publicKey || null,
    subjectSet: Boolean(subject),
  };
}

export function getWebPushStatus() {
  const { publicKey, privateKey } = loadVapidConfig();
  const ready = initializeWebPush();
  return {
    configured: ready,
    hasEnvKeys: Boolean(publicKey && privateKey),
    lastError: initError ? 'Web Push initialization error' : null,
  };
}

/**
 * Sends a real W3C Web Push (VAPID) notification to active Admin subscriptions.
 * Automatically deactivates expired/gone (404 / 410) subscriptions.
 */
export async function sendWebPushToAdmin({
  title,
  body,
  url = '/notifications',
  tag = '',
  priority = 'Normal',
  type = 'studio_notification',
  notificationId = '',
  relatedArtistId = '',
  relatedAppointmentId = '',
  relatedProjectId = '',
  renotify = false,
  targetEndpoint = '',
}) {
  const ready = initializeWebPush();
  if (!ready) {
    return {
      status: 'Skipped',
      sentCount: 0,
      failureCount: 0,
      error: 'Web Push VAPID keys not configured',
    };
  }

  const filter = { isActive: true };
  if (targetEndpoint) filter.endpoint = targetEndpoint;

  const subs = await PushSubscription.find(filter).select(
    'endpoint keys platform browser deviceLabel'
  );
  if (!subs.length) {
    return {
      status: 'Skipped',
      sentCount: 0,
      failureCount: 0,
      error: 'No active browser push subscriptions',
    };
  }

  const isUrgent = priority === 'Urgent';
  const payload = JSON.stringify({
    title: String(title || 'AdiBrass Music Studio').slice(0, 140),
    body: String(body || '').slice(0, 500),
    icon: '/assets/adi-music-studio-mark.png',
    badge: '/assets/adi-music-studio-mark.png',
    tag: tag || `adibrass:${type}:${relatedAppointmentId || notificationId || Date.now()}`,
    renotify: Boolean(renotify || isUrgent),
    requireInteraction: isUrgent,
    urgency: isUrgent ? 'high' : 'normal',
    timestamp: Date.now(),
    data: {
      url,
      notificationId,
      type,
      priority,
      relatedArtistId,
      relatedAppointmentId,
      relatedProjectId,
    },
  });

  const options = {
    TTL: isUrgent ? 3600 : 12 * 3600,
    urgency: isUrgent ? 'high' : 'normal',
  };

  let sentCount = 0;
  let failureCount = 0;
  let firstError = '';
  const deactivatedEndpoints = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.keys.p256dh,
              auth: sub.keys.auth,
            },
          },
          payload,
          options
        );
        sentCount += 1;
        await PushSubscription.updateOne(
          { _id: sub._id },
          { $set: { lastSuccessAt: new Date(), lastError: '' } }
        );
      } catch (err) {
        failureCount += 1;
        const statusCode = err.statusCode || 0;
        const msg = err.body || err.message || 'Push delivery failed';
        if (!firstError) firstError = String(msg).slice(0, 180);

        if (statusCode === 404 || statusCode === 410) {
          deactivatedEndpoints.push(sub.endpoint);
          await PushSubscription.updateOne(
            { _id: sub._id },
            { $set: { isActive: false, lastError: `Subscription expired (${statusCode})` } }
          );
        } else {
          await PushSubscription.updateOne(
            { _id: sub._id },
            { $set: { lastError: String(msg).slice(0, 280) } }
          );
        }
      }
    })
  );

  if (deactivatedEndpoints.length > 0) {
    logger.info(`Deactivated ${deactivatedEndpoints.length} expired Web Push subscription(s).`);
  }

  if (sentCount > 0) {
    return {
      status: 'Sent',
      sentCount,
      failureCount,
      error: '',
    };
  }

  return {
    status: 'Failed',
    sentCount: 0,
    failureCount,
    error: firstError || 'All Web Push deliveries failed',
  };
}
