import React, { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Loader2,
  Music4,
  Plus,
  Power,
  Search,
  X,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { genreService } from '../services/genreService';
import { ApiError } from '../services/api';
import type { MusicGenre } from '../types/genre';

export const GenresPage: React.FC = () => {
  const [genres, setGenres] = useState<MusicGenre[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editing, setEditing] = useState<MusicGenre | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const loadGenres = useCallback(async (query = '') => {
    setLoading(true);
    setError(null);
    try {
      const items = await genreService.list(query ? { q: query } : {});
      setGenres(items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load music genres.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadGenres(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search, loadGenres]);

  const resetForm = () => {
    setEditing(null);
    setName('');
    setDescription('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (name.trim().length < 2) {
      setError('Genre name must be at least 2 characters.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const res = await genreService.update(editing.id, {
          name: name.trim(),
          description: description.trim(),
        });
        setFeedback(res.message);
      } else {
        const res = await genreService.create({
          name: name.trim(),
          description: description.trim(),
        });
        setFeedback(res.message);
      }
      resetForm();
      await loadGenres(search.trim());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save music genre.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (genre: MusicGenre) => {
    setError(null);
    setFeedback(null);
    const nextStatus = genre.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const res = await genreService.setStatus(genre.id, nextStatus);
      setFeedback(res.message);
      await loadGenres(search.trim());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update genre status.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-white">Music Genres</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Manage studio genres. Deactivated genres stay on existing projects but cannot be assigned
          to new ones.
        </p>
      </div>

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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create / Edit Genre Form */}
        <GlassCard className="p-6 h-fit">
          <h3 className="font-display text-lg font-semibold text-white">
            {editing ? `Edit "${editing.name}"` : 'Add New Genre'}
          </h3>
          <p className="mt-1 text-xs text-zinc-400 mb-5">
            {editing
              ? 'Update the genre name or description.'
              : 'Initial genres are seeded automatically on Atlas connection.'}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                Genre Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Tigrigna, Oromo, Gospel, Jazz"
                className="studio-input"
                disabled={saving}
              />
            </div>

            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short description of this musical style..."
                className="studio-input min-h-[88px] resize-y"
                disabled={saving}
              />
            </div>

            <div className="flex gap-2">
              {editing && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="studio-btn-ghost flex-1"
                  disabled={saving}
                >
                  Cancel
                </button>
              )}
              <button type="submit" disabled={saving} className="studio-btn-primary flex-1">
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>{editing ? 'Save Genre' : 'Add Genre'}</span>
              </button>
            </div>
          </form>
        </GlassCard>

        {/* Genre Directory */}
        <GlassCard className="lg:col-span-2 overflow-hidden">
          <div className="p-4 border-b border-emerald-500/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-display font-semibold text-white">
              Registered Genres ({genres.length})
            </h3>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/80" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search genres..."
                className="studio-input pl-9 py-2 min-h-[40px] text-xs"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-12 flex flex-col items-center gap-3 text-zinc-400">
              <Loader2 className="h-6 w-6 animate-spin text-emerald-neon" />
              <span className="text-sm">Loading genres...</span>
            </div>
          ) : genres.length === 0 ? (
            <div className="p-12 text-center text-sm text-zinc-400">
              <Music4 className="mx-auto h-9 w-9 text-emerald-500/40 mb-3" />
              No genres found. Add a genre using the form.
            </div>
          ) : (
            <div className="divide-y divide-emerald-500/10">
              {genres.map((genre) => (
                <motion.div
                  key={genre.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-emerald-500/[0.03]"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-white">{genre.name}</span>
                      <StatusBadge value={genre.status} />
                      <span className="rounded-full bg-white/[0.04] border border-emerald-500/15 px-2 py-0.5 text-[10px] text-zinc-400">
                        {genre.projectCount} project(s)
                      </span>
                    </div>
                    {genre.description && (
                      <p className="text-xs text-zinc-400">{genre.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(genre);
                        setName(genre.name);
                        setDescription(genre.description || '');
                      }}
                      className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(genre)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 min-h-[36px] text-xs font-medium transition-colors ${
                        genre.status === 'Active'
                          ? 'border-amber-500/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                          : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                      }`}
                    >
                      <Power className="h-3.5 w-3.5" />
                      <span>{genre.status === 'Active' ? 'Deactivate' : 'Activate'}</span>
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
};
