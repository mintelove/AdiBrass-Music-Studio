import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Bell,
  Clock3,
  Database,
  HardDrive,
  Loader2,
  RefreshCw,
  Server,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { systemService, type SystemHealthData } from '../services/systemService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}h ${m}m ${s}s`;
}

export const SystemHealthPage: React.FC = () => {
  const { t } = usePreferences();
  const [health, setHealth] = useState<SystemHealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setHealth(await systemService.getHealth());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to fetch system health.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">{t('health.title')}</h2>
          <p className="mt-1 text-sm text-zinc-400">{t('health.subtitle')}</p>
        </div>

        <button type="button" onClick={loadHealth} className="studio-btn-ghost text-xs">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading && !health ? (
        <div className="p-16 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
        </div>
      ) : (
        health && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <GlassCard className="p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-400">
                <Server className="h-4 w-4 text-emerald-neon" />
                <span>Backend API</span>
              </div>
              <div className="font-display text-xl font-bold text-emerald-neon capitalize">
                {health.api.status}
              </div>
              <div className="text-xs text-zinc-400">Version: v{health.api.version}</div>
            </GlassCard>

            <GlassCard className="p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-400">
                <Database className="h-4 w-4 text-emerald-neon" />
                <span>MongoDB Atlas</span>
              </div>
              <div
                className={`font-display text-xl font-bold ${
                  health.database.connected ? 'text-emerald-neon' : 'text-amber-300'
                }`}
              >
                {health.database.connected ? 'Connected' : health.database.state}
              </div>
              <div className="text-xs text-zinc-400">
                DB: {health.database.databaseName}
                {health.database.pingMs !== null && ` • ${health.database.pingMs}ms ping`}
              </div>
            </GlassCard>

            <GlassCard className="p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-400">
                <Activity className="h-4 w-4 text-emerald-neon" />
                <span>Server Uptime</span>
              </div>
              <div className="font-mono text-xl font-bold text-white">
                {formatUptime(health.api.uptimeSeconds)}
              </div>
              <div className="text-xs text-zinc-400">Frontend: v1.0.0</div>
            </GlassCard>

            <GlassCard className="p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-400">
                <Clock3 className="h-4 w-4 text-emerald-neon" />
                <span>Timezone</span>
              </div>
              <div className="font-display text-lg font-bold text-white">{health.timezone}</div>
              <div className="text-xs text-zinc-400">Canonical storage: UTC</div>
            </GlassCard>

            <GlassCard className="p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-400">
                <Bell className="h-4 w-4 text-emerald-neon" />
                <span>Notifications & FCM</span>
              </div>
              <div
                className={`font-display text-lg font-bold ${
                  health.notifications.fcmConfigured ? 'text-emerald-neon' : 'text-amber-300'
                }`}
              >
                {health.notifications.fcmConfigured ? 'FCM Active' : 'FCM Not Configured'}
              </div>
              <div className="text-xs text-zinc-400">
                {health.notifications.activeDevices} device(s) •{' '}
                {health.notifications.pendingReminders} pending reminder(s)
              </div>
            </GlassCard>

            <GlassCard className="p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-zinc-400">
                <HardDrive className="h-4 w-4 text-emerald-neon" />
                <span>Backup Subsystem</span>
              </div>
              <div
                className={`font-display text-lg font-bold ${
                  health.backup.writable ? 'text-emerald-neon' : 'text-rose-400'
                }`}
              >
                {health.backup.writable ? 'Ready' : 'Not Writable'}
              </div>
              <div className="text-xs text-zinc-400">
                {health.backup.archiveCount} archive(s) • {health.backup.mode}
              </div>
            </GlassCard>
          </div>
        )
      )}
    </div>
  );
};
