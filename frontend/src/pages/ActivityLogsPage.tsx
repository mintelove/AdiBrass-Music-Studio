import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { systemService, type ActivityLogEntry } from '../services/systemService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import type { PaginationMeta } from '../types/artist';
import { cn } from '../utils/cn';

const MODULES = ['auth', 'artists', 'projects', 'appointments', 'finance', 'settings', 'backup', 'restore'];

export const ActivityLogsPage: React.FC = () => {
  const { t, formatDateTime } = usePreferences();

  const [items, setItems] = useState<ActivityLogEntry[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await systemService.listActivityLogs({
        page,
        limit: 25,
        search: search.trim() || undefined,
        module: moduleFilter || undefined,
        result: resultFilter || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setItems(data.items);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load activity logs.');
    } finally {
      setLoading(false);
    }
  }, [page, search, moduleFilter, resultFilter, fromDate, toDate]);

  useEffect(() => {
    const timer = window.setTimeout(loadLogs, 250);
    return () => window.clearTimeout(timer);
  }, [loadLogs]);

  const exportCsv = () => {
    const rows = [
      ['Timestamp', 'Actor', 'Module', 'Action', 'Target ID', 'Result', 'Details'],
      ...items.map((i) => [
        i.createdAt,
        i.actorUsername,
        i.module,
        i.action,
        i.targetId || '',
        i.result,
        i.details || '',
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'adibrass-activity-logs.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">{t('logs.title')}</h2>
          <p className="mt-1 text-sm text-zinc-400">{t('logs.subtitle')}</p>
        </div>
        <button type="button" onClick={exportCsv} className="studio-btn-ghost text-xs">
          <Download className="h-4 w-4" />
          <span>CSV</span>
        </button>
      </div>

      <GlassCard className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/80" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('logs.searchPlaceholder')}
            className="studio-input pl-9 text-xs"
          />
        </div>

        <select
          value={moduleFilter}
          onChange={(e) => {
            setModuleFilter(e.target.value);
            setPage(1);
          }}
          className="studio-input text-xs"
        >
          <option value="">All Modules</option>
          {MODULES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <select
          value={resultFilter}
          onChange={(e) => {
            setResultFilter(e.target.value);
            setPage(1);
          }}
          className="studio-input text-xs"
        >
          <option value="">All Results</option>
          <option value="Success">Success</option>
          <option value="Failure">Failure</option>
        </select>

        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
          className="studio-input text-xs"
        />

        <input
          type="date"
          value={toDate}
          onChange={(e) => {
            setToDate(e.target.value);
            setPage(1);
          }}
          className="studio-input text-xs"
        />
      </GlassCard>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <GlassCard className="overflow-hidden">
        {loading ? (
          <div className="p-12 flex justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-neon" />
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-zinc-400">
            <ShieldCheck className="mx-auto h-9 w-9 text-emerald-500/40 mb-2" />
            {t('common.noResults')}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-black/30 border-b border-emerald-500/15 text-[11px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Module</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Result</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-500/10">
                  {items.map((entry) => (
                    <tr key={entry.id} className="hover:bg-emerald-500/[0.03]">
                      <td className="px-4 py-3 text-xs text-zinc-400 whitespace-nowrap">
                        {formatDateTime(entry.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-xs text-emerald-300 font-medium">
                        {entry.actorUsername}
                      </td>
                      <td className="px-4 py-3 text-xs uppercase text-zinc-400">{entry.module}</td>
                      <td className="px-4 py-3 text-xs font-mono text-white">{entry.action}</td>
                      <td className="px-4 py-3 text-xs font-mono text-zinc-400">
                        {entry.targetId || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.5 text-[10px] font-medium',
                            entry.result === 'Success'
                              ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-300'
                              : 'border-rose-500/35 bg-rose-500/12 text-rose-300'
                          )}
                        >
                          {entry.result}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-400 max-w-xs truncate">
                        {entry.details || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between px-4 py-3 border-t border-emerald-500/15 bg-black/20 text-xs text-zinc-400">
              <span>
                {items.length} / {pagination.total}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
};
