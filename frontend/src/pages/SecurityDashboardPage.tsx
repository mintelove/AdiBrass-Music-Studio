import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { systemService, type SecurityOverviewData } from '../services/systemService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import { cn } from '../utils/cn';

export const SecurityDashboardPage: React.FC = () => {
  const { t, formatDateTime } = usePreferences();
  const [data, setData] = useState<SecurityOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await systemService.getSecurityOverview());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load security overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">{t('security.title')}</h2>
          <p className="mt-1 text-sm text-zinc-400">{t('security.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/profile" className="studio-btn-ghost text-xs">
            <KeyRound className="h-4 w-4 text-emerald-neon" />
            <span>{t('security.changePassword')}</span>
          </Link>
          <button type="button" onClick={load} className="studio-btn-ghost text-xs">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="p-16 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
        </div>
      ) : (
        data && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <GlassCard className="p-5 space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-zinc-400">
                  <ShieldCheck className="h-4 w-4 text-emerald-neon" />
                  <span>{t('security.singleAdmin')}</span>
                </div>
                <div className="font-display text-lg font-bold text-emerald-neon">
                  {data.account.singleAdminEnforced ? t('security.enforced') : 'Warning'}
                </div>
                <div className="text-xs text-zinc-400">
                  @{data.account.username} • {data.account.totalAccounts} account
                </div>
              </GlassCard>

              <GlassCard className="p-5 space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  {t('security.lockStatus')}
                </div>
                <div
                  className={cn(
                    'font-display text-lg font-bold flex items-center gap-1.5',
                    data.account.isLocked ? 'text-rose-400' : 'text-emerald-300'
                  )}
                >
                  {data.account.isLocked ? <ShieldAlert className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  <span>{data.account.isLocked ? 'Locked' : 'Active'}</span>
                </div>
                <div className="text-xs text-zinc-400">
                  {data.account.failedLoginAttempts} / {data.policy.maxLoginAttempts} attempts
                </div>
              </GlassCard>

              <GlassCard className="p-5 space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  {t('security.lastLogin')}
                </div>
                <div className="text-sm font-semibold text-white">
                  {formatDateTime(data.account.lastLoginAt)}
                </div>
                <div className="text-xs text-zinc-400">
                  Failed (24h): {data.failedLogins24h}
                </div>
              </GlassCard>

              <GlassCard className="p-5 space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider text-zinc-400">
                  {t('security.passwordChanged')}
                </div>
                <div className="text-sm font-semibold text-white">
                  {formatDateTime(data.account.passwordChangedAt)}
                </div>
                <div className="text-xs text-zinc-400">
                  Session TTL: {data.policy.sessionDurationHours}h • Min len: {data.policy.minPasswordLength}
                </div>
              </GlassCard>
            </div>

            <GlassCard className="overflow-hidden">
              <div className="px-5 py-4 border-b border-emerald-500/15 flex items-center justify-between">
                <h3 className="font-display font-semibold text-white">
                  {t('security.recentEvents')}
                </h3>
                <Link to="/system/activity-logs" className="text-xs text-emerald-400 hover:text-emerald-neon">
                  {t('common.view')}
                </Link>
              </div>
              <div className="divide-y divide-emerald-500/10">
                {data.recentEvents.length === 0 ? (
                  <div className="p-8 text-center text-sm text-zinc-400">{t('common.noResults')}</div>
                ) : (
                  data.recentEvents.map((ev) => (
                    <div key={ev.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-white">{ev.action}</span>
                          <span
                            className={cn(
                              'rounded-full border px-2 py-0.5 text-[10px]',
                              ev.result === 'Success'
                                ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300'
                                : 'border-rose-500/35 bg-rose-500/12 text-rose-300'
                            )}
                          >
                            {ev.result}
                          </span>
                        </div>
                        <div className="text-zinc-400">
                          {ev.actorUsername} • {ev.module}
                          {ev.details && ` — ${ev.details}`}
                        </div>
                      </div>
                      <span className="text-zinc-500">{formatDateTime(ev.createdAt)}</span>
                    </div>
                  ))
                )}
              </div>
            </GlassCard>
          </>
        )
      )}
    </div>
  );
};
