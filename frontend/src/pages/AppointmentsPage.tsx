import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  Eye,
  Loader2,
  PhoneCall,
  Play,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { DualCalendarToggle } from '../components/DualCalendarToggle';
import { appointmentService } from '../services/appointmentService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import {
  APPOINTMENT_STATUSES,
  CONTACT_STATUSES,
  type Appointment,
  type AppointmentStatus,
  type ContactStatus,
} from '../types/appointment';

type WorkflowTab = 'today' | 'upcoming' | 'completed' | 'all';

export const AppointmentsPage: React.FC = () => {
  const { t, formatDate, formatTime } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: WorkflowTab =
    rawTab === 'upcoming' || rawTab === 'completed' || rawTab === 'all' ? rawTab : 'today';

  const [items, setItems] = useState<Appointment[]>([]);
  const [todayDate, setTodayDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState<'' | 'Normal' | 'Urgent'>('');
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | ''>('');
  const [contactFilter, setContactFilter] = useState<ContactStatus | ''>('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'today') {
        const res = await appointmentService.getToday();
        setTodayDate(res.date);
        setItems(res.items);
      } else if (activeTab === 'upcoming') {
        const res = await appointmentService.getUpcoming({
          search: search.trim() || undefined,
          priority,
          appointmentStatus: statusFilter,
          contactStatus: contactFilter,
          limit: 50,
        });
        setItems(res.items);
      } else if (activeTab === 'completed') {
        const res = await appointmentService.getCompleted({
          search: search.trim() || undefined,
          limit: 50,
        });
        setItems(res.items);
      } else {
        const res = await appointmentService.list({
          search: search.trim() || undefined,
          priority,
          appointmentStatus: statusFilter,
          contactStatus: contactFilter,
          limit: 50,
        });
        setItems(res.items);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, priority, statusFilter, contactFilter]);

  useEffect(() => {
    const timer = window.setTimeout(loadData, 200);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const handleQuickStatus = async (aptId: string, nextStatus: AppointmentStatus) => {
    setError(null);
    setFeedback(null);
    try {
      const res = await appointmentService.updateStatus(aptId, nextStatus);
      setFeedback(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update status.');
    }
  };

  const setTab = (tab: WorkflowTab) => {
    setSearchParams(tab === 'today' ? {} : { tab });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">{t('workflow.title')}</h2>
          <p className="mt-1 text-sm text-zinc-400">
            {activeTab === 'today' && todayDate
              ? `${t('workflow.todaySessions')} — ${formatDate(todayDate)}`
              : 'Manage daily recording queue, upcoming bookings, and completed sessions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <DualCalendarToggle />
          <Link to="/appointments/new" className="studio-btn-primary">
            <CalendarPlus className="h-4 w-4" />
            <span>{t('workflow.scheduleNew')}</span>
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'today', label: t('workflow.todaySessions') },
            { id: 'upcoming', label: t('workflow.upcomingSessions') },
            { id: 'completed', label: t('workflow.completedSessions') },
            { id: 'all', label: t('nav.appointments') },
          ] as Array<{ id: WorkflowTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTab(tab.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold border transition-all min-h-[40px] ${
              activeTab === tab.id
                ? 'bg-emerald-500/15 text-emerald-neon border-emerald-400/40'
                : 'bg-white/[0.03] text-zinc-400 border-emerald-500/15 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}

        <Link
          to="/workflow/unscheduled"
          className="rounded-xl px-4 py-2 text-xs font-semibold border border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 min-h-[40px] inline-flex items-center"
        >
          {t('workflow.unscheduledProjects')}
        </Link>
      </div>

      {/* Filters for upcoming / all / completed */}
      {activeTab !== 'today' && (
        <GlassCard className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/80" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`${t('common.search')}...`}
              className="studio-input pl-9 text-xs"
            />
          </div>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as '' | 'Normal' | 'Urgent')}
            className="studio-input text-xs"
          >
            <option value="">All Priorities</option>
            <option value="Normal">{t('status.Normal')}</option>
            <option value="Urgent">{t('status.Urgent')}</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as AppointmentStatus | '')}
            className="studio-input text-xs"
          >
            <option value="">All Appointment Statuses</option>
            {APPOINTMENT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`, s)}
              </option>
            ))}
          </select>
          <select
            value={contactFilter}
            onChange={(e) => setContactFilter(e.target.value as ContactStatus | '')}
            className="studio-input text-xs"
          >
            <option value="">All Contact Statuses</option>
            {CONTACT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`, s)}
              </option>
            ))}
          </select>
        </GlassCard>
      )}

      {feedback && (
        <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-neon" />
            <span>{feedback}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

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
      ) : items.length === 0 ? (
        <GlassCard className="p-12 text-center space-y-3">
          <Clock3 className="mx-auto h-10 w-10 text-emerald-500/40" />
          <h3 className="font-display text-lg font-semibold text-white">
            {t('calendar.noSessions')}
          </h3>
          <Link to="/appointments/new" className="studio-btn-primary inline-flex">
            <CalendarPlus className="h-4 w-4" />
            <span>{t('workflow.scheduleNew')}</span>
          </Link>
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {items.map((apt) => (
            <GlassCard key={apt.id} hoverable className="p-4 sm:p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
                  <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-center shrink-0 sm:min-w-[140px]">
                    <div className="text-[11px] text-emerald-300 font-medium">
                      {formatDate(apt.appointmentDate)}
                    </div>
                    <div className="mt-0.5 font-mono text-xs font-bold text-white tabular-nums">
                      {formatTime(apt.startTime)} – {formatTime(apt.endTime)}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/appointments/${apt.appointmentId}`}
                        className="font-display font-semibold text-base text-white hover:text-emerald-neon"
                      >
                        {apt.projectNameSnapshot}
                      </Link>
                      <StatusBadge value={apt.appointmentStatus} />
                      <StatusBadge value={apt.priority} />
                    </div>

                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-300">
                      <span className="font-mono text-emerald-400">{apt.appointmentId}</span>
                      <Link
                        to={`/artists/${apt.artistId}`}
                        className="hover:text-emerald-300 font-medium"
                      >
                        {apt.artistNameSnapshot}
                      </Link>
                      <span className="text-zinc-400">{apt.artistPhoneSnapshot}</span>
                      <span className="text-zinc-400">{apt.genreName}</span>
                      <StatusBadge value={apt.projectType} />
                      <StatusBadge value={apt.contactStatus} />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {apt.artistPhoneSnapshot && (
                    <a
                      href={`tel:${apt.artistPhoneSnapshot.replace(/[^\d+]/g, '')}`}
                      className="studio-btn-ghost px-3 py-2 text-xs"
                      title={t('workflow.callArtist')}
                    >
                      <PhoneCall className="h-3.5 w-3.5 text-emerald-neon" />
                    </a>
                  )}
                  {['Scheduled', 'Confirmed', 'Rescheduled'].includes(apt.appointmentStatus) && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(apt.appointmentId, 'Artist Arrived')}
                      className="studio-btn-ghost px-3 py-2 text-xs"
                    >
                      <UserCheck className="h-3.5 w-3.5 text-cyan-300" />
                      <span className="hidden sm:inline">{t('workflow.markArrived')}</span>
                    </button>
                  )}
                  {['Confirmed', 'Artist Arrived'].includes(apt.appointmentStatus) && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(apt.appointmentId, 'Recording Started')}
                      className="studio-btn-ghost px-3 py-2 text-xs"
                    >
                      <Play className="h-3.5 w-3.5 text-emerald-neon" />
                      <span className="hidden sm:inline">{t('workflow.startRecording')}</span>
                    </button>
                  )}
                  {apt.appointmentStatus === 'Recording Started' && (
                    <button
                      type="button"
                      onClick={() => handleQuickStatus(apt.appointmentId, 'Recording Completed')}
                      className="studio-btn-primary px-3 py-2 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{t('workflow.completeRecording')}</span>
                    </button>
                  )}
                  <Link
                    to={`/appointments/${apt.appointmentId}`}
                    className="studio-btn-ghost px-3 py-2 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{t('common.view')}</span>
                  </Link>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
};
