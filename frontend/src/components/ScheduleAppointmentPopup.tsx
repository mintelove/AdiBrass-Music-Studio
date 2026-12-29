import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, CalendarPlus, Loader2, Music2, RefreshCw, X, Zap } from 'lucide-react';
import { DualDatePicker } from './DualDatePicker';
import { artistService } from '../services/artistService';
import { appointmentService } from '../services/appointmentService';
import { usePreferences } from '../contexts/PreferencesContext';
import { useFeedback } from '../contexts/FeedbackContext';
import { ApiError } from '../services/api';
import { getAddisAbabaTodayStr } from '../utils/ethiopianCalendar';
import type { Appointment } from '../types/appointment';
import type { MusicProject } from '../types/project';
import { cn } from '../utils/cn';

interface ScheduleAppointmentPopupProps {
  open: boolean;
  artistId: string;
  artistName: string;
  existingAppointment?: Appointment | null;
  onClose: () => void;
  onSaved?: (appointment: Appointment, message: string) => void;
}

/**
 * Reusable transparent glassmorphism popup for BOTH:
 * - Add Schedule (when artist has no active appointment yet)
 * - Reschedule Appointment (updates existing appointment, preserves history, NO duplicates!)
 */
export const ScheduleAppointmentPopup: React.FC<ScheduleAppointmentPopupProps> = ({
  open,
  artistId,
  artistName,
  existingAppointment = null,
  onClose,
  onSaved,
}) => {
  const { t } = usePreferences();
  const { showSuccess } = useFeedback();
  const todayStr = getAddisAbabaTodayStr();
  const isReschedule = Boolean(existingAppointment);

  const [projects, setProjects] = useState<MusicProject[]>([]);
  const [projectId, setProjectId] = useState('');
  const [date, setDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:30');
  const [priority, setPriority] = useState<'Normal' | 'Urgent'>('Normal');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNote('');
    if (existingAppointment) {
      setProjectId(existingAppointment.projectId);
      setDate(existingAppointment.appointmentDate);
      setStartTime(existingAppointment.startTime);
      setEndTime(existingAppointment.endTime);
      setPriority(existingAppointment.priority || 'Normal');
    } else {
      setDate(todayStr);
      setStartTime('10:00');
      setEndTime('11:30');
      setPriority('Normal');
      artistService
        .getProjects(artistId)
        .then((list) => {
          setProjects(list);
          if (list.length > 0) setProjectId(list[0].projectId);
        })
        .catch(() => setProjects([]));
    }
  }, [open, artistId, existingAppointment, todayStr]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isUrgent = priority === 'Urgent';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (endTime <= startTime) {
      setError('End time must be after start time.');
      return;
    }
    setSaving(true);
    try {
      if (existingAppointment) {
        const res = await appointmentService.reschedule(existingAppointment.appointmentId, {
          appointmentDate: date,
          startTime,
          endTime,
          priority,
          reason: note.trim(),
        });
        showSuccess('success.scheduleUpdated', artistName);
        window.dispatchEvent(new Event('adibrass:appointments-updated'));
        onSaved?.(res.appointment, res.message);
        onClose();
      } else {
        if (!projectId) {
          setError('Please select a project for this artist.');
          setSaving(false);
          return;
        }
        const selectedProj = projects.find((p) => p.projectId === projectId);
        const res = await appointmentService.create({
          artistId,
          projectId,
          appointmentDate: date,
          startTime,
          endTime,
          appointmentType:
            selectedProj?.projectType === 'Album' ? 'Album Recording' : 'Single Recording',
          priority,
          producerNotes: note.trim(),
        });
        showSuccess('success.appointmentScheduled', artistName);
        window.dispatchEvent(new Event('adibrass:appointments-updated'));
        onSaved?.(res.appointment, res.message);
        onClose();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save appointment.');
    } finally {
      setSaving(false);
    }
  };

  const modal = (
    <div
      data-testid="schedule-popup-backdrop"
      className="fixed inset-0 z-[9200] flex items-center justify-center p-3 sm:p-6 bg-black/68 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'glass-popup-surface cal-popover-surface w-full max-w-lg max-h-[88dvh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden transition-colors',
          isUrgent ? 'dash-signal-urgent' : 'dash-signal-normal'
        )}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={cn('h-9 w-9 rounded-xl border flex items-center justify-center shrink-0', isUrgent ? 'dash-icon-red' : 'dash-icon-green')}>
              {isUrgent ? <Zap className="h-4 w-4" /> : isReschedule ? <RefreshCw className="h-4 w-4" /> : <CalendarPlus className="h-4 w-4" />}
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-base sm:text-lg font-bold text-white truncate">
                {isReschedule ? t('schedule.rescheduleBtn') : t('schedule.addSchedule')}
              </h3>
              <p className="text-xs text-zinc-300 truncate">{artistName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-9 w-9 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {error && (
            <div className="rounded-xl border border-[#FF1744]/55 bg-[#3B000B]/70 px-3 py-2 text-xs text-rose-200 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!isReschedule && projects.length > 0 && (
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-300 mb-1">
                {t('common.project')}
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="studio-input text-xs min-h-[42px]"
              >
                {projects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.projectName} ({p.projectType})
                  </option>
                ))}
              </select>
            </div>
          )}

          <DualDatePicker
            label={t('schedule.currentSchedule')}
            value={date}
            onChange={setDate}
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-300 mb-1">
                {t('quick.startTime')}
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="studio-input text-sm min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-300 mb-1">
                {t('quick.endTime')}
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="studio-input text-sm min-h-[42px]"
              />
            </div>
          </div>

          {/* Bold Green Normal / Red Urgent Musical Signal Selector */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPriority('Normal')}
              className={cn(
                'rounded-xl border px-3 py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 min-h-[42px] transition-all',
                !isUrgent ? 'dash-badge-green ring-2 ring-[#00FF66]/60' : 'studio-surface-subtle text-zinc-300'
              )}
            >
              <Music2 className="h-4 w-4" />
              <span>{t('status.Normal')}</span>
            </button>
            <button
              type="button"
              onClick={() => setPriority('Urgent')}
              className={cn(
                'rounded-xl border px-3 py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 min-h-[42px] transition-all',
                isUrgent ? 'dash-badge-red ring-2 ring-[#FF1744]/60' : 'studio-surface-subtle text-zinc-300'
              )}
            >
              <Zap className="h-4 w-4" />
              <span>{t('status.Urgent')}</span>
            </button>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-zinc-300 mb-1">
              {isReschedule ? t('schedule.rescheduleReason') : t('quick.notes')}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isReschedule ? t('schedule.rescheduleReason') : t('quick.notesPlaceholder')}
              className="studio-input text-xs min-h-[42px]"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={saving}
              className={cn(
                'flex-1 rounded-xl font-extrabold text-sm py-2.5 min-h-[44px] inline-flex items-center justify-center gap-2 transition-all disabled:opacity-50',
                isUrgent
                  ? 'bg-[#FF1744] text-white hover:bg-[#ff335a] shadow-[0_0_20px_rgba(255,23,68,0.45)]'
                  : 'bg-[#00FF66] text-[#04140b] hover:bg-[#33ff85] shadow-[0_0_20px_rgba(0,255,102,0.4)]'
              )}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{t('schedule.confirmAppointment')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="studio-btn-ghost px-4 text-sm min-h-[44px]"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : null;
};
