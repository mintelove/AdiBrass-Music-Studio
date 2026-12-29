import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  CreditCard,
  Disc3,
  Edit3,
  FolderKanban,
  Loader2,
  MapPin,
  Music4,
  Phone,
  Plus,
  RefreshCw,
  UserCircle2,
  Wallet,
  Zap,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ScheduleAppointmentPopup } from '../components/ScheduleAppointmentPopup';
import { ArtistCompleteEditor } from '../components/ArtistCompleteEditor';
import { artistService } from '../services/artistService';
import { appointmentService } from '../services/appointmentService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import type { Artist, ArtistPaymentRecord } from '../types/artist';
import type { MusicProject } from '../types/project';
import type { Appointment } from '../types/appointment';
import { formatETB } from '../utils/money';
import { cn } from '../utils/cn';

export const ArtistProfilePage: React.FC = () => {
  const { id } = useParams();
  const { t, formatDate, formatDateTime, formatTime } = usePreferences();
  const [artist, setArtist] = useState<Artist | null>(null);
  const [projects, setProjects] = useState<MusicProject[]>([]);
  const [payments, setPayments] = useState<ArtistPaymentRecord[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Unified Add / Reschedule popup state
  const [schedulePopupOpen, setSchedulePopupOpen] = useState(false);
  const [schedulePopupTarget, setSchedulePopupTarget] = useState<Appointment | null>(null);

  // Inline Complete Profile Editor (reuses the single original payment fields inside section 4)
  const [editingComplete, setEditingComplete] = useState(false);

  // Fully Paid confirmation state
  const [confirmFullyPaidOpen, setConfirmFullyPaidOpen] = useState(false);
  const [markingFullyPaid, setMarkingFullyPaid] = useState(false);

  const primaryProject = projects[0] || null;
  const isFullyPaid =
    Boolean(primaryProject) &&
    (Number(artist?.outstandingBalance ?? primaryProject?.remainingBalance ?? 0) === 0 &&
      (primaryProject?.paymentStatus === 'Paid' || primaryProject?.paymentStatus === 'Overpaid' || (primaryProject?.totalProjectPrice || 0) > 0));

  const handleConfirmFullyPaid = async () => {
    if (!artist || !primaryProject || markingFullyPaid) return;
    setMarkingFullyPaid(true);
    setError(null);
    try {
      const res = await artistService.markFullyPaid(artist.artistId, {
        projectId: primaryProject.projectId,
        reason: 'Marked as Fully Paid from Artist Profile',
      });
      setConfirmFullyPaidOpen(false);
      setFeedback(res.message);
      window.dispatchEvent(new CustomEvent('adibrass:payments-updated'));
      await loadAll();
    } catch (err) {
      setConfirmFullyPaidOpen(false);
      setError(err instanceof ApiError ? err.message : 'Could not mark artist as Fully Paid.');
    } finally {
      setMarkingFullyPaid(false);
    }
  };

  const loadAll = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [artistData, projectsData, paymentsData, aptsData] = await Promise.all([
        artistService.getById(id),
        artistService.getProjects(id),
        artistService.getPayments(id),
        appointmentService.list({ artistId: id, limit: 50 }),
      ]);
      setArtist(artistData.artist);
      setProjects(projectsData);
      setPayments(paymentsData.items);
      setAppointments(aptsData.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load artist profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const openReschedule = (apt: Appointment) => {
    setSchedulePopupTarget(apt);
    setSchedulePopupOpen(true);
    setError(null);
  };

  const openAddSchedule = () => {
    setSchedulePopupTarget(null);
    setSchedulePopupOpen(true);
    setError(null);
  };

  const activeAppointment =
    appointments.find((a) => !['Cancelled', 'No Show', 'Recording Completed'].includes(a.appointmentStatus)) ||
    appointments[0] ||
    null;

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
        <span>Loading artist profile...</span>
      </div>
    );
  }

  if (error || !artist) {
    return (
      <GlassCard className="p-8 text-center space-y-3">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
        <h3 className="font-display text-lg font-semibold text-white">
          {error || 'Artist not found'}
        </h3>
        <Link to="/artists" className="studio-btn-ghost inline-flex">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Directory</span>
        </Link>
      </GlassCard>
    );
  }

  if (editingComplete) {
    return (
      <ArtistCompleteEditor
        artist={artist}
        projects={projects}
        payments={payments}
        appointments={appointments}
        onCancel={() => setEditingComplete(false)}
        onSaved={(msg) => {
          setEditingComplete(false);
          setFeedback(msg);
          void loadAll();
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <Link
        to="/artists"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-neon"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Artist Directory</span>
      </Link>

      {/* Profile Header */}
      <GlassCard glow className="p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            {artist.profilePicture ? (
              <img
                src={artist.profilePicture}
                alt={artist.fullName}
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover border border-emerald-400/40 shrink-0"
              />
            ) : (
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-black border border-emerald-400/40 flex items-center justify-center text-emerald-neon shrink-0">
                <UserCircle2 className="h-10 w-10" />
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
                  {artist.fullName}
                </h2>
                <StatusBadge value={artist.status} />
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300">
                <span className="font-mono text-emerald-300 font-semibold">{artist.artistId}</span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-emerald-400" />
                  {artist.phoneNumber}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Music4 className="h-3.5 w-3.5 text-emerald-400" />
                  {artist.preferredGenre}
                </span>
                {artist.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                    {artist.city}
                  </span>
                )}
              </div>

              <p className="text-[11px] text-zinc-500">
                Registered on {formatDate((artist.registrationDate || artist.createdAt).slice(0, 10))}
                {artist.originalRegistrationDate &&
                  artist.originalRegistrationDate.slice(0, 10) !==
                    (artist.registrationDate || artist.createdAt).slice(0, 10) && (
                    <span className="ml-2 text-zinc-400">
                      (Original: {formatDate(artist.originalRegistrationDate.slice(0, 10))})
                    </span>
                  )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {activeAppointment ? (
              <button
                type="button"
                data-testid="profile-reschedule-btn"
                onClick={() => openReschedule(activeAppointment)}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400/55 bg-amber-500/18 px-4 py-2.5 text-sm font-bold text-amber-200 hover:bg-amber-500/28 min-h-[44px]"
              >
                <RefreshCw className="h-4 w-4" />
                <span>{t('schedule.rescheduleBtn')}</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="profile-add-schedule-btn"
                onClick={openAddSchedule}
                className="inline-flex items-center gap-2 rounded-xl dash-badge-green px-4 py-2.5 text-sm font-bold min-h-[44px]"
              >
                <CalendarPlus className="h-4 w-4" />
                <span>{t('schedule.addSchedule')}</span>
              </button>
            )}
            <button
              type="button"
              data-testid="profile-complete-edit-btn"
              onClick={() => {
                setFeedback(null);
                setEditingComplete(true);
              }}
              className="studio-btn-ghost"
            >
              <Edit3 className="h-4 w-4" />
              <span>Edit Profile</span>
            </button>
            <Link
              to={`/payments?artistId=${encodeURIComponent(artist.artistId)}`}
              className="studio-btn-ghost"
            >
              <CreditCard className="h-4 w-4 text-emerald-neon" />
              <span>Record Payment</span>
            </Link>
            <Link
              to={`/projects/new?artistId=${encodeURIComponent(artist.artistId)}`}
              className="studio-btn-primary"
            >
              <Plus className="h-4 w-4" />
              <span>Create New Project</span>
            </Link>
          </div>
        </div>
      </GlassCard>

      {/* Financial Summary Cards (Real MongoDB values — edit via Edit Profile → 4. Financial Information) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="font-display text-sm sm:text-base font-bold uppercase tracking-wider text-emerald-300">
              Financial Summary
            </h3>
            {isFullyPaid && (
              <span
                data-testid="artist-fully-paid-badge"
                className="inline-flex items-center gap-1 rounded-full border border-emerald-400/60 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-neon shadow-[0_0_16px_rgba(0,255,102,0.28)]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Fully Paid</span>
              </span>
            )}
          </div>

          {primaryProject && !isFullyPaid && (
            <button
              type="button"
              data-testid="mark-fully-paid-btn"
              onClick={() => setConfirmFullyPaidOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/65 bg-gradient-to-r from-emerald-600/85 to-[#00cc55]/85 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-[0_0_22px_rgba(0,255,102,0.3)] hover:brightness-110 active:scale-[0.98] transition-all min-h-[40px] cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>✓ Mark as Fully Paid</span>
            </button>
          )}
        </div>

        <ConfirmDialog
          open={confirmFullyPaidOpen}
          title="Mark as Fully Paid?"
          description={
            primaryProject
              ? `Mark ${artist.fullName} (${primaryProject.projectName}) as Fully Paid and set Remaining Payment to 0 ETB? Current Remaining Payment: ${formatETB(primaryProject.remainingBalance)}.`
              : ''
          }
          warning="Financial Integrity: This updates payment status to Fully Paid without creating a fake payment transaction or adding unrecorded income to financial reports. To log actual received money, use 'Record Payment' instead."
          confirmLabel="✓ Mark as Fully Paid"
          loading={markingFullyPaid}
          onConfirm={() => void handleConfirmFullyPaid()}
          onCancel={() => !markingFullyPaid && setConfirmFullyPaidOpen(false)}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <GlassCard className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 uppercase tracking-wider">
            <span>Total Payment</span>
            <Disc3 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
            {formatETB(artist.totalProjectValue)}
          </div>
        </GlassCard>
        <GlassCard className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 uppercase tracking-wider">
            <span>Initial Payment</span>
            <Wallet className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-cyan-300 tabular-nums">
            {formatETB(projects[0]?.initialPayment ?? 0)}
          </div>
        </GlassCard>
        <GlassCard className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 uppercase tracking-wider">
            <span>Remaining Payment</span>
            <CreditCard className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-amber-300 tabular-nums">
            {formatETB(artist.outstandingBalance)}
          </div>
        </GlassCard>
        <GlassCard className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 uppercase tracking-wider">
            <span>Total Amount Paid</span>
            <FolderKanban className="h-4 w-4 text-emerald-neon" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-emerald-neon tabular-nums">
            {formatETB(artist.totalAmountPaid)}
          </div>
        </GlassCard>
        </div>
      </div>

      {/* Artist Information */}
      <GlassCard className="p-6">
        <h3 className="font-display text-lg font-semibold text-white mb-4">
          Artist Information
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">Primary Phone</div>
            <div className="mt-1 text-zinc-200">{artist.phoneNumber}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">Secondary Phone</div>
            <div className="mt-1 text-zinc-200">{artist.secondaryPhoneNumber || '—'}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">Email Address</div>
            <div className="mt-1 text-zinc-200">{artist.email || '—'}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">City / Location</div>
            <div className="mt-1 text-zinc-200">{artist.city || '—'}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">Gender</div>
            <div className="mt-1 text-zinc-200">{artist.gender || '—'}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">Preferred Language</div>
            <div className="mt-1 text-zinc-200">{artist.preferredLanguage || '—'}</div>
          </div>
          <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-emerald-500/10">
            <div className="text-[11px] uppercase tracking-wider text-zinc-500">Notes</div>
            <div className="mt-1 text-zinc-300 whitespace-pre-wrap">{artist.notes || 'No notes recorded.'}</div>
          </div>
        </div>
      </GlassCard>

      {/* Project History */}
      <GlassCard id="projects" className="overflow-hidden">
        <div className="px-6 py-4 border-b border-emerald-500/15 flex items-center justify-between gap-3">
          <h3 className="font-display text-lg font-semibold text-white">
            Project History ({projects.length})
          </h3>
          <Link
            to={`/projects/new?artistId=${encodeURIComponent(artist.artistId)}`}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-neon"
          >
            + Add Project
          </Link>
        </div>

        {projects.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-400">
            No music projects linked to this artist yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-black/30 text-[11px] uppercase tracking-wider text-zinc-400 border-b border-emerald-500/10">
                <tr>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Genre</th>
                  <th className="px-5 py-3">Created</th>
                  <th className="px-5 py-3 text-right">Total Price</th>
                  <th className="px-5 py-3 text-right">Paid</th>
                  <th className="px-5 py-3 text-right">Balance</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-500/10">
                {projects.map((p) => (
                  <tr key={p.id} className="hover:bg-emerald-500/[0.04]">
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/projects/${p.projectId}`}
                        className="font-medium text-white hover:text-emerald-neon block"
                      >
                        {p.projectName}
                      </Link>
                      <span className="font-mono text-[11px] text-emerald-400">{p.projectId}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={p.projectType} />
                    </td>
                    <td className="px-5 py-3.5 text-zinc-300">{p.genreName}</td>
                    <td className="px-5 py-3.5 text-xs text-zinc-400 whitespace-nowrap">
                      {formatDate((p.registrationDate || p.createdAt).slice(0, 10))}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap tabular-nums">
                      {formatETB(p.totalProjectPrice)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-emerald-300 whitespace-nowrap tabular-nums">
                      {formatETB(p.totalPaymentsReceived)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-amber-300 whitespace-nowrap tabular-nums">
                      {formatETB(p.remainingBalance)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {feedback && (
        <div className="rounded-xl border border-[#00FF66]/45 bg-[#003B20]/65 px-4 py-2.5 text-sm text-[#b7ffcf]">
          {feedback}
        </div>
      )}

      {/* Schedule History & Reschedule Section */}
      <GlassCard className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <h3 className="font-display text-lg font-semibold text-white flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-cyan-300" />
            <span>{t('schedule.historyTitle')} ({appointments.length})</span>
          </h3>
          {activeAppointment && (
            <button
              type="button"
              onClick={() => openReschedule(activeAppointment)}
              className="rounded-xl border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t('schedule.rescheduleBtn')}</span>
            </button>
          )}
        </div>

        {appointments.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <span className="inline-flex items-center rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300">
              {t('schedule.pending')}
            </span>
            <p className="text-xs text-zinc-400">{t('schedule.noHistory')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {appointments.map((apt) => {
              const isUrgent = apt.priority === 'Urgent';
              return (
                <div
                  key={apt.id}
                  className={cn(
                    'rounded-2xl border p-4 space-y-2.5',
                    isUrgent ? 'dash-signal-urgent' : 'dash-signal-normal'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center rounded-md border border-cyan-400/45 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                          {t('schedule.initialBadge')}
                        </span>
                        <span className="text-xs font-bold text-zinc-300">{t('schedule.currentSchedule')}:</span>
                        <span className="font-display text-sm font-bold text-white">
                          {formatDate(apt.appointmentDate)}
                        </span>
                        <span className="font-mono text-xs text-zinc-200">
                          {formatTime(apt.startTime)} – {formatTime(apt.endTime)}
                        </span>
                        <span className={cn('inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold', isUrgent ? 'dash-badge-red' : 'dash-badge-green')}>
                          {isUrgent && <Zap className="h-3 w-3" />}
                          {t(`status.${apt.priority}`)}
                        </span>
                        <StatusBadge value={apt.appointmentStatus} />
                      </div>
                      <p className="text-[11px] text-zinc-300">
                        {apt.projectNameSnapshot} • {apt.genreName} • {apt.studioRoom} •{' '}
                        <span className="text-zinc-400">
                          {t('schedule.createdOn')}: {formatDateTime(apt.createdAt)}
                        </span>
                      </p>
                      {apt.producerNotes && (
                        <p className="text-[11px] text-amber-200/90">
                          {t('schedule.noteLabel')}: {apt.producerNotes}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openReschedule(apt)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>{t('workflow.reschedule')}</span>
                    </button>
                  </div>

                  {apt.rescheduleHistory && apt.rescheduleHistory.length > 0 && (
                    <div className="border-t border-white/15 pt-2 space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider font-bold text-zinc-300">
                        {t('schedule.previousSchedule')} ({apt.rescheduleHistory.length})
                      </div>
                      {apt.rescheduleHistory.map((h, i) => (
                        <div key={i} className="text-[11px] text-zinc-200 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="line-through text-zinc-400">
                            {formatDate(h.previousDate)} {formatTime(h.previousStartTime)}
                          </span>
                          <span>→</span>
                          <span className="font-semibold text-white">
                            {formatDate(h.newDate)} {formatTime(h.newStartTime)}
                          </span>
                          {h.reason && <span className="text-amber-300">({h.reason})</span>}
                          <span className="text-[10px] text-zinc-400">
                            • {formatDateTime(h.changedAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* Payment History */}
      <GlassCard id="payments" className="overflow-hidden">
        <div className="px-6 py-4 border-b border-emerald-500/15 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-white">
            Payment History ({payments.length})
          </h3>
          <span className="text-[11px] text-zinc-500">
            Showing initial registration payments • Full ledger in Phase 5
          </span>
        </div>

        {payments.length === 0 ? (
          <div className="p-8 text-center text-sm text-zinc-400">
            No payment records recorded yet for this artist.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-black/30 text-[11px] uppercase tracking-wider text-zinc-400 border-b border-emerald-500/10">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Project</th>
                  <th className="px-5 py-3 text-right">Amount Paid</th>
                  <th className="px-5 py-3">Method</th>
                  <th className="px-5 py-3">Receipt #</th>
                  <th className="px-5 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-500/10">
                {payments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="px-5 py-3.5 text-xs text-zinc-400 whitespace-nowrap">
                      {formatDateTime(pay.paymentDate)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/projects/${pay.projectId}`}
                        className="text-white hover:text-emerald-neon font-medium"
                      >
                        {pay.projectName}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 text-right text-emerald-300 font-medium whitespace-nowrap tabular-nums">
                      {formatETB(pay.amountPaid)}
                    </td>
                    <td className="px-5 py-3.5 text-zinc-300 text-xs">{pay.paymentMethod}</td>
                    <td className="px-5 py-3.5 text-zinc-500 text-xs font-mono">
                      {pay.receiptNumber || '—'}
                    </td>
                    <td className="px-5 py-3.5 text-zinc-400 text-xs">{pay.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      <ScheduleAppointmentPopup
        open={schedulePopupOpen}
        artistId={artist.artistId}
        artistName={artist.fullName}
        existingAppointment={schedulePopupTarget}
        onClose={() => setSchedulePopupOpen(false)}
        onSaved={async (_apt, msg) => {
          setFeedback(msg);
          await loadAll();
        }}
      />
    </motion.div>
  );
};
