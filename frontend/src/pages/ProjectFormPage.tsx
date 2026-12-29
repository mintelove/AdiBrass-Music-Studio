import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Disc3,
  Loader2,
  Music,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { ArtistSearchPicker } from '../components/ArtistSearchPicker';
import { artistService } from '../services/artistService';
import { genreService } from '../services/genreService';
import { projectService } from '../services/projectService';
import { ApiError } from '../services/api';
import type { ArtistSearchResult } from '../types/artist';
import type { MusicGenre } from '../types/genre';
import type { ProjectPriority, ProjectType } from '../types/project';
import { formatETB } from '../utils/money';

interface DraftTrack {
  trackName: string;
  hours: string;
  minutes: string;
  notes: string;
}

export const ProjectFormPage: React.FC = () => {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialType: ProjectType =
    searchParams.get('type') === 'Album' ? 'Album' : 'Single';

  const [genres, setGenres] = useState<MusicGenre[]>([]);
  const [selectedArtist, setSelectedArtist] = useState<ArtistSearchResult | null>(null);
  const [projectIdDisplay, setProjectIdDisplay] = useState('');
  const [projectType, setProjectType] = useState<ProjectType>(initialType);
  const [projectName, setProjectName] = useState('');
  const [genreId, setGenreId] = useState('');
  const [priority, setPriority] = useState<ProjectPriority>('Normal');
  const [hours, setHours] = useState('2');
  const [minutes, setMinutes] = useState('0');
  const [totalPrice, setTotalPrice] = useState('');
  const [initialPayment, setInitialPayment] = useState('0');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [referenceSong, setReferenceSong] = useState('');
  const [musicalStyle, setMusicalStyle] = useState('');
  const [producerNotes, setProducerNotes] = useState('');
  const [draftTracks, setDraftTracks] = useState<DraftTrack[]>([]);

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    genreService
      .list(isEditing ? {} : { status: 'Active' })
      .then((items) => setGenres(items))
      .catch(() => setGenres([]));
  }, [isEditing]);

  useEffect(() => {
    const preArtist = searchParams.get('artistId');
    if (!isEditing && preArtist) {
      artistService
        .getById(preArtist)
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
          if (artist.preferredGenreId && !genreId) {
            setGenreId(artist.preferredGenreId);
          }
        })
        .catch(() => {});
    }
  }, [searchParams, isEditing, genreId]);

  useEffect(() => {
    if (!isEditing || !id) return;
    setLoading(true);
    projectService
      .getById(id)
      .then((project) => {
        setProjectIdDisplay(project.projectId);
        setProjectType(project.projectType);
        setProjectName(project.projectName);
        setGenreId(project.genreId);
        setPriority(project.priority);
        setHours(String(project.estimatedDuration?.hours ?? 0));
        setMinutes(String(project.estimatedDuration?.minutes ?? 0));
        setTotalPrice(String(project.totalProjectPrice));
        setInitialPayment(String(project.initialPayment));
        setDescription(project.description || '');
        setNotes(project.notes || '');
        setReferenceSong(project.referenceSong || '');
        setMusicalStyle(project.musicalStyle || '');
        setProducerNotes(project.producerNotes || '');
        if (project.artist) {
          setSelectedArtist({
            id: project.artist.id,
            artistId: project.artist.artistId,
            fullName: project.artist.fullName,
            phoneNumber: project.artist.phoneNumber,
            preferredGenre: project.artist.preferredGenre,
            preferredGenreId: null,
            status: 'Active',
            totalProjects: 0,
            outstandingBalance: 0,
          });
        }
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Unable to load project.');
      })
      .finally(() => setLoading(false));
  }, [id, isEditing]);

  const numericPrice = Number(totalPrice) || 0;
  const numericInitial = Number(initialPayment) || 0;
  const previewBalance = Math.max(0, Math.round((numericPrice - numericInitial) * 100) / 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isEditing && !selectedArtist) {
      setError('Please search and select a registered artist.');
      return;
    }
    if (projectName.trim().length < 2) {
      setError('Project name is required.');
      return;
    }
    if (!genreId) {
      setError('Please select a music genre.');
      return;
    }
    if (numericPrice <= 0) {
      setError('Total project price must be greater than zero.');
      return;
    }
    if (numericInitial < 0 || numericInitial > numericPrice) {
      setError('Initial payment must be between 0 ETB and the total project price.');
      return;
    }
    if (!description.trim()) {
      setError('Project description is required.');
      return;
    }

    const durH = Math.max(0, Number.parseInt(hours, 10) || 0);
    const durM = Math.max(0, Math.min(59, Number.parseInt(minutes, 10) || 0));
    if (durH === 0 && durM === 0) {
      setError('Estimated project duration must be greater than 0 minutes.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing && id) {
        const res = await projectService.update(id, {
          projectName: projectName.trim(),
          genreId,
          priority,
          estimatedDuration: { hours: durH, minutes: durM },
          totalProjectPrice: numericPrice,
          initialPayment: numericInitial,
          description: description.trim(),
          notes: notes.trim(),
          referenceSong: referenceSong.trim(),
          musicalStyle: musicalStyle.trim(),
          producerNotes: producerNotes.trim(),
        });
        navigate(`/projects/${res.project.projectId}`, { replace: true });
      } else {
        const cleanTracks =
          projectType === 'Album'
            ? draftTracks
                .filter((t) => t.trackName.trim().length > 0)
                .map((t) => ({
                  trackName: t.trackName.trim(),
                  estimatedDuration: {
                    hours: Math.max(0, Number.parseInt(t.hours, 10) || 0),
                    minutes: Math.max(0, Math.min(59, Number.parseInt(t.minutes, 10) || 0)),
                  },
                  notes: t.notes.trim(),
                }))
            : [];

        const res = await projectService.create({
          artistId: selectedArtist!.artistId,
          projectName: projectName.trim(),
          projectType,
          genreId,
          priority,
          estimatedDuration: { hours: durH, minutes: durM },
          totalProjectPrice: numericPrice,
          initialPayment: numericInitial,
          description: description.trim(),
          notes: notes.trim(),
          referenceSong: referenceSong.trim(),
          musicalStyle: musicalStyle.trim(),
          producerNotes: producerNotes.trim(),
          tracks: cleanTracks,
        });
        navigate(`/projects/${res.project.projectId}`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save project.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center gap-3 text-zinc-400">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
        <span>Loading project...</span>
      </div>
    );
  }

  const activeGenresForSelect = genres.filter(
    (g) => g.status === 'Active' || (isEditing && g.id === genreId)
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-4xl"
    >
      <div>
        <Link
          to={isEditing && projectIdDisplay ? `/projects/${projectIdDisplay}` : '/music-projects'}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-neon mb-2"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{isEditing ? 'Back to Project' : 'Back to Music Projects'}</span>
        </Link>
        <h2 className="font-display text-2xl font-bold text-white">
          {isEditing ? `Edit Project ${projectIdDisplay}` : 'Create New Music Project'}
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Final recording appointment date remains unset at registration until scheduled with the
          artist.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <GlassCard className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-7" noValidate>
          {/* Artist selection */}
          <section className="space-y-3">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-emerald-400">
              1. Registered Artist *
            </h3>
            <ArtistSearchPicker
              selectedArtist={selectedArtist}
              onSelect={(artist) => {
                setSelectedArtist(artist);
                if (artist?.preferredGenreId && !genreId) {
                  setGenreId(artist.preferredGenreId);
                }
              }}
              disabled={isEditing}
            />
          </section>

          {/* Project type */}
          <section className="space-y-3 pt-5 border-t border-emerald-500/15">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-emerald-400">
              2. Project Type & Details
            </h3>

            <div className="grid grid-cols-2 gap-3">
              {(['Single', 'Album'] as ProjectType[]).map((t) => {
                const active = projectType === t;
                return (
                  <button
                    key={t}
                    type="button"
                    disabled={isEditing}
                    onClick={() => setProjectType(t)}
                    className={`rounded-2xl border p-4 text-left transition-all flex items-center gap-3 ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-400/50 shadow-emerald'
                        : 'bg-black/30 border-emerald-500/15 hover:border-emerald-500/30'
                    } ${isEditing ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    <div className="h-10 w-10 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-neon shrink-0">
                      {t === 'Single' ? <Music className="h-5 w-5" /> : <Disc3 className="h-5 w-5" />}
                    </div>
                    <div>
                      <div className="font-display font-semibold text-white">{t}</div>
                      <div className="text-[11px] text-zinc-400">
                        {t === 'Single' ? 'ADS-PRJ-XXXX • 1 track' : 'ADS-ALB-XXXX • Multi-track'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Project / Album Name *
                </label>
                <input
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder={projectType === 'Album' ? 'e.g. Ethiopian Collection' : 'e.g. Night Groove'}
                  className="studio-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Music Genre *
                </label>
                <select
                  value={genreId}
                  onChange={(e) => setGenreId(e.target.value)}
                  className="studio-input"
                >
                  <option value="">Select active genre...</option>
                  {activeGenresForSelect.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                      {g.status === 'Inactive' ? ' (Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Priority *
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ProjectPriority)}
                  className="studio-input"
                >
                  <option value="Normal">Normal</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Estimated Hours *
                </label>
                <input
                  type="number"
                  min="0"
                  max="500"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  className="studio-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Estimated Minutes *
                </label>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  className="studio-input"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Project Description *
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Scope, arrangement notes, vocal requirements..."
                  className="studio-input min-h-[96px] resize-y"
                />
              </div>
            </div>
          </section>

          {/* ETB Financials */}
          <section className="space-y-4 pt-5 border-t border-emerald-500/15">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-emerald-400">
              3. Financial Setup (ETB)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Total Project Price (ETB) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={totalPrice}
                  onChange={(e) => setTotalPrice(e.target.value)}
                  placeholder="e.g. 25000"
                  className="studio-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Initial Payment (ETB) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={initialPayment}
                  onChange={(e) => setInitialPayment(e.target.value)}
                  placeholder="0"
                  className="studio-input"
                />
              </div>
              <div className="rounded-xl border border-emerald-400/25 bg-black/40 p-3 flex flex-col justify-center">
                <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                  Preview Balance (Verified Server-Side)
                </div>
                <div className="mt-1 font-display text-lg font-bold text-amber-300 tabular-nums">
                  {formatETB(previewBalance)}
                </div>
              </div>
            </div>
          </section>

          {/* Initial album tracks */}
          {!isEditing && projectType === 'Album' && (
            <section className="space-y-4 pt-5 border-t border-emerald-500/15">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-emerald-400">
                  4. Album Tracks (Optional Now)
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    setDraftTracks((prev) => [
                      ...prev,
                      { trackName: '', hours: '0', minutes: '4', notes: '' },
                    ])
                  }
                  className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Track</span>
                </button>
              </div>

              {draftTracks.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  You can add tracks here now or manage them later on the Album detail page.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {draftTracks.map((track, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-emerald-500/15 bg-black/30 p-3 flex flex-col sm:flex-row gap-2.5 items-start sm:items-center"
                    >
                      <span className="font-mono text-xs text-emerald-400 w-7 shrink-0">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={track.trackName}
                        onChange={(e) =>
                          setDraftTracks((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, trackName: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Track name *"
                        className="studio-input py-2 min-h-[40px] text-xs flex-1"
                      />
                      <div className="flex items-center gap-1.5 w-full sm:w-auto">
                        <input
                          type="number"
                          min="0"
                          value={track.hours}
                          onChange={(e) =>
                            setDraftTracks((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, hours: e.target.value } : item
                              )
                            )
                          }
                          className="studio-input py-2 min-h-[40px] text-xs w-16"
                          placeholder="h"
                          aria-label="Track hours"
                        />
                        <span className="text-xs text-zinc-500">h</span>
                        <input
                          type="number"
                          min="0"
                          max="59"
                          value={track.minutes}
                          onChange={(e) =>
                            setDraftTracks((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, minutes: e.target.value } : item
                              )
                            )
                          }
                          className="studio-input py-2 min-h-[40px] text-xs w-16"
                          placeholder="m"
                          aria-label="Track minutes"
                        />
                        <span className="text-xs text-zinc-500">m</span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftTracks((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="h-9 w-9 rounded-lg flex items-center justify-center text-rose-300 hover:bg-rose-500/10 shrink-0"
                          aria-label="Remove draft track"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Optional metadata */}
          <section className="space-y-4 pt-5 border-t border-emerald-500/15">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Additional Notes (Optional)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Reference Song
                </label>
                <input
                  type="text"
                  value={referenceSong}
                  onChange={(e) => setReferenceSong(e.target.value)}
                  className="studio-input"
                />
              </div>
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Musical Style
                </label>
                <input
                  type="text"
                  value={musicalStyle}
                  onChange={(e) => setMusicalStyle(e.target.value)}
                  className="studio-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Producer Notes
                </label>
                <textarea
                  rows={2}
                  value={producerNotes}
                  onChange={(e) => setProducerNotes(e.target.value)}
                  className="studio-input min-h-[76px] resize-y"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  General Project Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="studio-input min-h-[76px] resize-y"
                />
              </div>
            </div>
          </section>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <Link to="/music-projects" className="studio-btn-ghost">
              Cancel
            </Link>
            <button type="submit" disabled={saving} className="studio-btn-primary">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>{isEditing ? 'Save Project' : `Create ${projectType}`}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </GlassCard>
    </motion.div>
  );
};
