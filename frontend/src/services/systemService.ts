import { API_BASE_URL, apiRequest } from './api';
import type { ApiSuccess } from '../types/auth';
import type { PaginationMeta } from '../types/artist';

export interface SystemHealthData {
  api: { status: string; version: string; uptimeSeconds: number };
  database: {
    connected: boolean;
    state: string;
    pingMs: number | null;
    databaseName: string;
  };
  timezone: string;
  notifications: {
    fcmConfigured: boolean;
    activeDevices: number;
    pendingReminders: number;
  };
  backup: {
    writable: boolean;
    archiveCount: number;
    mode: string;
  };
  checkedAt: string;
}

export interface ActivityLogEntry {
  id: string;
  source: 'activity' | 'financial_audit';
  actorUsername: string;
  action: string;
  module: string;
  targetId: string | null;
  result: 'Success' | 'Failure';
  details: string;
  changes: Record<string, unknown> | null;
  ipAddress: string | null;
  requestId: string | null;
  createdAt: string;
}

export interface BackupRecordItem {
  id: string;
  backupId: string;
  fileName: string;
  type: 'manual' | 'pre_restore' | 'scheduled';
  status: 'Completed' | 'Failed';
  sizeBytes: number;
  checksumSha256: string;
  collections: string[];
  documentCounts: Record<string, number>;
  createdBy: string;
  createdAt: string;
}

export interface SecurityOverviewData {
  account: {
    username: string;
    name: string;
    email: string;
    isActive: boolean;
    singleAdminEnforced: boolean;
    totalAccounts: number;
    lastLoginAt: string | null;
    lastFailedLoginAt: string | null;
    passwordChangedAt: string | null;
    failedLoginAttempts: number;
    isLocked: boolean;
    lockUntil: string | null;
  };
  policy: {
    sessionDurationHours: number;
    maxLoginAttempts: number;
    lockoutMinutes: number;
    minPasswordLength: number;
  };
  failedLogins24h: number;
  recentEvents: Array<{
    id: string;
    actorUsername: string;
    action: string;
    module: string;
    targetId: string | null;
    result: 'Success' | 'Failure';
    details: string;
    ipAddress: string | null;
    createdAt: string;
  }>;
}

export const systemService = {
  async getHealth(): Promise<SystemHealthData> {
    const res = await apiRequest<ApiSuccess<SystemHealthData>>('/api/system/health');
    return res.data;
  },

  async getSecurityOverview(): Promise<SecurityOverviewData> {
    const res = await apiRequest<ApiSuccess<SecurityOverviewData>>('/api/system/security-overview');
    return res.data;
  },

  async listActivityLogs(params: {
    page?: number;
    limit?: number;
    search?: string;
    module?: string;
    result?: string;
    fromDate?: string;
    toDate?: string;
  } = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const res = await apiRequest<
      ApiSuccess<{ items: ActivityLogEntry[]; pagination: PaginationMeta }>
    >(`/api/system/activity-logs${suffix}`);
    return res.data;
  },

  async listBackups(): Promise<BackupRecordItem[]> {
    const res = await apiRequest<ApiSuccess<{ items: BackupRecordItem[] }>>('/api/system/backups');
    return res.data.items;
  },

  async createBackup() {
    const res = await apiRequest<ApiSuccess<{ backup: BackupRecordItem }>>(
      '/api/system/backups',
      { method: 'POST' }
    );
    return { backup: res.data.backup, message: res.message || 'Backup created.' };
  },

  async deleteBackup(backupId: string) {
    const res = await apiRequest<ApiSuccess<null>>(
      `/api/system/backups/${encodeURIComponent(backupId)}`,
      { method: 'DELETE' }
    );
    return res.message || 'Backup deleted.';
  },

  async restoreBackup(backupId: string, confirmation: string) {
    const res = await apiRequest<
      ApiSuccess<{ preRestoreBackupId: string; restoredCounts: Record<string, number> }>
    >(`/api/system/backups/${encodeURIComponent(backupId)}/restore`, {
      method: 'POST',
      body: { confirmation },
    });
    return { message: res.message || 'Database restored.', data: res.data };
  },

  downloadBackupUrl(backupId: string): string {
    return `${API_BASE_URL}/api/system/backups/${encodeURIComponent(backupId)}/download`;
  },

  async resetDatabase(payload: {
    currentPassword: string;
    confirmPassword: string;
    confirmation: string;
  }) {
    const res = await apiRequest<
      ApiSuccess<{
        preResetBackupId: string | null;
        deletedCounts: Record<string, number>;
        totalDeleted: number;
        resetCounters: number;
        preservedCollections: string[];
        preservedAdminCount: number;
      }>
    >('/api/system/reset-database', {
      method: 'POST',
      body: payload,
    });
    return {
      message: res.message || 'Database reset complete.',
      data: res.data,
    };
  },
};
