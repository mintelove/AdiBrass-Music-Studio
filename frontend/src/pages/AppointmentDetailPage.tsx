import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Edit3,
  Loader2,
  PhoneCall,
  Play,
  User,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DualDatePicker } from '../components/DualDatePicker';
import { appointmentService } from '../services/appointmentService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import {
  CONTACT_STATUSES,
  type Appointment,
  type AppointmentStatus,
  type ContactStatus,
} from '../types/appointment';

const notifyAppointmentsUpdated = () => {
  window.dispatchEvent(new Event('adibrass:appointments-updated'));
};

export const AppointmentDetailPage: React.FC = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { t, formatDate, formatDateTime, formatTime } = usePreferences();

  const [apt, setApt] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [rescheduleOpen, setRescheduleOpen] = useState(
    () => searchParams.get('action') === 'reschedule'
  );
  const [newDate, setNewDate] = useState('');
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');
  const [reason, setReason] = useState('');

  const [cancelOpen, setCancelOpen] = useState(false);

  const loadAppointment = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await appointmentService.getById(id);
      setApt(data);
      setNewDate(data.appointmentDate);
      setNewStart(data.startTime);
      setNewEnd(data.endTime);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load appointment.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAppointment();
  }, [loadAppointment]);

  const handleStatus = async (status: AppointmentStatus) => {
    if (!apt) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await appointmentService.updateStatus(apt.appointmentId, status);
      setApt(res.appointment);
      setFeedback(res.message);
      notifyAppointmentsUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Status update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleContactStatus = async (contactStatus: ContactStatus) => {
    if (!apt) return;
    setBusy(true);
    setError(null);
    try {
      const res = await appointmentService.updateContactStatus(apt.appointmentId, contactStatus);
      setApt(res.appointment);
      setFeedback(res.message);
      notifyAppointmentsUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Contact status update failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apt) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await appointmentService.reschedule(apt.appointmentId, {
        appointmentDate: newDate,
        startTime: newStart,
        endTime: newEnd,
        reason: reason.trim(),
      });
      setApt(res.appointment);
      setFeedback(res.message);
      setRescheduleOpen(false);
      setReason('');
      notifyAppointmentsUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Reschedule failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!apt) return;
    setBusy(true);
    setError(null);
    try {
      const res = await appointmentService.cancel(apt.appointmentId, 'Cancelled by producer');
      setApt(res.appointment);
      setFeedback(res.message);
      setCancelOpen(false);
      notifyAppointmentsUpdated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Cancellation failed.');
      setCancelOpen(false);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center gap-3 text-zinc-400">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
        <span>{t('common.loading')}</span>
      </div>
    );
  }

  if (!apt) {
    return (
      <GlassCard className="p-8 text-center space-y-3">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
        <p className="text-white font-semibold">{error || 'Appointment not found'}</p>
        <Link to="/recording-queue" className="studio-btn-ghost inline-flex">
          <ArrowLeft className="h-4 w-4" />
          <span>{t('common.back')}</span>
        </Link>
      </GlassCard>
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
        to="/recording-queue"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-neon"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>{t('common.back')}</span>
      </Link>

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

      <GlassCard glow className="p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {apt.projectNameSnapshot}
              </h2>
              <StatusBadge value={apt.appointmentStatus} />
              <StatusBadge value={apt.priority} />
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300">
              <span className="font-mono text-emerald-300 font-semibold">{apt.appointmentId}</span>
              <span>{apt.appointmentType}</span>
              <span>{apt.studioRoom}</span>
              <span>{apt.genreName}</span>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm pt-1">
              <span className="text-emerald-neon font-semibold">
                {t('calendar.ethiopian')}: {formatDate(apt.appointmentDate, 'ethiopian')}
              </span>
              <span className="text-zinc-300">
                {t('calendar.gregorian')}: {formatDate(apt.appointmentDate, 'gregorian')}
              </span>
              <span className="font-mono text-white">
                {formatTime(apt.startTime)} – {formatTime(apt.endTime)} ({apt.durationMinutes} min)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {apt.artistPhoneSnapshot && (
              <a
                href={`tel:${apt.artistPhoneSnapshot.replace(/[^\d+]/g, '')}`}
                className="studio-btn-ghost text-xs"
              >
                <PhoneCall className="h-4 w-4 text-emerald-neon" />
                <span>{t('workflow.callArtist')}</span>
              </a>
            )}
            <Link to={`/appointments/${apt.appointmentId}/edit`} className="studio-btn-ghost text-xs">
              <Edit3 className="h-4 w-4" />
              <span>{t('common.edit')}</span>
            </Link>
            {apt.appointmentStatus !== 'Cancelled' && (
              <button
                type="button"
                onClick={() => setRescheduleOpen((v) => !v)}
                className="studio-btn-ghost text-xs"
              >
                <CalendarClock className="h-4 w-4 text-amber-300" />
                <span>{t('workflow.reschedule')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Workflow action buttons */}
        {apt.appointmentStatus !== 'Cancelled' && (
          <div className="pt-4 border-t border-emerald-500/15 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatus('Confirmed')}
              className="studio-btn-ghost text-xs"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>{t('workflow.confirmArtist')}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatus('Artist Arrived')}
              className="studio-btn-ghost text-xs"
            >
              <UserCheck className="h-4 w-4 text-cyan-300" />
              <span>{t('workflow.markArrived')}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatus('Recording Started')}
              className="studio-btn-ghost text-xs"
            >
              <Play className="h-4 w-4 text-emerald-neon" />
              <span>{t('workflow.startRecording')}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatus('Recording Completed')}
              className="studio-btn-primary text-xs"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{t('workflow.completeRecording')}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setCancelOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 min-h-[44px]"
            >
              <XCircle className="h-4 w-4" />
              <span>{t('workflow.cancelAppointment')}</span>
            </button>
          </div>
        )}
      </GlassCard>

      {/* Inline Reschedule Panel */}
      {rescheduleOpen && (
        <GlassCard className="p-6 border-amber-500/30 space-y-4">
          <h3 className="font-display text-lg font-semibold text-white">
            {t('workflow.reschedule')}
          </h3>
          <form onSubmit={handleReschedule} className="space-y-4">
            <DualDatePicker value={newDate} onChange={setNewDate} label="New Date" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input
                type="time"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                className="studio-input"
              />
              <input
                type="time"
                value={newEnd}
                onChange={(e) => setNewEnd(e.target.value)}
                className="studio-input"
              />
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for reschedule..."
                className="studio-input"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleOpen(false)}
                className="studio-btn-ghost"
              >
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={busy} className="studio-btn-primary">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save New Slot</span>
              </button>
            </div>
          </form>
        </GlassCard>
      )}

      {/* Artist, Project & Contact Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <GlassCard className="p-5 space-y-2 text-sm">
          <div className="text-xs uppercase tracking-wider text-zinc-500">Artist</div>
          <Link
            to={`/artists/${apt.artistId}`}
            className="font-display font-semibold text-white hover:text-emerald-neon flex items-center gap-2"
          >
            <User className="h-4 w-4 text-emerald-400" />
            <span>{apt.artistNameSnapshot}</span>
          </Link>
          <div className="text-xs font-mono text-emerald-400">{apt.artistId}</div>
          <div className="text-xs text-zinc-300">{apt.artistPhoneSnapshot}</div>
        </GlassCard>

        <GlassCard className="p-5 space-y-2 text-sm">
          <div className="text-xs uppercase tracking-wider text-zinc-500">Project</div>
          <Link
            to={`/projects/${apt.projectId}`}
            className="font-display font-semibold text-white hover:text-emerald-neon block"
          >
            {apt.projectNameSnapshot}
          </Link>
          <div className="flex flex-wrap gap-1.5">
            <span className="text-xs font-mono text-emerald-400">{apt.projectId}</span>
            <StatusBadge value={apt.projectType} />
          </div>
        </GlassCard>

        <GlassCard className="p-5 space-y-2.5 text-sm">
          <div className="text-xs uppercase tracking-wider text-zinc-500">Contact Confirmation</div>
          <StatusBadge value={apt.contactStatus} />
          <select
            value={apt.contactStatus}
            disabled={busy || apt.appointmentStatus === 'Cancelled'}
            onChange={(e) => handleContactStatus(e.target.value as ContactStatus)}
            className="studio-input text-xs py-2 min-h-[40px]"
          >
            {CONTACT_STATUSES.map((cs) => (
              <option key={cs} value={cs}>
                {t(`status.${cs}`, cs)}
              </option>
            ))}
          </select>
        </GlassCard>
      </div>

      {/* History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <GlassCard className="p-5 space-y-3">
          <h3 className="font-display font-semibold text-white">Status History</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {[...(apt.statusHistory || [])].reverse().map((h, i) => (
              <div
                key={`${h.changedAt}-${i}`}
                className="rounded-xl bg-black/30 border border-emerald-500/10 p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge value={h.status} />
                  <span className="text-[10px] text-zinc-500">
                    {formatDateTime(h.changedAt)}
                  </span>
                </div>
                {h.note && <p className="text-zinc-400">{h.note}</p>}
              </div>
            ))}
          </div>
        </GlassCard>

        <GlassCard className="p-5 space-y-3">
          <h3 className="font-display font-semibold text-white">Reschedule History</h3>
          {!apt.rescheduleHistory?.length ? (
            <p className="text-xs text-zinc-500">This appointment has not been rescheduled.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {[...apt.rescheduleHistory].reverse().map((r, i) => (
                <div
                  key={`${r.changedAt}-${i}`}
                  className="rounded-xl bg-black/30 border border-amber-500/15 p-3 text-xs space-y-1"
                >
                  <div className="text-zinc-300">
                    <span className="line-through text-zinc-500">
                      {formatDate(r.previousDate)} {formatTime(r.previousStartTime)}
                    </span>{' '}
                    →{' '}
                    <span className="text-emerald-300">
                      {formatDate(r.newDate)} {formatTime(r.newStartTime)}
                    </span>
                  </div>
                  {r.reason && <p className="text-zinc-400">{r.reason}</p>}
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title={t('workflow.cancelAppointment')}
        description={`Cancel ${apt.appointmentId} for ${apt.artistNameSnapshot}? The record will be preserved in history and the project will return to Unscheduled Projects.`}
        confirmLabel={t('workflow.cancelAppointment')}
        destructive
        loading={busy}
        onConfirm={handleCancel}
        onCancel={() => setCancelOpen(false)}
      />
    </motion.div>
  );
};
