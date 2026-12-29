import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Loader2,
  Save,
  UserPlus,
  ExternalLink,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { artistService } from '../services/artistService';
import { genreService } from '../services/genreService';
import { ApiError, type ExistingArtistHint } from '../services/api';
import { useFeedback } from '../contexts/FeedbackContext';
import type { MusicGenre } from '../types/genre';
import type { ArtistStatus } from '../types/artist';

export const ArtistFormPage: React.FC = () => {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { showSuccess } = useFeedback();

  const [genres, setGenres] = useState<MusicGenre[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  const [artistIdDisplay, setArtistIdDisplay] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [secondaryPhoneNumber, setSecondaryPhoneNumber] = useState('');
  const [preferredGenreId, setPreferredGenreId] = useState('');
  const [preferredGenre, setPreferredGenre] = useState('');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other' | ''>('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('');
  const [profilePicture, setProfilePicture] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<ArtistStatus>('Active');

  const [error, setError] = useState<string | null>(null);
  const [duplicateArtist, setDuplicateArtist] = useState<ExistingArtistHint | null>(null);

  useEffect(() => {
    genreService
      .list({ status: 'Active' })
      .then((items) => setGenres(items))
      .catch(() => setGenres([]));
  }, []);

  useEffect(() => {
    if (!isEditing || !id) return;
    setLoadingInitial(true);
    artistService
      .getById(id)
      .then(({ artist }) => {
        setArtistIdDisplay(artist.artistId);
        setFullName(artist.fullName);
        setPhoneNumber(artist.phoneNumber);
        setSecondaryPhoneNumber(artist.secondaryPhoneNumber || '');
        setPreferredGenreId(artist.preferredGenreId || '');
        setPreferredGenre(artist.preferredGenre || '');
        setGender(artist.gender || '');
        setEmail(artist.email || '');
        setCity(artist.city || '');
        setPreferredLanguage(artist.preferredLanguage || '');
        setProfilePicture(artist.profilePicture || '');
        setNotes(artist.notes || '');
        setStatus(artist.status);
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Unable to load artist details.');
      })
      .finally(() => setLoadingInitial(false));
  }, [id, isEditing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDuplicateArtist(null);

    if (!fullName.trim()) {
      setError('Artist full name is required.');
      return;
    }
    if (!phoneNumber.trim()) {
      setError('Phone number is required.');
      return;
    }
    if (!preferredGenreId && !preferredGenre.trim()) {
      setError('Please select a preferred music genre.');
      return;
    }

    const selectedGenre = genres.find((g) => g.id === preferredGenreId);
    const payload = {
      fullName: fullName.trim(),
      phoneNumber: phoneNumber.trim(),
      secondaryPhoneNumber: secondaryPhoneNumber.trim(),
      preferredGenreId: preferredGenreId || null,
      preferredGenre: selectedGenre?.name || preferredGenre.trim(),
      gender,
      email: email.trim(),
      city: city.trim(),
      preferredLanguage: preferredLanguage.trim(),
      profilePicture: profilePicture.trim(),
      notes: notes.trim(),
      ...(isEditing ? { status } : {}),
    };

    setSaving(true);
    try {
      if (isEditing && id) {
        const res = await artistService.update(id, payload);
        showSuccess('success.artistUpdated', res.artist.fullName);
        navigate(`/artists/${res.artist.artistId}`, { replace: true });
      } else {
        const res = await artistService.create(payload);
        showSuccess('success.artistRegistered', res.artist.fullName);
        navigate(`/artists/${res.artist.artistId}`, { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.code === 'DUPLICATE_PHONE' && err.existingArtist) {
          setDuplicateArtist(err.existingArtist);
        }
      } else {
        setError('Unable to save artist. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loadingInitial) {
    return (
      <div className="p-16 flex flex-col items-center justify-center gap-3 text-zinc-400">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
        <span>Loading artist profile...</span>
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to={isEditing && artistIdDisplay ? `/artists/${artistIdDisplay}` : '/artists'}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-neon mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{isEditing ? 'Back to Profile' : 'Back to Artists'}</span>
          </Link>
          <h2 className="font-display text-2xl font-bold text-white">
            {isEditing ? `Edit Artist ${artistIdDisplay}` : 'Register New Artist'}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            {isEditing
              ? 'Artist ID and project/payment history are preserved automatically.'
              : 'An Artist ID (ADS-ART-XXXX) and registration date will be assigned automatically.'}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-200 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
          {duplicateArtist && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-black/40 border border-amber-500/30 p-3 text-xs">
              <div>
                <div className="font-semibold text-white">{duplicateArtist.fullName}</div>
                <div className="text-zinc-400 mt-0.5">
                  <span className="font-mono text-emerald-300">{duplicateArtist.artistId}</span> •{' '}
                  {duplicateArtist.phoneNumber} • {duplicateArtist.preferredGenre}
                </div>
              </div>
              <Link
                to={`/artists/${duplicateArtist.artistId}`}
                className="studio-btn-ghost px-3 py-2 text-xs"
              >
                <ExternalLink className="h-3.5 w-3.5 text-emerald-neon" />
                <span>Open Existing Profile</span>
              </Link>
            </div>
          )}
        </div>
      )}

      <GlassCard className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <section className="space-y-4">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-emerald-400">
              Required Information
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Artist Full Name *
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Abebe Kebede"
                  className="studio-input"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Phone Number (Ethiopian) *
                </label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="0912345678 or +251912345678"
                  className="studio-input"
                  required
                />
                <p className="mt-1 text-[11px] text-zinc-500">
                  Accepts 09..., 9..., 2519..., or +2519... formats.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Music Genre Preference *
                </label>
                {genres.length > 0 ? (
                  <select
                    value={preferredGenreId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPreferredGenreId(val);
                      const found = genres.find((g) => g.id === val);
                      if (found) setPreferredGenre(found.name);
                    }}
                    className="studio-input"
                  >
                    <option value="">Select preferred genre...</option>
                    {genres.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={preferredGenre}
                    onChange={(e) => setPreferredGenre(e.target.value)}
                    placeholder="e.g. Afrobeat, Wello, Disco"
                    className="studio-input"
                  />
                )}
              </div>

              {isEditing && (
                <div>
                  <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ArtistStatus)}
                    className="studio-input"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Archived">Archived</option>
                  </select>
                </div>
              )}
            </div>
          </section>

          <section className="space-y-4 pt-5 border-t border-emerald-500/15">
            <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-zinc-400">
              Additional Details (Optional)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Secondary Phone Number
                </label>
                <input
                  type="tel"
                  value={secondaryPhoneNumber}
                  onChange={(e) => setSecondaryPhoneNumber(e.target.value)}
                  placeholder="Optional backup number"
                  className="studio-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="artist@example.com"
                  className="studio-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Gender
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other' | '')}
                  className="studio-input"
                >
                  <option value="">Not specified</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  City / Location
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Addis Ababa"
                  className="studio-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Preferred Language
                </label>
                <input
                  type="text"
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  placeholder="e.g. Amharic, Afaan Oromo, Tigrigna"
                  className="studio-input"
                />
              </div>

              <div>
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Profile Picture URL
                </label>
                <input
                  type="url"
                  value={profilePicture}
                  onChange={(e) => setProfilePicture(e.target.value)}
                  placeholder="https://..."
                  className="studio-input"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2">
                  Artist Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Vocal style, preferences, referral source, or producer notes..."
                  className="studio-input min-h-[96px] resize-y"
                />
              </div>
            </div>
          </section>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <Link
              to={isEditing && artistIdDisplay ? `/artists/${artistIdDisplay}` : '/artists'}
              className="studio-btn-ghost"
            >
              Cancel
            </Link>
            <button type="submit" disabled={saving} className="studio-btn-primary">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : isEditing ? (
                <>
                  <Save className="h-4 w-4" />
                  <span>Save Changes</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  <span>Register Artist</span>
                </>
              )}
            </button>
          </div>
        </form>
      </GlassCard>
    </motion.div>
  );
};
