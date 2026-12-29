import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CalendarPlus,
  Check,
  Copy,
  Eye,
  Loader2,
  PhoneCall,
  Search,
  User,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { appointmentService } from '../services/appointmentService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import type { MusicProject } from '../types/project';
import { formatETB } from '../utils/money';

export const UnscheduledProjectsPage: React.FC = () => {
  const { t, formatDate } = usePreferences();
  const [projects, setProjects] = useState<MusicProject[]>([]);
  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadUnscheduled = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await appointmentService.getUnscheduledProjects({
        search: search.trim() || undefined,
        priority: priority || undefined,
        limit: 50,
      });
      setProjects(data.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load unscheduled projects.');
    } finally {
      setLoading(false);
    }
  }, [search, priority]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadUnscheduled();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loadUnscheduled]);

  const handleCopyPhone = async (id: string, phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            {t('workflow.unscheduledProjects')}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Active projects awaiting manual phone contact and final recording appointment booking.
          </p>
        </div>

        <Link to="/appointments/new" className="studio-btn-primary self-start sm:self-center">
          <CalendarPlus className="h-4 w-4" />
          <span>{t('workflow.scheduleNew')}</span>
        </Link>
      </div>

      <GlassCard className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/80" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project, artist name, phone, or ID..."
            className="studio-input pl-10"
          />
        </div>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="studio-input sm:w-44"
        >
          <option value="">All Priorities</option>
          <option value="Urgent">{t('status.Urgent')}</option>
          <option value="Normal">{t('status.Normal')}</option>
        </select>
      </GlassCard>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="p-16 flex flex-col items-center gap-3 text-zinc-400">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
          <span className="text-sm">{t('common.loading')}</span>
        </div>
      ) : projects.length === 0 ? (
        <GlassCard className="p-12 text-center text-sm text-zinc-400">
          All active projects currently have scheduled appointments.
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {projects.map((p) => {
            const phone = p.artist?.phoneNumber || '';
            const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : '#';
            return (
              <GlassCard key={p.id} hoverable className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link
                        to={`/projects/${p.projectId}`}
                        className="font-display font-semibold text-base text-white hover:text-emerald-neon"
                      >
                        {p.projectName}
                      </Link>
                      <div className="text-xs font-mono text-emerald-400">{p.projectId}</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge value={p.priority} />
                      <StatusBadge value={p.status} />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300">
                    <span className="font-medium">{p.artist?.fullName || p.artistId}</span>
                    <span className="text-emerald-300">{phone || '—'}</span>
                    <span>{p.genreName}</span>
                    <StatusBadge value={p.projectType} />
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-black/30 border border-emerald-500/10 p-2.5 text-xs">
                    <div>
                      <div className="text-[10px] text-zinc-500 uppercase">Registered</div>
                      <div className="text-zinc-200 truncate">
                        {formatDate((p.registrationDate || p.createdAt).slice(0, 10))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500 uppercase">Total</div>
                      <div className="text-zinc-200 truncate">{formatETB(p.totalProjectPrice)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500 uppercase">Balance</div>
                      <div className="text-amber-300 truncate">{formatETB(p.remainingBalance)}</div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {phone && (
                    <>
                      <a
                        href={telHref}
                        className="studio-btn-ghost flex-1 py-2 text-xs min-w-[110px]"
                      >
                        <PhoneCall className="h-3.5 w-3.5 text-emerald-neon" />
                        <span>{t('workflow.callArtist')}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyPhone(p.id, phone)}
                        className="studio-btn-ghost px-3 py-2 text-xs"
                        title={t('workflow.copyPhone')}
                      >
                        {copiedId === p.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-neon" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </>
                  )}
                  <Link
                    to={`/projects/${p.projectId}`}
                    className="studio-btn-ghost px-3 py-2 text-xs"
                    title={t('common.view')}
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    to={`/artists/${p.artistId}`}
                    className="studio-btn-ghost px-3 py-2 text-xs"
                    title={t('common.artist')}
                  >
                    <User className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    to={`/appointments/new?artistId=${encodeURIComponent(
                      p.artistId
                    )}&projectId=${encodeURIComponent(p.projectId)}`}
                    className="studio-btn-primary flex-1 py-2 text-xs min-w-[130px]"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    <span>{t('workflow.scheduleNew')}</span>
                  </Link>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
