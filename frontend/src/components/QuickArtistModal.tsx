import React, { useEffect, useMemo, useState } from 'react';
import { PopupLink } from './PopupLink';
import { GlassPopup } from './GlassPopup';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Mic2,
  UserPlus,
} from 'lucide-react';
import { DualDatePicker } from './DualDatePicker';
import { usePreferences } from '../contexts/PreferencesContext';
import { useFeedback } from '../contexts/FeedbackContext';
import { artistService } from '../services/artistService';
import { genreService } from '../services/genreService';
import { ApiError, type ExistingArtistHint } from '../services/api';
import { getAddisAbabaTodayStr } from '../utils/ethiopianCalendar';
import { formatETB } from '../utils/money';
import type { MusicGenre } from '../types/genre';
import { cn } from '../utils/cn';

interface QuickArtistModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const QuickArtistModal: React.FC<QuickArtistModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const { t } = usePreferences();
  const { showSuccess } = useFeedback();
  const todayStr = useMemo(() => getAddisAbabaTodayStr(), []);

  const [genres, setGenres] = useState<MusicGenre[]>([]);
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [genreId, setGenreId] = useState('');
  const [recordingType, setRecordingType] = useState<'Single' | 'Album'>('Single');
  const [priority, setPriority] = useState<'Normal' | 'Urgent'>('Normal');
  const [totalPayment, setTotalPayment] = useState('');
  const [initialPayment, setInitialPayment] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Bank Transfer' | 'Telebirr' | 'Other'>('Cash');

  const [sampleDate, setSampleDate] = useState(todayStr);
  const [includeSample, setIncludeSample] = useState(true);
  const [expectedDate, setExpectedDate] = useState(todayStr);
  const [includeExpected, setIncludeExpected] = useState(false);
  const [finalDate, setFinalDate] = useState(todayStr);
  const [includeFinal, setIncludeFinal] = useState(false);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:30');
  const [scheduleNote, setScheduleNote] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicateArtist, setDuplicateArtist] = useState<ExistingArtistHint | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setDuplicateArtist(null);
    genreService
      .list({ status: 'Active' })
      .then((items) => {
        setGenres(items);
        if (!genreId && items.length > 0) setGenreId(items[0].id);
      })
      .catch(() => setGenres([]));
  }, [open, genreId]);

  const totalNum = Number(totalPayment) || 0;
  const initNum = Number(initialPayment) || 0;
  const remainingAmount = Math.round((totalNum - initNum) * 100) / 100;
  const invalidBalance = initNum < 0 || (totalNum > 0 && initNum > totalNum);

  const resetForm = () => {
    setFullName('');
    setPhoneNumber('');
    setRecordingType('Single');
    setPriority('Normal');
    setTotalPayment('');
    setInitialPayment('0');
    setPaymentMethod('Cash');
    setSampleDate(todayStr);
    setIncludeSample(true);
    setIncludeExpected(false);
    setIncludeFinal(false);
    setStartTime('10:00');
    setEndTime('11:30');
    setScheduleNote('');
    setNotes('');
    setError(null);
    setDuplicateArtist(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setDuplicateArtist(null);

    if (fullName.trim().length < 2) {
      setError(t('quick.errName'));
      return;
    }
    if (phoneNumber.trim().length < 7) {
      setError(t('quick.errPhone'));
      return;
    }
    if (!genreId) {
      setError(t('quick.errGenre'));
      return;
    }
    if (totalNum <= 0) {
      setError(t('quick.errTotal'));
      return;
    }
    if (initNum < 0 || initNum > totalNum) {
      setError(t('quick.errInitial'));
      return;
    }
    if (includeFinal && endTime <= startTime) {
      setError(t('quick.errTime'));
      return;
    }

    const selectedGenre = genres.find((g) => g.id === genreId);
    setSubmitting(true);
    try {
      const res = await artistService.quickRegister({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        preferredGenreId: genreId,
        preferredGenre: selectedGenre?.name || '',
        recordingType,
        priority,
        totalProjectPrice: totalNum,
        initialPayment: initNum,
        paymentMethod,
        sampleRecordingDate: includeSample ? sampleDate : '',
        expectedNextVisitDate: includeExpected ? expectedDate : '',
        finalRecordingAppointmentDate: includeFinal ? finalDate : '',
        startTime: includeFinal ? startTime : '',
        endTime: includeFinal ? endTime : '',
        scheduleNote: includeFinal ? scheduleNote.trim() : '',
        notes: notes.trim(),
      });
      resetForm();
      window.dispatchEvent(new Event('adibrass:appointments-updated'));
      onSuccess?.(res.message);
      onClose();
      showSuccess('success.artistRegistered', res.artist.fullName);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.existingArtist) setDuplicateArtist(err.existingArtist);
      } else {
        setError(t('common.noResults'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlassPopup
      open={open}
      onClose={onClose}
      title={t('quick.title')}
      subtitle={t('quick.subtitle')}
      size="lg"
      accent="emerald"
      closeLabel={t('common.cancel')}
      icon={<UserPlus className="h-5 w-5 text-emerald-neon" />}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/12 p-3.5 text-sm text-rose-200 flex flex-col gap-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                  {duplicateArtist && (
                    <PopupLink
                      to={`/artists/${duplicateArtist.artistId}`}
                      onClick={onClose}
                      className="self-start inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 border border-rose-400/35 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500/30"
                    >
                      {t('quick.openExisting')}: {duplicateArtist.fullName}
                    </PopupLink>
                  )}
                </div>
              )}

              {/* Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-zinc-300">
                    {t('quick.artistName')} *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t('quick.artistNamePlaceholder')}
                    className="studio-input"
                    required
                    autoFocus
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-zinc-300">
                    {t('quick.phone')} *
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder={t('quick.phonePlaceholder')}
                    className="studio-input"
                    required
                  />
                </div>
              </div>

              {/* Genre, Type, Priority */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-zinc-300">
                    {t('quick.genre')} *
                  </label>
                  <select
                    value={genreId}
                    onChange={(e) => setGenreId(e.target.value)}
                    className="studio-input"
                    required
                  >
                    <option value="">{t('quick.selectGenre')}</option>
                    {genres.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-zinc-300">
                    {t('quick.recordingType')} *
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10 min-h-[46px]">
                    {(['Single', 'Album'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setRecordingType(type)}
                        className={cn(
                          'rounded-lg text-xs font-semibold transition-all',
                          recordingType === type
                            ? 'bg-emerald-500/20 text-emerald-neon border border-emerald-400/40'
                            : 'text-zinc-400 hover:text-white'
                        )}
                      >
                        {t(`status.${type}`, type)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium uppercase tracking-wider text-zinc-300">
                    {t('quick.priority')} *
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10 min-h-[46px]">
                    {(['Normal', 'Urgent'] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={cn(
                          'rounded-lg text-xs font-semibold transition-all',
                          priority === p
                            ? p === 'Urgent'
                              ? 'bg-rose-500/25 text-rose-200 border border-rose-400/50'
                              : 'bg-emerald-500/20 text-emerald-neon border border-emerald-400/40'
                            : 'text-zinc-400 hover:text-white'
                        )}
                      >
                        {t(`status.${p}`, p)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Payment Calculation Box */}
              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.04] p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium uppercase tracking-wider text-zinc-300">
                      {t('quick.totalPayment')} *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={totalPayment}
                      onChange={(e) => setTotalPayment(e.target.value)}
                      placeholder="0.00"
                      className="studio-input tabular-nums"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium uppercase tracking-wider text-zinc-300">
                      {t('quick.initialPayment')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={initialPayment}
                      onChange={(e) => setInitialPayment(e.target.value)}
                      placeholder="0.00"
                      className="studio-input tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium uppercase tracking-wider text-zinc-300">
                      {t('quick.remainingAmount')}
                    </label>
                    <div
                      className={cn(
                        'flex flex-col justify-center rounded-xl border px-4 min-h-[46px] tabular-nums',
                        invalidBalance
                          ? 'border-rose-500/50 bg-rose-500/12 text-rose-200'
                          : 'border-emerald-500/30 bg-black/40 text-emerald-neon'
                      )}
                    >
                      <span className="font-display font-bold text-base">
                        {formatETB(Math.max(0, remainingAmount))}
                      </span>
                      <span className="text-[10px] text-zinc-400">{t('quick.autoCalc')}</span>
                    </div>
                  </div>
                </div>

                {initNum > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs text-zinc-400 mr-1">{t('quick.paymentMethod')}:</span>
                    {(['Cash', 'Bank Transfer', 'Telebirr', 'Other'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={cn(
                          'rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors',
                          paymentMethod === m
                            ? 'bg-emerald-500/20 text-emerald-neon border-emerald-400/40'
                            : 'bg-black/30 text-zinc-400 border-white/10 hover:text-white'
                        )}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Dates (EC / GC DualDatePicker) */}
              <div className="space-y-3">
                <div className="rounded-xl border border-white/10 bg-black/25 p-3.5 space-y-3">
                  <label className="flex items-center gap-2.5 text-sm font-medium text-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeSample}
                      onChange={(e) => setIncludeSample(e.target.checked)}
                      className="h-4 w-4 rounded accent-emerald-400"
                    />
                    <Mic2 className="h-4 w-4 text-emerald-400" />
                    <span>{t('quick.sampleDate')}</span>
                    <span className="text-[11px] text-zinc-500">({t('quick.optional')})</span>
                  </label>
                  {includeSample && (
                    <DualDatePicker
                      value={sampleDate}
                      onChange={setSampleDate}
                      label={t('quick.sampleDate')}
                      required={false}
                    />
                  )}
                </div>

                <div className="rounded-xl border border-white/10 bg-black/25 p-3.5 space-y-3">
                  <label className="flex items-center gap-2.5 text-sm font-medium text-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeExpected}
                      onChange={(e) => setIncludeExpected(e.target.checked)}
                      className="h-4 w-4 rounded accent-emerald-400"
                    />
                    <CalendarDays className="h-4 w-4 text-amber-300" />
                    <span>{t('quick.expectedVisit')}</span>
                    <span className="text-[11px] text-zinc-500">({t('quick.optional')})</span>
                  </label>
                  {includeExpected && (
                    <DualDatePicker
                      value={expectedDate}
                      onChange={setExpectedDate}
                      label={t('quick.expectedVisit')}
                      required={false}
                    />
                  )}
                </div>

                <div className="rounded-xl border border-[#00FF66]/35 bg-black/25 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                      <CheckCircle2 className="h-4 w-4 cal-text-green" />
                      <span>{t('schedule.estimatedLabel')}</span>
                    </span>
                    {!includeFinal && (
                      <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold border border-amber-400/50 bg-amber-500/15 text-amber-300">
                        {t('schedule.pending')}
                      </span>
                    )}
                  </div>

                  {/* Flexible 2-choice toggle: Leave Unset OR Set Estimated Date */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="quick-schedule-unset-btn"
                      onClick={() => setIncludeFinal(false)}
                      className={cn(
                        'rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all text-left',
                        !includeFinal
                          ? 'border-amber-400/60 bg-amber-500/18 text-amber-200'
                          : 'studio-surface-subtle text-zinc-300'
                      )}
                    >
                      {t('schedule.leaveUnset')}
                    </button>
                    <button
                      type="button"
                      data-testid="quick-schedule-set-btn"
                      onClick={() => setIncludeFinal(true)}
                      className={cn(
                        'rounded-xl border px-3 py-2.5 text-xs font-semibold transition-all text-left',
                        includeFinal
                          ? 'dash-badge-green'
                          : 'studio-surface-subtle text-zinc-300'
                      )}
                    >
                      {t('schedule.setEstimated')}
                    </button>
                  </div>

                  {includeFinal ? (
                    <div className="space-y-3 pt-1">
                      <p className="text-[11px] text-zinc-400">{t('schedule.estimatedNote')}</p>
                      <DualDatePicker
                        value={finalDate}
                        onChange={setFinalDate}
                        label={t('schedule.firstDate')}
                        required={false}
                      />
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] uppercase tracking-wider text-zinc-400">
                            {t('schedule.firstTime')}
                          </label>
                          <input
                            type="time"
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            className="studio-input"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] uppercase tracking-wider text-zinc-400">
                            {t('quick.endTime')}
                          </label>
                          <input
                            type="time"
                            value={endTime}
                            onChange={(e) => setEndTime(e.target.value)}
                            className="studio-input"
                          />
                        </div>
                        <div className="col-span-2 sm:col-span-1 space-y-1">
                          <label className="text-[11px] uppercase tracking-wider text-zinc-400">
                            {t('schedule.statusLabel')}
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
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] uppercase tracking-wider text-zinc-400">
                          {t('schedule.noteLabel')}
                        </label>
                        <input
                          type="text"
                          value={scheduleNote}
                          onChange={(e) => setScheduleNote(e.target.value)}
                          placeholder={t('schedule.notePlaceholder')}
                          className="studio-input text-xs"
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-zinc-400">
                      {t('schedule.pending')} — {t('schedule.estimatedNote')}
                    </p>
                  )}
                </div>
              </div>

              {/* Optional Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-zinc-300">
                  {t('quick.notes')}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t('quick.notesPlaceholder')}
                  className="studio-input py-2.5 resize-none"
                />
              </div>

              {/* Actions */}
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-white/10">
                <button type="button" onClick={onClose} className="studio-btn-ghost">
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting || invalidBalance}
                  className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-black bg-emerald-400 hover:bg-emerald-300 transition-all shadow-[0_0_24px_rgba(25,255,140,0.28)] disabled:opacity-50 min-h-[46px]"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>{t('quick.saving')}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      <span>{t('quick.submit')}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
    </GlassPopup>
  );
};
