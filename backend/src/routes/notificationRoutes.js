import { Router } from 'express';
import {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  listReminderEvents,
  triggerReminderProcessing,
  registerDeviceToken,
  unregisterDeviceToken,
  getPushStatus,
  getWebPushKey,
  subscribeWebPush,
  unsubscribeWebPush,
  sendTestWebPush,
} from '../controllers/notificationController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  registerDeviceTokenSchema,
  webPushSubscribeSchema,
  webPushUnsubscribeSchema,
  webPushTestSchema,
} from '../middleware/workflowSchemas.js';

const router = Router();

router.use(requireAuth);

router.get('/', listNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/mark-all-read', markAllAsRead);
router.patch('/:id/read', markAsRead);

router.get('/reminders', listReminderEvents);
router.post('/process-reminders', triggerReminderProcessing);

router.get('/push-status', getPushStatus);
router.post('/device-tokens', validate(registerDeviceTokenSchema), registerDeviceToken);
router.delete('/device-tokens/:token', unregisterDeviceToken);

router.get('/web-push/public-key', getWebPushKey);
router.post('/web-push/subscribe', validate(webPushSubscribeSchema), subscribeWebPush);
router.delete('/web-push/subscribe', validate(webPushUnsubscribeSchema), unsubscribeWebPush);
router.post('/web-push/test', validate(webPushTestSchema), sendTestWebPush);

export default router;
