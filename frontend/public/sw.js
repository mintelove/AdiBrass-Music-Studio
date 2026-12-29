/* AdiBrass Music Studio CRM — Unified Browser Push Service Worker
 * Supports W3C Web Push (VAPID) and FCM Web Push payloads across
 * Chrome, Edge, Firefox, Android Chrome, and Safari 16+ / iOS 16.4+ PWA.
 */

const DEFAULT_ICON = '/assets/adi-music-studio-mark.png';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (_err) {
      payload = { body: event.data.text() };
    }
  }

  // Handle both W3C Web Push format and FCM webpush notification format
  const fcmNotif = payload.notification || {};
  const data = payload.data || {};
  const isUrgent =
    payload.urgency === 'high' ||
    data.priority === 'Urgent' ||
    payload.priority === 'Urgent';

  const title =
    payload.title ||
    fcmNotif.title ||
    (isUrgent ? '🔴 URGENT — AdiBrass Music Studio' : '🟢 AdiBrass Music Studio');

  const body =
    payload.body ||
    fcmNotif.body ||
    'You have an upcoming recording session reminder.';

  const targetUrl =
    data.url ||
    (data.relatedAppointmentId
      ? `/appointments/${data.relatedAppointmentId}`
      : data.relatedArtistId
      ? `/artists/${data.relatedArtistId}`
      : data.relatedProjectId
      ? `/projects/${data.relatedProjectId}`
      : '/notifications');

  // Use deterministic tag for OS-level deduplication per appointment + reminder interval
  const tag =
    payload.tag ||
    data.notificationId ||
    `adibrass:${data.type || 'reminder'}:${data.relatedAppointmentId || 'general'}`;

  const options = {
    body,
    icon: payload.icon || fcmNotif.icon || DEFAULT_ICON,
    badge: payload.badge || DEFAULT_ICON,
    tag,
    renotify: Boolean(payload.renotify || isUrgent),
    requireInteraction: Boolean(payload.requireInteraction ?? isUrgent),
    vibrate: isUrgent ? [220, 100, 220, 100, 320] : [120, 60, 120],
    timestamp: payload.timestamp || Date.now(),
    data: {
      ...data,
      url: targetUrl,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const rawUrl = data.url || '/notifications';
  const absoluteUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            client.focus();
            client.postMessage({
              type: 'ADIBRASS_NOTIFICATION_CLICK',
              url: rawUrl,
              notificationId: data.notificationId || '',
            });
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(absoluteUrl);
        }
        return undefined;
      })
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  // Notify any open CRM tab to seamlessly refresh & re-register the subscription
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          client.postMessage({ type: 'ADIBRASS_PUSH_SUBSCRIPTION_CHANGE' });
        }
      })
  );
});
