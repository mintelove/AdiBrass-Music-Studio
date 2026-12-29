import { apiRequest } from './api';
import type { ApiSuccess } from '../types/auth';
import type { PaginationMeta } from '../types/artist';
import type {
  NotificationType,
  PushStatus,
  StudioNotification,
  WebPushTestResult,
} from '../types/notification';

export interface ListNotificationsParams {
  page?: number;
  limit?: number;
  read?: 'true' | 'false' | '';
  type?: NotificationType | '';
  fromDate?: string;
  toDate?: string;
}

export const notificationService = {
  async list(params: ListNotificationsParams = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const res = await apiRequest<
      ApiSuccess<{
        items: StudioNotification[];
        unreadCount: number;
        pagination: PaginationMeta;
      }>
    >(`/api/notifications${suffix}`);
    return res.data;
  },

  async getUnreadCount(): Promise<number> {
    const res = await apiRequest<ApiSuccess<{ unreadCount: number }>>(
      '/api/notifications/unread-count'
    );
    return res.data.unreadCount;
  },

  async markAsRead(id: string) {
    const res = await apiRequest<
      ApiSuccess<{ notification: StudioNotification; unreadCount: number }>
    >(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
    return res.data;
  },

  async markAllAsRead() {
    const res = await apiRequest<
      ApiSuccess<{ modifiedCount: number; unreadCount: number }>
    >('/api/notifications/mark-all-read', {
      method: 'PATCH',
    });
    return res.data;
  },

  async getPushStatus(): Promise<PushStatus> {
    const res = await apiRequest<ApiSuccess<PushStatus>>('/api/notifications/push-status');
    return res.data;
  },

  async processRemindersNow() {
    const res = await apiRequest<
      ApiSuccess<{ stats: { claimed: number; sent: number; cancelled: number; failed: number } }>
    >('/api/notifications/process-reminders', { method: 'POST' });
    return res.data.stats;
  },

  async getWebPushPublicKey(): Promise<{ configured: boolean; publicKey: string | null }> {
    const res = await apiRequest<ApiSuccess<{ configured: boolean; publicKey: string | null }>>(
      '/api/notifications/web-push/public-key'
    );
    return res.data;
  },

  async subscribeWebPush(payload: {
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } };
    platform: 'web' | 'ios' | 'android' | 'desktop';
    browser: string;
    deviceLabel: string;
  }) {
    const res = await apiRequest<ApiSuccess<{ subscription: unknown }>>(
      '/api/notifications/web-push/subscribe',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.data;
  },

  async unsubscribeWebPush(endpoint: string) {
    const res = await apiRequest<ApiSuccess<{ modifiedCount: number }>>(
      '/api/notifications/web-push/subscribe',
      {
        method: 'DELETE',
        body: JSON.stringify({ endpoint }),
      }
    );
    return res.data;
  },

  async sendTestWebPush(payload: {
    priority?: 'Normal' | 'Urgent';
    endpoint?: string;
    language?: 'en' | 'am';
  } = {}): Promise<WebPushTestResult> {
    const res = await apiRequest<ApiSuccess<WebPushTestResult>>(
      '/api/notifications/web-push/test',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.data;
  },
};
