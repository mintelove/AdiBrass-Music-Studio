import { notificationService } from './notificationService';
import type { BrowserPushStatus, WebPushTestResult } from '../types/notification';

const PROMPT_DISMISSED_KEY = 'adi_push_prompt_dismissed_v1';
const USER_DISABLED_KEY = 'adi_push_disabled_v1';
const SW_URL = '/sw.js';

export type BrowserFamily = 'safari' | 'chrome' | 'edge' | 'firefox' | 'other';
export type UnsupportedReason =
  | null
  | 'ios_install_required'
  | 'insecure_context'
  | 'missing_api';

export interface BrowserPushDiagnostics {
  supported: boolean;
  unsupportedReason: UnsupportedReason;
  permission: NotificationPermission | 'unsupported';
  status: BrowserPushStatus;
  browser: BrowserFamily;
  platform: 'web' | 'ios' | 'android' | 'desktop';
  isIOS: boolean;
  isStandalone: boolean;
  hasActiveSubscription: boolean;
  endpoint: string | null;
  deviceLabel: string;
}

let swRegistrationPromise: Promise<ServiceWorkerRegistration> | null = null;

function detectEnvironment() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (typeof navigator !== 'undefined' &&
      navigator.platform === 'MacIntel' &&
      (navigator.maxTouchPoints || 0) > 1);
  const isAndroid = /Android/i.test(ua);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((navigator as unknown as { standalone?: boolean }).standalone));

  let browser: BrowserFamily = 'other';
  if (/Edg\//i.test(ua)) browser = 'edge';
  else if (/Firefox|FxiOS/i.test(ua)) browser = 'firefox';
  else if (/Chrome|CriOS/i.test(ua) && !/Edg\//i.test(ua)) browser = 'chrome';
  else if (/Safari/i.test(ua) && !/Chrome|CriOS|Edg|FxiOS/i.test(ua)) browser = 'safari';

  const platform: 'web' | 'ios' | 'android' | 'desktop' = isIOS
    ? 'ios'
    : isAndroid
    ? 'android'
    : 'desktop';

  const browserTitle =
    browser === 'edge'
      ? 'Edge'
      : browser === 'chrome'
      ? 'Chrome'
      : browser === 'safari'
      ? 'Safari'
      : browser === 'firefox'
      ? 'Firefox'
      : 'Browser';
  const osTitle = isIOS
    ? 'iPhone / iPad'
    : isAndroid
    ? 'Android'
    : /Win/i.test(ua)
    ? 'Windows'
    : /Mac/i.test(ua)
    ? 'macOS'
    : /Linux/i.test(ua)
    ? 'Linux'
    : 'Device';

  return {
    browser,
    platform,
    isIOS,
    isAndroid,
    isStandalone,
    deviceLabel: `${browserTitle} on ${osTitle}`,
  };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPromptDismissed(): boolean {
  try {
    return window.localStorage.getItem(PROMPT_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissPrompt(): void {
  try {
    window.localStorage.setItem(PROMPT_DISMISSED_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

export function isUserDisabled(): boolean {
  try {
    return window.localStorage.getItem(USER_DISABLED_KEY) === '1';
  } catch {
    return false;
  }
}

function setUserDisabled(disabled: boolean): void {
  try {
    if (disabled) window.localStorage.setItem(USER_DISABLED_KEY, '1');
    else window.localStorage.removeItem(USER_DISABLED_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Registers the single unified service worker (/sw.js) without creating duplicates.
 */
export async function getOrRegisterServiceWorker(): Promise<ServiceWorkerRegistration> {
  if (!('serviceWorker' in navigator)) {
    throw new Error('Service workers are not supported in this browser.');
  }
  if (!swRegistrationPromise) {
    swRegistrationPromise = (async () => {
      const existing = await navigator.serviceWorker.getRegistration('/');
      if (existing && existing.active?.scriptURL?.endsWith('/sw.js')) {
        return existing;
      }
      const reg = await navigator.serviceWorker.register(SW_URL, { scope: '/' });
      await navigator.serviceWorker.ready;
      return reg;
    })().catch((err) => {
      swRegistrationPromise = null;
      throw err;
    });
  }
  return swRegistrationPromise;
}

export async function getBrowserPushDiagnostics(): Promise<BrowserPushDiagnostics> {
  const env = detectEnvironment();
  const isSecure =
    typeof window !== 'undefined' &&
    (window.isSecureContext ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1');

  if (!isSecure) {
    return {
      ...env,
      supported: false,
      unsupportedReason: 'insecure_context',
      permission: 'unsupported',
      status: 'unsupported',
      hasActiveSubscription: false,
      endpoint: null,
    };
  }

  // iOS Safari Web Push requires iOS 16.4+ AND Home Screen standalone installation
  if (env.isIOS && !env.isStandalone && (!('PushManager' in window) || !('Notification' in window))) {
    return {
      ...env,
      supported: false,
      unsupportedReason: 'ios_install_required',
      permission: 'unsupported',
      status: 'unsupported',
      hasActiveSubscription: false,
      endpoint: null,
    };
  }

  const hasApis =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window;

  if (!hasApis) {
    return {
      ...env,
      supported: false,
      unsupportedReason: env.isIOS && !env.isStandalone ? 'ios_install_required' : 'missing_api',
      permission: 'unsupported',
      status: 'unsupported',
      hasActiveSubscription: false,
      endpoint: null,
    };
  }

  const permission = Notification.permission;
  let hasActiveSubscription = false;
  let endpoint: string | null = null;

  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (reg) {
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        hasActiveSubscription = true;
        endpoint = sub.endpoint;
      }
    }
  } catch {
    // Non-fatal check
  }

  let status: BrowserPushStatus;
  if (permission === 'denied') {
    status = 'blocked';
  } else if (permission === 'default') {
    status = 'permission-required';
  } else if (isUserDisabled() || !hasActiveSubscription) {
    status = 'disabled';
  } else {
    status = 'enabled';
  }

  return {
    ...env,
    supported: true,
    unsupportedReason: null,
    permission,
    status,
    hasActiveSubscription,
    endpoint,
  };
}

/**
 * Full enable flow:
 * 1) Checks capability
 * 2) Requests native Notification permission (only called from user gesture!)
 * 3) Registers unified /sw.js
 * 4) Fetches backend VAPID public key
 * 5) Subscribes via PushManager and persists subscription securely in MongoDB
 */
export async function enableBrowserPush(): Promise<{
  ok: boolean;
  status: BrowserPushStatus;
  permission: NotificationPermission | 'unsupported';
  endpoint?: string;
  error?: string;
}> {
  const initial = await getBrowserPushDiagnostics();
  if (!initial.supported) {
    return {
      ok: false,
      status: 'unsupported',
      permission: 'unsupported',
      error: initial.unsupportedReason || 'Browser push is not supported.',
    };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission === 'denied') {
    return {
      ok: false,
      status: 'blocked',
      permission: 'denied',
      error: 'permission_denied',
    };
  }

  if (permission !== 'granted') {
    return {
      ok: false,
      status: 'permission-required',
      permission,
      error: 'permission_dismissed',
    };
  }

  const keyInfo = await notificationService.getWebPushPublicKey();
  if (!keyInfo.configured || !keyInfo.publicKey) {
    return {
      ok: false,
      status: 'disabled',
      permission: 'granted',
      error: 'server_not_configured',
    };
  }

  const reg = await getOrRegisterServiceWorker();
  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(keyInfo.publicKey),
    });
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error('Browser did not return valid Web Push encryption keys.');
  }

  await notificationService.subscribeWebPush({
    subscription: {
      endpoint: json.endpoint,
      keys: {
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      },
    },
    platform: initial.platform,
    browser: initial.browser,
    deviceLabel: initial.deviceLabel,
  });

  setUserDisabled(false);
  dismissPrompt();
  window.dispatchEvent(new CustomEvent('adibrass:push-status-changed'));

  return {
    ok: true,
    status: 'enabled',
    permission: 'granted',
    endpoint: json.endpoint,
  };
}

/**
 * Cleanly unsubscribes this device from Web Push & deactivates it on the backend.
 */
export async function disableBrowserPush(): Promise<void> {
  setUserDisabled(true);
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (reg) {
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await notificationService.unsubscribeWebPush(endpoint).catch(() => {});
        await sub.unsubscribe().catch(() => {});
      }
    }
  } finally {
    window.dispatchEvent(new CustomEvent('adibrass:push-status-changed'));
  }
}

/**
 * Silently syncs an already-granted active subscription to the backend on app load
 * or when the browser rotates push keys (never prompts for permission!).
 */
export async function syncExistingPushSubscription(): Promise<void> {
  try {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return;
    }
    if (Notification.permission !== 'granted' || isUserDisabled()) return;

    const reg = await getOrRegisterServiceWorker();
    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;

    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return;

    const env = detectEnvironment();
    await notificationService.subscribeWebPush({
      subscription: {
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      },
      platform: env.platform,
      browser: env.browser,
      deviceLabel: env.deviceLabel,
    });
  } catch {
    // Silent background sync — never interrupt Admin workflow
  }
}

export async function triggerRealTestPush(
  priority: 'Normal' | 'Urgent',
  language: 'en' | 'am'
): Promise<WebPushTestResult> {
  const diag = await getBrowserPushDiagnostics();
  return notificationService.sendTestWebPush({
    priority,
    endpoint: diag.endpoint || undefined,
    language,
  });
}
