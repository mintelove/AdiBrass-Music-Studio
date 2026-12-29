import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Disc3,
  Edit3,
  Loader2,
  Music,
  Plus,
  Trash2,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { projectService } from '../services/projectService';
import { genreService } from '../services/genreService';
import { ApiError } from '../services/api';
import {
  PROJECT_STATUSES,
  TRACK_STATUSES,
  type AlbumTrack,
  type MusicProject,
  type ProjectStatus,
  type TrackStatus,
} from '../types/project';
import type { MusicGenre } from '../types/genre';
import { formatDuration, formatETB } from '../utils/money';
import { usePreferences } from '../contexts/PreferencesContext';

export const ProjectDetailPage: React.FC = () => {
  const { formatDate, formatDateTime } = usePreferences();
  const { id } = useParams();
  const [project, setProject] = useState<MusicProject | null>(null);
  const [genres, setGenres] = useState<MusicGenre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Status updater
  const [nextStatus, setNextStatus] = useState<ProjectStatus>('Registered');
  const [statusNote, setStatusNote] = useState('');
  const [statusSaving, setStatusSaving] = useState(false);

  // Track editor
  const [editingTrack, setEditingTrack] = useState<AlbumTrack | null>(null);
  const [trackName, setTrackName] = useState('');
  const [trackGenreId, setTrackGenreId] = useState('');
  const [trackHours, setTrackHours] = useState('0');
  const [trackMinutes, setTrackMinutes] = useState('4');
  const [trackStatus, setTrackStatus] = useState<TrackStatus>('Pending');
  const [trackNotes, setTrackNotes] = useState('');
  const [trackSaving, setTrackSaving] = useState(false);

  const [removeTrackTarget, setRemoveTrackTarget] = useState<AlbumTrack | null>(null);
  const [removingTrack, setRemovingTrack] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [proj, genreList] = await Promise.all([
        projectService.getById(id),
        genreService.list(),
      ]);
      setProject(proj);
      setNextStatus(proj.status);
      setGenres(genreList);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load project details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    setStatusSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await projectService.updateStatus(project.projectId, nextStatus, statusNote.trim());
      setProject(res.project);
      setStatusNote('');
      setFeedback(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update status.');
    } finally {
      setStatusSaving(false);
    }
  };

  const resetTrackForm = () => {
    setEditingTrack(null);
    setTrackName('');
    setTrackGenreId('');
    setTrackHours('0');
    setTrackMinutes('4');
    setTrackStatus('Pending');
    setTrackNotes('');
  };

  const handleSaveTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    if (!trackName.trim()) {
      setError('Track name cannot be empty.');
      return;
    }
    setTrackSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const payload = {
        trackName: trackName.trim(),
        genreId: trackGenreId || null,
        estimatedDuration: {
          hours: Math.max(0, Number.parseInt(trackHours, 10) || 0),
          minutes: Math.max(0, Math.min(59, Number.parseInt(trackMinutes, 10) || 0)),
        },
        status: trackStatus,
        notes: trackNotes.trim(),
      };
      const res = editingTrack
        ? await projectService.updateTrack(project.projectId, editingTrack.trackId, payload)
        : await projectService.addTrack(project.projectId, payload);
      setProject(res.project);
      setFeedback(res.message);
      resetTrackForm();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save track.');
    } finally {
      setTrackSaving(false);
    }
  };

  const handleMoveTrack = async (index: number, direction: -1 | 1) => {
    if (!project) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= project.tracks.length) return;
    const nextOrder = [...project.tracks];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIdx, 0, moved);

    setError(null);
    try {
      const res = await projectService.reorderTracks(
        project.projectId,
        nextOrder.map((t) => t.trackId)
      );
      setProject(res.project);
      setFeedback(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reorder tracks.');
    }
  };

  const handleConfirmRemoveTrack = async () => {
    if (!project || !removeTrackTarget) return;
    setRemovingTrack(true);
    try {
      const res = await projectService.deleteTrack(project.projectId, removeTrackTarget.trackId);
      setProject(res.project);
      setFeedback(res.message);
      setRemoveTrackTarget(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to remove track.');
      setRemoveTrackTarget(null);
    } finally {
      setRemovingTrack(false);
    }
  };

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center gap-3 text-zinc-400">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
        <span>Loading project details...</span>
      </div>
    );
  }

  if (!project) {
    return (
      <GlassCard className="p-8 text-center space-y-3">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
        <h3 className="font-display text-lg font-semibold text-white">
          {error || 'Project not found'}
        </h3>
        <Link to="/music-projects" className="studio-btn-ghost inline-flex">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Projects</span>
        </Link>
      </GlassCard>
    );
  }

  const activeGenres = genres.filter((g) => g.status === 'Active');

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <Link
        to="/music-projects"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-neon"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Back to Music Projects</span>
      </Link>

      {feedback && (
        <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-neon shrink-0" />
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

      {/* Header */}
      <GlassCard glow className="p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-neon shrink-0">
              {project.projectType === 'Album' ? (
                <Disc3 className="h-7 w-7" />
              ) : (
                <Music className="h-7 w-7" />
              )}
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  {project.projectName}
                </h2>
                <StatusBadge value={project.projectType} />
                <StatusBadge value={project.priority} />
                <StatusBadge value={project.status} />
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-300">
                <span className="font-mono text-emerald-300 font-semibold">
                  {project.projectId}
                </span>
                <span>Genre: {project.genreName}</span>
                <span>Duration: {formatDuration(project.estimatedDuration)}</span>
                <span>
                  Registered: {formatDate((project.registrationDate || project.createdAt).slice(0, 10))}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <User className="h-3.5 w-3.5 text-emerald-400" />
                <Link
                  to={`/artists/${project.artistId}`}
                  className="text-emerald-300 hover:text-emerald-neon font-medium"
                >
                  {project.artist?.fullName || project.artistId} ({project.artistId})
                </Link>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              to={`/payments?artistId=${encodeURIComponent(project.artistId)}&projectId=${encodeURIComponent(project.projectId)}`}
              className="studio-btn-primary"
            >
              <CreditCard className="h-4 w-4" />
              <span>Record Payment</span>
            </Link>
            <Link to={`/projects/${project.projectId}/edit`} className="studio-btn-ghost">
              <Edit3 className="h-4 w-4" />
              <span>Edit Project</span>
            </Link>
            <Link to={`/artists/${project.artistId}`} className="studio-btn-ghost">
              <User className="h-4 w-4" />
              <span>Artist Profile</span>
            </Link>
          </div>
        </div>
      </GlassCard>

      {/* Financials (ETB) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <GlassCard className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 uppercase tracking-wider">
            <span>Total {project.projectType} Price</span>
            <Disc3 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
            {formatETB(project.totalProjectPrice)}
          </div>
        </GlassCard>
        <GlassCard className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 uppercase tracking-wider">
            <span>Amount Paid</span>
            <Wallet className="h-4 w-4 text-emerald-neon" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-emerald-neon tabular-nums">
            {formatETB(project.totalPaymentsReceived)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            Initial deposit: {formatETB(project.initialPayment)}
          </div>
        </GlassCard>
        <GlassCard className="p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400 uppercase tracking-wider">
            <span>Remaining Balance</span>
            <CreditCard className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-display text-2xl font-bold text-amber-300 tabular-nums">
            {formatETB(project.remainingBalance)}
          </div>
        </GlassCard>
      </div>

      {/* Future workflow placeholders notice */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <GlassCard className="p-4 flex items-center justify-between gap-3 border-dashed border-emerald-500/25">
          <div className="flex items-center gap-3">
            <CalendarClock className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-medium text-white">Recording Appointment</div>
              <div className="text-xs text-zinc-400">
                {project.finalRecordingAppointmentDate
                  ? formatDateTime(project.finalRecordingAppointmentDate)
                  : 'Unset — schedule later in upcoming appointment workflow.'}
              </div>
            </div>
          </div>
          <span className="text-[10px] rounded-full border border-emerald-500/20 px-2.5 py-1 text-zinc-400 shrink-0">
            Later Phase
          </span>
        </GlassCard>

        <GlassCard className="p-4 flex items-center justify-between gap-3 border-dashed border-emerald-500/25">
          <div className="flex items-center gap-3">
            <CreditCard className="h-5 w-5 text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-medium text-white">Payment History</div>
              <div className="text-xs text-zinc-400">
                Full installment ledger integrates in Phase 5.
              </div>
            </div>
          </div>
          <Link
            to={`/artists/${project.artistId}#payments`}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-neon shrink-0"
          >
            View
          </Link>
        </GlassCard>
      </div>

      {/* Album Track Management */}
      {project.projectType === 'Album' && (
        <GlassCard className="overflow-hidden">
          <div className="p-5 border-b border-emerald-500/15 flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-white">
                Album Tracks ({project.tracks.length})
              </h3>
              <p className="text-xs text-zinc-400">
                Track numbering stays sequential. Pricing is tracked at the overall album level.
              </p>
            </div>
          </div>

          {project.tracks.length === 0 ? (
            <div className="p-8 text-center text-sm text-zinc-400">
              No tracks added to this album yet. Use the form below to add tracks.
            </div>
          ) : (
            <div className="divide-y divide-emerald-500/10">
              {project.tracks.map((track, idx) => (
                <div
                  key={track.trackId}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-emerald-500/[0.03]"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center font-mono text-xs font-bold text-emerald-300 shrink-0">
                      {track.trackNumber}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-white truncate">{track.trackName}</span>
                        <StatusBadge value={track.status} />
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-zinc-400">
                        <span className="font-mono text-emerald-400/90">{track.trackId}</span>
                        <span>{track.genreName}</span>
                        <span>{formatDuration(track.estimatedDuration)}</span>
                      </div>
                      {track.notes && <p className="mt-1 text-xs text-zinc-500">{track.notes}</p>}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveTrack(idx, -1)}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === project.tracks.length - 1}
                      onClick={() => handleMoveTrack(idx, 1)}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTrack(track);
                        setTrackName(track.trackName);
                        setTrackGenreId(track.genreId || '');
                        setTrackHours(String(track.estimatedDuration?.hours ?? 0));
                        setTrackMinutes(String(track.estimatedDuration?.minutes ?? 0));
                        setTrackStatus(track.status);
                        setTrackNotes(track.notes || '');
                      }}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-emerald-neon hover:bg-emerald-500/10"
                      title="Edit track"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoveTrackTarget(track)}
                      className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                      title="Remove track"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add / Edit track form */}
          <form
            onSubmit={handleSaveTrack}
            className="p-5 border-t border-emerald-500/15 bg-black/25 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-semibold text-emerald-300">
                {editingTrack ? `Edit Track ${editingTrack.trackId}` : 'Add Track to Album'}
              </h4>
              {editingTrack && (
                <button
                  type="button"
                  onClick={resetTrackForm}
                  className="text-xs text-zinc-400 hover:text-white"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                value={trackName}
                onChange={(e) => setTrackName(e.target.value)}
                placeholder="Track name *"
                className="studio-input text-xs sm:col-span-2"
              />
              <select
                value={trackGenreId}
                onChange={(e) => setTrackGenreId(e.target.value)}
                className="studio-input text-xs"
              >
                <option value="">Default ({project.genreName})</option>
                {activeGenres.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
              <select
                value={trackStatus}
                onChange={(e) => setTrackStatus(e.target.value as TrackStatus)}
                className="studio-input text-xs"
              >
                {TRACK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  value={trackHours}
                  onChange={(e) => setTrackHours(e.target.value)}
                  className="studio-input text-xs"
                  aria-label="Track hours"
                />
                <span className="text-xs text-zinc-500">h</span>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={trackMinutes}
                  onChange={(e) => setTrackMinutes(e.target.value)}
                  className="studio-input text-xs"
                  aria-label="Track minutes"
                />
                <span className="text-xs text-zinc-500">m</span>
              </div>

              <input
                type="text"
                value={trackNotes}
                onChange={(e) => setTrackNotes(e.target.value)}
                placeholder="Track notes (optional)"
                className="studio-input text-xs sm:col-span-2"
              />

              <button type="submit" disabled={trackSaving} className="studio-btn-primary text-xs">
                {trackSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>{editingTrack ? 'Update Track' : 'Add Track'}</span>
              </button>
            </div>
          </form>
        </GlassCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Description & Notes */}
        <GlassCard className="p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-white">Project Details</h3>
          <div className="space-y-3 text-sm">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">Description</div>
              <p className="mt-1 text-zinc-200 whitespace-pre-wrap">{project.description}</p>
            </div>
            {project.referenceSong && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Reference Song
                </div>
                <p className="mt-1 text-zinc-300">{project.referenceSong}</p>
              </div>
            )}
            {project.musicalStyle && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Musical Style
                </div>
                <p className="mt-1 text-zinc-300">{project.musicalStyle}</p>
              </div>
            )}
            {project.producerNotes && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                  Producer Notes
                </div>
                <p className="mt-1 text-zinc-300 whitespace-pre-wrap">{project.producerNotes}</p>
              </div>
            )}
            {project.notes && (
              <div>
                <div className="text-[11px] uppercase tracking-wider text-zinc-500">Notes</div>
                <p className="mt-1 text-zinc-300 whitespace-pre-wrap">{project.notes}</p>
              </div>
            )}
          </div>
        </GlassCard>

        {/* Status Management & History */}
        <GlassCard className="p-6 space-y-5">
          <div>
            <h3 className="font-display text-lg font-semibold text-white">
              Project Status & History
            </h3>
            <p className="text-xs text-zinc-400 mt-1">
              Every status transition is recorded with a timestamp.
            </p>
          </div>

          <form onSubmit={handleStatusUpdate} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as ProjectStatus)}
                className="studio-input text-sm"
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Optional note..."
                className="studio-input text-sm"
              />
            </div>
            <button type="submit" disabled={statusSaving} className="studio-btn-primary w-full">
              {statusSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Update Status</span>
            </button>
          </form>

          <div className="pt-4 border-t border-emerald-500/15 space-y-2.5 max-h-56 overflow-y-auto">
            {[...(project.statusHistory || [])].reverse().map((entry, idx) => (
              <div
                key={`${entry.changedAt}-${idx}`}
                className="rounded-xl bg-black/30 border border-emerald-500/10 p-3 text-xs space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {entry.previousStatus && (
                      <span className="text-zinc-500">{entry.previousStatus} →</span>
                    )}
                    <StatusBadge value={entry.status} />
                  </div>
                  <span className="text-[10px] text-zinc-500">
                    {formatDateTime(entry.changedAt)}
                  </span>
                </div>
                {entry.note && <p className="text-zinc-400">{entry.note}</p>}
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      <ConfirmDialog
        open={Boolean(removeTrackTarget)}
        title="Remove Track from Album"
        description={
          removeTrackTarget
            ? `Remove "${removeTrackTarget.trackName}" (${removeTrackTarget.trackId}) from ${project.projectName}? Remaining tracks will be renumbered sequentially.`
            : ''
        }
        confirmLabel="Remove Track"
        destructive
        loading={removingTrack}
        onConfirm={handleConfirmRemoveTrack}
        onCancel={() => setRemoveTrackTarget(null)}
      />
    </motion.div>
  );
};
