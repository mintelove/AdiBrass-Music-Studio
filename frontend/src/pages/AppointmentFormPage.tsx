import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, Loader2, Save } from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { ArtistSearchPicker } from '../components/ArtistSearchPicker';
import { DualDatePicker } from '../components/DualDatePicker';
import { artistService } from '../services/artistService';
import { appointmentService } from '../services/appointmentService';
import { usePreferences } from '../contexts/PreferencesContext';
import { useFeedback } from '../contexts/FeedbackContext';
import { ApiError } from '../services/api';
import { getAddisAbabaTodayStr } from '../utils/ethiopianCalendar';
import {
  APPOINTMENT_TYPES,
  CONTACT_STATUSES,
  type AppointmentType,
  type ContactStatus,
} from '../types/appointment';
import type { ArtistSearchResult } from '../types/artist';
import type { MusicProject } from '../types/project';

export const AppointmentFormPage: React.FC = () => {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, defaultStudioRoom } = usePreferences();
  const { showSuccess } = useFeedback();

  const [selectedArtist, setSelectedArtist] = useState<ArtistSearchResult | null>(null);
  const [artistProjects, setArtistProjects] = useState<MusicProject[]>([]);
  const [projectId, setProjectId] = useState(searchParams.get('projectId') || '');

  const [appointmentDate, setAppointmentDate] = useState(
    searchParams.get('date') || getAddisAbabaTodayStr()
  );
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [appointmentType, setAppointmentType] = useState<AppointmentType>('Single Recording');
  const [priority, setPriority] = useState<'Normal' | 'Urgent'>('Normal');
  const [studioRoom, setStudioRoom] = useState(defaultStudioRoom || 'Main Studio Room');
  const [contactStatus, setContactStatus] = useState<ContactStatus>('Not Contacted');
  const [producerNotes, setProducerNotes] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderMinutes, setReminderMinutes] = useState('60');

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-fill artist from query param
  useEffect(() => {
    const qArtist = searchParams.get('artistId');
    if (!isEditing && qArtist) {
      artistService
        .getById(qArtist)
        .then(({ artist }) => {
          setSelectedArtist({
            id: artist.id,
            artistId: artist.artistId,
            fullName: artist.fullName,
            phoneNumber: artist.phoneNumber,
            preferredGenre: artist.preferredGenre,
            preferredGenreId: artist.preferredGenreId,
            status: artist.status,
            totalProjects: artist.totalProjects,
            outstandingBalance: artist.outstandingBalance,
          });
        })
        .catch(() => {});
    }
  }, [isEditing, searchParams]);

  // Load projects belonging to selected artist
  useEffect(() => {
    if (!selectedArtist) {
      setArtistProjects([]);
      return;
    }
    artistService
      .getProjects(selectedArtist.artistId)
      .then((list) => {
        setArtistProjects(
          list.filter((p) => !['Completed', 'Cancelled'].includes(p.status))
        );
      })
      .catch(() => setArtistProjects([]));
  }, [selectedArtist]);

  // Edit mode load
  useEffect(() => {
    if (!isEditing || !id) return;
    setLoading(true);
    appointmentService
      .getById(id)
      .then((apt) => {
        setSelectedArtist({
          id: apt.artistObjectId,
          artistId: apt.artistId,
          fullName: apt.artistNameSnapshot,
          phoneNumber: apt.artistPhoneSnapshot,
          preferredGenre: apt.genreName,
          preferredGenreId: apt.genreId,
          status: 'Active',
          totalProjects: 1,
          outstandingBalance: 0,
        });
        setProjectId(apt.projectId);
        setAppointmentDate(apt.appointmentDate);
        setStartTime(apt.startTime);
        setEndTime(apt.endTime);
        setAppointmentType(apt.appointmentType);
        setPriority(apt.priority);
        setStudioRoom(apt.studioRoom);
        setContactStatus(apt.contactStatus);
        setProducerNotes(apt.producerNotes || '');
        setReminderEnabled(Boolean(apt.reminderSettings?.enabled));
        setReminderMinutes(String(apt.reminderSettings?.minutesBefore ?? 60));
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Unable to load appointment.');
      })
      .finally(() => setLoading(false));
  }, [id, isEditing]);

  const selectedProject = artistProjects.find((p) => p.projectId === projectId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isEditing && !selectedArtist) {
      setError('Please select a registered artist.');
      return;
    }
    if (!isEditing && !projectId) {
      setError('Please select a project belonging to the selected artist.');
      return;
    }
    if (endTime <= startTime) {
      setError('End time must be after start time.');
      return;
    }

    setSaving(true);
    try {
      const reminderSettings = {
        enabled: reminderEnabled,
        minutesBefore: Math.max(0, Number.parseInt(reminderMinutes, 10) || 60),
      };

      if (isEditing && id) {
        const res = await appointmentService.update(id, {
          appointmentDate,
          startTime,
          endTime,
          appointmentType,
          priority,
          studioRoom: studioRoom.trim() || 'Main Studio Room',
          contactStatus,
          producerNotes: producerNotes.trim(),
          reminderSettings,
        });
        showSuccess('success.scheduleUpdated', res.appointment.artistNameSnapshot);
        window.dispatchEvent(new Event('adibrass:appointments-updated'));
        navigate(`/appointments/${res.appointment.appointmentId}`, { replace: true });
      } else {
        const res = await appointmentService.create({
          artistId: selectedArtist!.artistId,
          projectId,
          appointmentDate,
          startTime,
          endTime,
          appointmentType,
          priority,
          studioRoom: studioRoom.trim() || 'Main Studio Room',
          contactStatus,
          producerNotes: producerNotes.trim(),
          reminderSettings,
        });
        showSuccess('success.appointmentScheduled', res.appointment.artistNameSnapshot);
        window.dispatchEvent(new Event('adibrass:appointments-updated'));
        navigate(`/appointments/${res.appointment.appointmentId}`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save appointment.');
    } finally {
      setSaving(false);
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-4xl"
    >
      <div>
        <Link
          to={isEditing && id ? `/appointments/${id}` : '/recording-queue'}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-neon mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t('common.back')}</span>
        </Link>
        <h2 className="font-display text-2xl font-bold text-white">
          {isEditing ? `Edit Appointment ${id}` : t('workflow.scheduleNew')}
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Pick a date in Ethiopian or Gregorian mode. Canonical UTC timestamps are stored in
          Africa/Addis_Ababa time with conflict protection.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <GlassCard className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="space-y-4">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-emerald-400">
              1. {t('common.artist')} & {t('common.project')}
            </h3>
            <ArtistSearchPicker
              selectedArtist={selectedArtist}
              onSelect={(artist) => {
                setSelectedArtist(artist);
                setProjectId('');
              }}
              disabled={isEditing}
            />

            {!isEditing && selectedArtist && (
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Select Artist Project *
                </label>
                {artistProjects.length === 0 ? (
                  <p className="text-xs text-amber-300">
                    No active projects found for this artist. Create a project first.
                  </p>
                ) : (
                  <select
                    value={projectId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProjectId(val);
                      const proj = artistProjects.find((p) => p.projectId === val);
                      if (proj) {
                        setPriority(proj.priority);
                        setAppointmentType(
                          proj.projectType === 'Album' ? 'Album Recording' : 'Single Recording'
                        );
                      }
                    }}
                    className="studio-input"
                  >
                    <option value="">Choose a project...</option>
                    {artistProjects.map((p) => (
                      <option key={p.id} value={p.projectId}>
                        {p.projectId} — {p.projectName} ({p.projectType} • {p.genreName})
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {selectedProject && (
              <div className="rounded-xl bg-black/30 border border-emerald-500/15 px-4 py-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300">
                <span>Type: <strong className="text-emerald-300">{selectedProject.projectType}</strong></span>
                <span>Genre: <strong className="text-white">{selectedProject.genreName}</strong></span>
                <span>Status: <strong className="text-cyan-300">{selectedProject.status}</strong></span>
              </div>
            )}
          </section>

          <section className="space-y-4 pt-5 border-t border-emerald-500/15">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-emerald-400">
              2. Date, Time & Room (Africa/Addis_Ababa)
            </h3>

            <DualDatePicker
              value={appointmentDate}
              onChange={setAppointmentDate}
              label="Appointment Date"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Start Time *
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="studio-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  End Time *
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="studio-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Studio Room
                </label>
                <input
                  type="text"
                  value={studioRoom}
                  onChange={(e) => setStudioRoom(e.target.value)}
                  placeholder="Main Studio Room"
                  className="studio-input"
                />
              </div>
            </div>
          </section>

          <section className="space-y-4 pt-5 border-t border-emerald-500/15">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-emerald-400">
              3. Session Details & Contact Confirmation
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Appointment Type
                </label>
                <select
                  value={appointmentType}
                  onChange={(e) => setAppointmentType(e.target.value as AppointmentType)}
                  className="studio-input"
                >
                  {APPOINTMENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  {t('common.priority')}
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'Normal' | 'Urgent')}
                  className="studio-input"
                >
                  <option value="Normal">{t('status.Normal')}</option>
                  <option value="Urgent">{t('status.Urgent')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Artist Contact Status
                </label>
                <select
                  value={contactStatus}
                  onChange={(e) => setContactStatus(e.target.value as ContactStatus)}
                  className="studio-input"
                >
                  {CONTACT_STATUSES.map((cs) => (
                    <option key={cs} value={cs}>
                      {t(`status.${cs}`, cs)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <label className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-black/30 px-4 py-3 text-sm text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                  className="h-4 w-4 accent-emerald-400"
                />
                <span>Enable session reminder</span>
              </label>
              <select
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(e.target.value)}
                disabled={!reminderEnabled}
                className="studio-input text-sm disabled:opacity-50"
              >
                <option value="30">30 minutes before</option>
                <option value="60">1 hour before</option>
                <option value="120">2 hours before</option>
                <option value="1440">1 day before</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                Producer Notes
              </label>
              <textarea
                rows={3}
                value={producerNotes}
                onChange={(e) => setProducerNotes(e.target.value)}
                placeholder="Booth setup, microphone preferences, artist instructions..."
                className="studio-input min-h-[88px] resize-y"
              />
            </div>
          </section>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <Link to="/recording-queue" className="studio-btn-ghost">
              {t('common.cancel')}
            </Link>
            <button type="submit" disabled={saving} className="studio-btn-primary">
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{isEditing ? t('common.save') : t('workflow.scheduleNew')}</span>
            </button>
          </div>
        </form>
      </GlassCard>
    </motion.div>
  );
};
