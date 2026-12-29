import { Notification, NOTIFICATION_TYPES } from '../models/Notification.js';
import { ReminderEvent } from '../models/ReminderEvent.js';
import { DeviceToken } from '../models/DeviceToken.js';
import { PushSubscription } from '../models/PushSubscription.js';
import { StudioSettings } from '../models/StudioSettings.js';
import { getFcmStatus, sendPushToAdminDevices } from '../services/firebaseService.js';
import {
  getWebPushPublicKey,
  getWebPushStatus,
  sendWebPushToAdmin,
} from '../services/webPushService.js';
import { processDueReminders } from '../services/notificationService.js';
import { buildRecordingNotificationCopy } from '../utils/ethiopianDate.js';
import { getAddisAbabaDateStr, isValidDateStr, buildAddisAbabaDateTime } from '../utils/dateTime.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.read === 'true') filter.read = true;
  if (req.query.read === 'false') filter.read = false;

  if (req.query.type && NOTIFICATION_TYPES.includes(req.query.type)) {
    filter.type = req.query.type;
  }

  if (req.query.fromDate || req.query.toDate) {
    filter.createdAt = {};
    if (req.query.fromDate && isValidDateStr(req.query.fromDate)) {
      filter.createdAt.$gte = buildAddisAbabaDateTime(req.query.fromDate, '00:00');
    }
    if (req.query.toDate && isValidDateStr(req.query.toDate)) {
      filter.createdAt.$lte = buildAddisAbabaDateTime(req.query.toDate, '23:59');
    }
    if (Object.keys(filter.createdAt).length === 0) {
      delete filter.createdAt;
    }
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ read: false }),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      items: items.map((n) => n.toJSON()),
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const getUnreadCount = asyncHandler(async (_req, res) => {
  const unreadCount = await Notification.countDocuments({ read: false });
  return res.status(200).json({
    success: true,
    data: { unreadCount },
  });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const id = String(req.params.id || '').trim();
  const isHexId = /^[a-f\d]{24}$/i.test(id);
  const query = isHexId ? { _id: id } : { notificationId: id.toUpperCase() };

  const notification = await Notification.findOneAndUpdate(
    query,
    { $set: { read: true, readAt: new Date() } },
    { new: true }
  );

  if (!notification) {
    throw new AppError('Notification not found.', 404, 'NOTIFICATION_NOT_FOUND');
  }

  const unreadCount = await Notification.countDocuments({ read: false });
  return res.status(200).json({
    success: true,
    data: {
      notification: notification.toJSON(),
      unreadCount,
    },
  });
});

export const markAllAsRead = asyncHandler(async (_req, res) => {
  const result = await Notification.updateMany(
    { read: false },
    { $set: { read: true, readAt: new Date() } }
  );

  return res.status(200).json({
    success: true,
    message: 'All notifications marked as read.',
    data: {
      modifiedCount: result.modifiedCount || 0,
      unreadCount: 0,
    },
  });
});

export const listReminderEvents = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const skip = (page - 1) * limit;

  const filter = {};
  if (req.query.status) filter.status = String(req.query.status).trim();
  if (req.query.appointmentId) {
    filter.appointmentId = String(req.query.appointmentId).trim().toUpperCase();
  }

  const [items, total] = await Promise.all([
    ReminderEvent.find(filter).sort({ scheduledFor: 1 }).skip(skip).limit(limit),
    ReminderEvent.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      items: items.map((r) => r.toJSON()),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const triggerReminderProcessing = asyncHandler(async (_req, res) => {
  const stats = await processDueReminders({ now: new Date(), limit: 50 });
  return res.status(200).json({
    success: true,
    message: 'Reminder queue processed.',
    data: { stats },
  });
});

export const registerDeviceToken = asyncHandler(async (req, res) => {
  const { token, platform, deviceLabel } = req.validatedBody;
  const doc = await DeviceToken.findOneAndUpdate(
    { token },
    {
      $set: {
        adminObjectId: req.admin._id,
        platform,
        deviceLabel: deviceLabel || '',
        isActive: true,
        lastSeenAt: new Date(),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return res.status(200).json({
    success: true,
    message: 'Device registered for push notifications.',
    data: {
      device: {
        id: doc._id,
        platform: doc.platform,
        deviceLabel: doc.deviceLabel,
        isActive: doc.isActive,
        lastSeenAt: doc.lastSeenAt,
      },
    },
  });
});

export const unregisterDeviceToken = asyncHandler(async (req, res) => {
  const token = String(req.params.token || '').trim();
  await DeviceToken.updateOne({ token }, { $set: { isActive: false } });
  return res.status(200).json({
    success: true,
    message: 'Device token deactivated.',
  });
});

export const getPushStatus = asyncHandler(async (_req, res) => {
  const [activeDevices, activeSubscriptions, subscriptions] = await Promise.all([
    DeviceToken.countDocuments({ isActive: true }),
    PushSubscription.countDocuments({ isActive: true }),
    PushSubscription.find({ isActive: true })
      .sort({ lastSeenAt: -1 })
      .limit(20)
      .select('platform browser deviceLabel lastSeenAt lastSuccessAt lastError'),
  ]);

  return res.status(200).json({
    success: true,
    data: {
      fcm: getFcmStatus(),
      webPush: {
        ...getWebPushStatus(),
        activeSubscriptions,
        devices: subscriptions.map((s) => ({
          id: s._id,
          platform: s.platform,
          browser: s.browser,
          deviceLabel: s.deviceLabel,
          lastSeenAt: s.lastSeenAt,
          lastSuccessAt: s.lastSuccessAt,
          lastError: s.lastError || '',
        })),
      },
      activeDevices: activeDevices + activeSubscriptions,
    },
  });
});

export const getWebPushKey = asyncHandler(async (_req, res) => {
  return res.status(200).json({
    success: true,
    data: getWebPushPublicKey(),
  });
});

export const subscribeWebPush = asyncHandler(async (req, res) => {
  const { subscription, platform, browser, deviceLabel } = req.validatedBody;
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 300);

  const doc = await PushSubscription.findOneAndUpdate(
    { endpoint: subscription.endpoint },
    {
      $set: {
        adminObjectId: req.admin._id,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
        platform: platform || 'web',
        browser: browser || 'other',
        deviceLabel: deviceLabel || '',
        userAgent,
        isActive: true,
        lastSeenAt: new Date(),
        lastError: '',
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return res.status(200).json({
    success: true,
    message: 'Browser push notifications enabled for this device.',
    data: {
      subscription: doc.toJSON(),
    },
  });
});

export const unsubscribeWebPush = asyncHandler(async (req, res) => {
  const { endpoint } = req.validatedBody;
  const result = await PushSubscription.updateOne(
    { endpoint, adminObjectId: req.admin._id },
    { $set: { isActive: false } }
  );
  return res.status(200).json({
    success: true,
    message: 'Browser push notifications disabled for this device.',
    data: { modifiedCount: result.modifiedCount || 0 },
  });
});

export const sendTestWebPush = asyncHandler(async (req, res) => {
  const { priority = 'Normal', endpoint = '', language: overrideLang } = req.validatedBody || {};
  const settings = await StudioSettings.findOne({ key: 'global' })
    .select('defaultCalendar defaultLanguage timeDisplayFormat')
    .lean();

  const calendar = settings?.defaultCalendar || 'ethiopian';
  const language = overrideLang || settings?.defaultLanguage || 'en';
  const timeFormat = settings?.timeDisplayFormat || '12h';
  const todayStr = getAddisAbabaDateStr(new Date());

  const { title, message } = buildRecordingNotificationCopy({
    headingEn: 'AdiBrass Test Notification',
    headingAm: 'አዲብራስ የሙከራ ማሳወቂያ',
    artistName: language === 'am' ? 'የስቱዲዮ ሙከራ (Hana Bekele)' : 'Studio Test Check',
    appointmentDate: todayStr,
    startTime: '09:00',
    appointmentType: language === 'am' ? 'የቀረጻ ሙከራ' : 'Push Connection Test',
    priority,
    calendar,
    language,
    timeFormat,
  });

  const [webPushResult, fcmResult] = await Promise.all([
    sendWebPushToAdmin({
      title,
      body: message,
      url: '/settings',
      tag: `adibrass:test:${Date.now()}`,
      priority,
      type: 'test_notification',
      renotify: true,
      targetEndpoint: endpoint || '',
    }),
    endpoint
      ? Promise.resolve({ status: 'Skipped', sentCount: 0, failureCount: 0, error: '' })
      : sendPushToAdminDevices({
          title,
          message,
          data: { url: '/settings', type: 'test_notification', priority },
        }),
  ]);

  const totalSent = (webPushResult.sentCount || 0) + (fcmResult.sentCount || 0);
  const totalFailed = (webPushResult.failureCount || 0) + (fcmResult.failureCount || 0);

  return res.status(200).json({
    success: true,
    data: {
      delivered: totalSent > 0,
      totalSent,
      totalFailed,
      webPush: webPushResult,
      fcm: fcmResult,
      preview: { title, body: message, priority },
    },
  });
});
