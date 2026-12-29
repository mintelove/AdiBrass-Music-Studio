import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Disc3,
  FileText,
  History,
  Loader2,
  Receipt,
  Save,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { DualDatePicker } from './DualDatePicker';
import { artistService } from '../services/artistService';
import { usePreferences } from '../contexts/PreferencesContext';
import { ApiError } from '../services/api';
import { formatETB } from '../utils/money';
import type { Artist, ArtistPaymentRecord, ArtistStatus, CompleteArtistUpdatePayload } from '../types/artist';
import type { MusicProject } from '../types/project';
import type { Appointment } from '../types/appointment';
import { cn } from '../utils/cn';

interface ArtistCompleteEditorProps {
  artist: Artist;
  projects: MusicProject[];
  payments: ArtistPaymentRecord[];
  appointments: Appointment[];
  onSaved: (message: string) => void;
  onCancel: () => void;
}

type SectionKey =
  | 'artist'
  | 'project'
  | 'schedule'
  | 'finance'
  | 'payments'
  | 'registration'
  | 'additional';

const PROJECT_STATUSES = [
  'Registered',
  'Planning',
  'Awaiting Artist Contact',
  'Appointment Scheduled',
  'Ready for Recording',
  'In Recording',
  'Recording Completed',
  'Mixing',
  'Mastering',
  'Completed',
  'Cancelled',
];

const APT_STATUSES = [
  'Scheduled',
  'Confirmed',
  'Artist Arrived',
  'Recording Started',
  'Recording Completed',
  'Rescheduled',
  'Cancelled',
  'No Show',
];

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Telebirr', 'Other'] as const;

export const ArtistCompleteEditor: React.FC<ArtistCompleteEditorProps> = ({
  artist,
  projects,
  payments,
  appointments,
  onSaved,
  onCancel,
}) => {
  const { formatDate, defaultStudioRoom } = usePreferences();

  const primaryProject = projects[0] || null;
  const primaryApt =
    appointments.find((a) => !['Cancelled', 'No Show', 'Recording Completed'].includes(a.appointmentStatus)) ||
    appointments[0] ||
    null;

  // Collapsible sections — unsaved changes stay intact in state across all sections
  const [openSections, setOpenSections] = useState<Record<SectionKey, boolean>>({
    artist: true,
    project: Boolean(primaryProject),
    schedule: false,
    finance: false,
    payments: false,
    registration: false,
    additional: false,
  });

  const toggleSection = (key: SectionKey) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // 1. Artist info state
  const [fullName, setFullName] = useState(artist.fullName || '');
  const [phoneNumber, setPhoneNumber] = useState(artist.phoneNumber || '');
  const [secondaryPhoneNumber, setSecondaryPhoneNumber] = useState(artist.secondaryPhoneNumber || '');
  const [preferredGenre, setPreferredGenre] = useState(artist.preferredGenre || '');
  const [email, setEmail] = useState(artist.email || '');
  const [city, setCity] = useState(artist.city || '');
  const [gender, setGender] = useState<'Male' | 'Female' | 'Other' | ''>(artist.gender || '');
  const [preferredLanguage, setPreferredLanguage] = useState(artist.preferredLanguage || '');
  const [artistStatus, setArtistStatus] = useState<ArtistStatus>(artist.status || 'Active');
  const [notes, setNotes] = useState(artist.notes || '');

  // 2. Project info state
  const [projectName, setProjectName] = useState(primaryProject?.projectName || '');
  const [projectGenre, setProjectGenre] = useState(primaryProject?.genreName || artist.preferredGenre || '');
  const [projectPriority, setProjectPriority] = useState<'Normal' | 'Urgent'>(
    primaryProject?.priority === 'Urgent' ? 'Urgent' : 'Normal'
  );
  const [projectStatus, setProjectStatus] = useState<string>(primaryProject?.status || 'Registered');
  const [projectNotes, setProjectNotes] = useState(primaryProject?.notes || '');
  const [totalProjectPrice, setTotalProjectPrice] = useState(
    primaryProject ? String(primaryProject.totalProjectPrice) : ''
  );
  const [initialPaymentVal, setInitialPaymentVal] = useState(
    primaryProject ? String(primaryProject.initialPayment ?? 0) : '0'
  );
  const [remainingBalanceVal, setRemainingBalanceVal] = useState(
    primaryProject ? String(primaryProject.remainingBalance ?? 0) : '0'
  );

  // 3. Schedule info state
  const [scheduleEnabled, setScheduleEnabled] = useState(Boolean(primaryApt));
  const [scheduleDate, setScheduleDate] = useState(
    primaryApt?.appointmentDate || new Date().toISOString().slice(0, 10)
  );
  const [startTime, setStartTime] = useState(primaryApt?.startTime || '09:00');
  const [endTime, setEndTime] = useState(primaryApt?.endTime || '10:30');
  const [schedulePriority, setSchedulePriority] = useState<'Normal' | 'Urgent'>(
    primaryApt?.priority === 'Urgent' ? 'Urgent' : 'Normal'
  );
  const [scheduleStatus, setScheduleStatus] = useState<string>(primaryApt?.appointmentStatus || 'Scheduled');
  const [studioRoom, setStudioRoom] = useState(primaryApt?.studioRoom || defaultStudioRoom || 'Main Studio Room');
  const [producerNotes, setProducerNotes] = useState(primaryApt?.producerNotes || '');
  const [rescheduleReason, setRescheduleReason] = useState('');

  // 4. Financial — optional additional payment
  const [newPayAmount, setNewPayAmount] = useState('');
  const [newPayDate, setNewPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [newPayMethod, setNewPayMethod] = useState<(typeof PAYMENT_METHODS)[number]>('Cash');
  const [newPayNotes, setNewPayNotes] = useState('');

  // 5. Payment history inline edits keyed by paymentId
  const [paymentDrafts, setPaymentDrafts] = useState<
    Record<
      string,
      { amount: string; paymentDate: string; paymentMethod: (typeof PAYMENT_METHODS)[number]; notes: string; dirty: boolean }
    >
  >(() => {
    const map: Record<
      string,
      { amount: string; paymentDate: string; paymentMethod: (typeof PAYMENT_METHODS)[number]; notes: string; dirty: boolean }
    > = {};
    for (const p of payments) {
      if (!p.paymentId) continue;
      map[p.paymentId] = {
        amount: String(p.amountPaid),
        paymentDate: String(p.paymentDate || '').slice(0, 10),
        paymentMethod: PAYMENT_METHODS.includes(p.paymentMethod as (typeof PAYMENT_METHODS)[number])
          ? (p.paymentMethod as (typeof PAYMENT_METHODS)[number])
          : 'Cash',
        notes: p.notes || '',
        dirty: false,
      };
    }
    return map;
  });

  // 6. Registration date (editable, preserving originalRegistrationDate)
  const initialRegDateStr = (artist.registrationDate || artist.createdAt || new Date().toISOString()).slice(0, 10);
  const originalRegDateStr = (artist.originalRegistrationDate || artist.createdAt || new Date().toISOString()).slice(0, 10);
  const [registrationDate, setRegistrationDate] = useState(initialRegDateStr);
  const [registrationDateNote, setRegistrationDateNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Live financial preview (integer-safe preview matching backend formula)
  const liveFinance = useMemo(() => {
    const agreed = Number(totalProjectPrice) || primaryProject?.totalProjectPrice || 0;
    let totalPaid = 0;
    for (const p of payments) {
      if (p.paymentId && paymentDrafts[p.paymentId]) {
        totalPaid += Math.max(0, Number(paymentDrafts[p.paymentId].amount) || 0) - (p.refundedAmount || 0);
      } else {
        totalPaid += Math.max(0, Number(p.amountPaid) || 0) - (p.refundedAmount || 0);
      }
    }
    const additional = Math.max(0, Number(newPayAmount) || 0);
    const projectedPaid = Math.round((totalPaid + additional) * 100) / 100;
    const projectedRemaining = Math.max(0, Math.round((agreed - projectedPaid) * 100) / 100);
    return { agreed, projectedPaid, projectedRemaining };
  }, [totalProjectPrice, primaryProject, payments, paymentDrafts, newPayAmount]);

  const updatePaymentDraft = (
    paymentId: string,
    patch: Partial<{ amount: string; paymentDate: string; paymentMethod: (typeof PAYMENT_METHODS)[number]; notes: string }>
  ) => {
    setPaymentDrafts((prev) => ({
      ...prev,
      [paymentId]: {
        ...prev[paymentId],
        ...patch,
        dirty: true,
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);

    if (fullName.trim().length < 2) {
      setOpenSections((p) => ({ ...p, artist: true }));
      setError('Artist full name must be at least 2 characters.');
      return;
    }
    if (phoneNumber.trim().length < 9) {
      setOpenSections((p) => ({ ...p, artist: true }));
      setError('Please enter a valid primary phone number.');
      return;
    }

    const payload: CompleteArtistUpdatePayload = {
      artist: {
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        secondaryPhoneNumber: secondaryPhoneNumber.trim(),
        preferredGenre: preferredGenre.trim(),
        email: email.trim(),
        city: city.trim(),
        gender,
        preferredLanguage: preferredLanguage.trim(),
        status: artistStatus,
        notes: notes.trim(),
        registrationDate,
        registrationDateNote: registrationDateNote.trim(),
      },
    };

    if (primaryProject) {
      const parsedPrice = Number(totalProjectPrice);
      const parsedInitial = Number(initialPaymentVal);
      const parsedRemaining = Number(remainingBalanceVal);
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        setOpenSections((p) => ({ ...p, project: true, finance: true }));
        setError('Total payment must be greater than zero.');
        return;
      }
      if (!Number.isFinite(parsedInitial) || parsedInitial < 0) {
        setOpenSections((p) => ({ ...p, finance: true }));
        setError('Initial payment cannot be negative.');
        return;
      }
      if (!Number.isFinite(parsedRemaining) || parsedRemaining < 0) {
        setOpenSections((p) => ({ ...p, finance: true }));
        setError('Remaining payment cannot be negative.');
        return;
      }
      payload.project = {
        projectId: primaryProject.projectId,
        projectName: projectName.trim() || primaryProject.projectName,
        genreName: projectGenre.trim() || primaryProject.genreName,
        priority: projectPriority,
        status: projectStatus,
        notes: projectNotes.trim(),
        totalProjectPrice: parsedPrice,
      };
      payload.finance = {
        ...(payload.finance || {}),
        initialPayment: parsedInitial,
        totalProjectPrice: parsedPrice,
        remainingBalance: parsedRemaining,
      };
    }

    if (scheduleEnabled && scheduleDate) {
      payload.schedule = {
        appointmentId: primaryApt?.appointmentId,
        appointmentDate: scheduleDate,
        startTime,
        endTime,
        priority: schedulePriority,
        appointmentStatus: scheduleStatus,
        studioRoom: studioRoom.trim() || 'Main Studio Room',
        producerNotes: producerNotes.trim(),
        rescheduleReason: rescheduleReason.trim(),
      };
    }

    const dirtyPayments = Object.entries(paymentDrafts)
      .filter(([, d]) => d.dirty)
      .map(([paymentId, d]) => ({
        paymentId,
        amount: Number(d.amount),
        paymentDate: d.paymentDate,
        paymentMethod: d.paymentMethod,
        notes: d.notes.trim(),
        reason: 'Edited via Artist Profile',
      }));

    const addAmt = Number(newPayAmount);
    if (dirtyPayments.length > 0 || (Number.isFinite(addAmt) && addAmt > 0)) {
      payload.finance = { ...(payload.finance || {}) };
      if (dirtyPayments.length > 0) {
        for (const dp of dirtyPayments) {
          if (!Number.isFinite(dp.amount) || dp.amount <= 0) {
            setOpenSections((p) => ({ ...p, payments: true }));
            setError(`Payment ${dp.paymentId} amount must be greater than zero.`);
            return;
          }
        }
        payload.finance.editPayments = dirtyPayments;
      }
      if (Number.isFinite(addAmt) && addAmt > 0) {
        payload.finance.newPayment = {
          amount: addAmt,
          paymentDate: newPayDate,
          paymentMethod: newPayMethod,
          notes: newPayNotes.trim(),
        };
      }
    }

    setSaving(true);
    try {
      const res = await artistService.updateComplete(artist.artistId, payload);
      window.dispatchEvent(new CustomEvent('adibrass:payments-updated'));
      onSaved(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const renderSectionHeader = (
    key: SectionKey,
    title: string,
    subtitle: string,
    Icon: React.ElementType,
    accentClass = 'text-emerald-400'
  ) => (
    <button
      type="button"
      onClick={() => toggleSection(key)}
      aria-expanded={openSections[key]}
      className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-white/[0.03] transition-colors cursor-pointer touch-manipulation"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className={cn('h-9 w-9 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center shrink-0', accentClass)}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <div className="text-sm font-bold text-white truncate">{title}</div>
          <div className="text-[11px] text-zinc-400 truncate">{subtitle}</div>
        </div>
      </div>
      {openSections[key] ? (
        <ChevronUp className="h-4 w-4 text-zinc-400 shrink-0" />
      ) : (
        <ChevronDown className="h-4 w-4 text-zinc-400 shrink-0" />
      )}
    </button>
  );

  return (
    <form
      onSubmit={handleSave}
      data-testid="artist-complete-editor"
      className="space-y-3.5 pb-20 sm:pb-6"
    >
      {/* Top Editing Banner */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-4 py-3">
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-neon">
            Complete Profile Editor
          </div>
          <div className="text-sm font-semibold text-white truncate">
            {artist.fullName} <span className="font-mono text-xs text-zinc-400">({artist.artistId})</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="h-9 w-9 rounded-xl border border-white/15 bg-black/40 text-zinc-300 hover:text-white flex items-center justify-center shrink-0"
          aria-label="Cancel editing"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100 flex items-start gap-2"
        >
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 1. Artist Information */}
      <div className="rounded-2xl border border-white/12 bg-black/45 overflow-hidden">
        {renderSectionHeader('artist', '1. Artist Information', 'Name, phones, genre, email & city', User)}
        {openSections.artist && (
          <div className="px-4 pb-4 pt-2 border-t border-white/[0.07] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Full Name *</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="studio-input" required />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Primary Phone *</label>
              <input type="tel" inputMode="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="studio-input" required />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Secondary Phone</label>
              <input type="tel" inputMode="tel" value={secondaryPhoneNumber} onChange={(e) => setSecondaryPhoneNumber(e.target.value)} className="studio-input" />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Music Genre</label>
              <input type="text" value={preferredGenre} onChange={(e) => setPreferredGenre(e.target.value)} className="studio-input" />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Email</label>
              <input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className="studio-input" />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">City / Location</label>
              <input type="text" value={city} onChange={(e) => setCity(e.target.value)} className="studio-input" />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Gender</label>
              <select value={gender} onChange={(e) => setGender(e.target.value as 'Male' | 'Female' | 'Other' | '')} className="studio-input">
                <option value="">Not specified</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* 2. Project Information */}
      <div className="rounded-2xl border border-white/12 bg-black/45 overflow-hidden">
        {renderSectionHeader(
          'project',
          '2. Project Information',
          primaryProject ? `${primaryProject.projectType} • ${primaryProject.projectName}` : 'No linked project yet',
          Disc3,
          'text-purple-400'
        )}
        {openSections.project && (
          <div className="px-4 pb-4 pt-2 border-t border-white/[0.07]">
            {!primaryProject ? (
              <p className="text-xs text-zinc-400 py-2">No project is linked to this artist yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Project Title</label>
                  <input type="text" value={projectName} onChange={(e) => setProjectName(e.target.value)} className="studio-input" />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Type (Preserved)</label>
                  <input type="text" value={primaryProject.projectType} disabled className="studio-input opacity-70" />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Project Genre</label>
                  <input type="text" value={projectGenre} onChange={(e) => setProjectGenre(e.target.value)} className="studio-input" />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Status</label>
                  <select value={projectStatus} onChange={(e) => setProjectStatus(e.target.value)} className="studio-input">
                    {PROJECT_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Urgency / Priority</label>
                  <select value={projectPriority} onChange={(e) => setProjectPriority(e.target.value as 'Normal' | 'Urgent')} className="studio-input">
                    <option value="Normal">Normal</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Project Notes / Details</label>
                  <textarea rows={2} value={projectNotes} onChange={(e) => setProjectNotes(e.target.value)} className="studio-input !min-h-[76px]" />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Recording Schedule */}
      <div className="rounded-2xl border border-white/12 bg-black/45 overflow-hidden">
        {renderSectionHeader(
          'schedule',
          '3. Recording Schedule',
          primaryApt ? `${formatDate(primaryApt.appointmentDate)} • ${primaryApt.startTime}` : 'Create or update schedule',
          CalendarClock,
          'text-cyan-400'
        )}
        {openSections.schedule && (
          <div className="px-4 pb-4 pt-2 border-t border-white/[0.07] space-y-3.5">
            <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={scheduleEnabled}
                onChange={(e) => setScheduleEnabled(e.target.checked)}
                className="accent-emerald-400 h-4 w-4"
              />
              <span>
                {primaryApt
                  ? `Update existing appointment (${primaryApt.appointmentId} — preserves reschedule history)`
                  : 'Create initial recording appointment for this artist'}
              </span>
            </label>

            {scheduleEnabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <DualDatePicker
                    label="Recording Date (EC / GC)"
                    value={scheduleDate}
                    onChange={setScheduleDate}
                    required={false}
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Start Time</label>
                  <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="studio-input" />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">End Time</label>
                  <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="studio-input" />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Priority</label>
                  <select value={schedulePriority} onChange={(e) => setSchedulePriority(e.target.value as 'Normal' | 'Urgent')} className="studio-input">
                    <option value="Normal">Normal</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Schedule Status</label>
                  <select value={scheduleStatus} onChange={(e) => setScheduleStatus(e.target.value)} className="studio-input">
                    {APT_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Studio Room</label>
                  <input type="text" value={studioRoom} onChange={(e) => setStudioRoom(e.target.value)} className="studio-input" />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Change / Reschedule Reason</label>
                  <input type="text" value={rescheduleReason} onChange={(e) => setRescheduleReason(e.target.value)} placeholder="Optional note for history" className="studio-input" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Session Notes</label>
                  <textarea rows={2} value={producerNotes} onChange={(e) => setProducerNotes(e.target.value)} className="studio-input !min-h-[70px]" />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Financial Information */}
      <div className="rounded-2xl border border-white/12 bg-black/45 overflow-hidden">
        {renderSectionHeader(
          'finance',
          '4. Financial Information',
          `Balance: ${formatETB(liveFinance.projectedRemaining)} • Total: ${formatETB(liveFinance.agreed)}`,
          Wallet,
          'text-emerald-neon'
        )}
        {openSections.finance && (
          <div className="px-4 pb-4 pt-2 border-t border-white/[0.07] space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="text-[10px] uppercase text-zinc-400">Agreed Total</div>
                <div className="font-bold text-sm text-white mt-0.5 tabular-nums">{formatETB(liveFinance.agreed)}</div>
              </div>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <div className="text-[10px] uppercase text-emerald-300">Projected Paid</div>
                <div className="font-bold text-sm text-emerald-neon mt-0.5 tabular-nums">{formatETB(liveFinance.projectedPaid)}</div>
              </div>
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                <div className="text-[10px] uppercase text-amber-300">Remaining</div>
                <div className="font-bold text-sm text-amber-200 mt-0.5 tabular-nums">{formatETB(liveFinance.projectedRemaining)}</div>
              </div>
            </div>

            {primaryProject && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-emerald-300 mb-1">
                    Initial Payment (ETB)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={initialPaymentVal}
                    onChange={(e) => setInitialPaymentVal(e.target.value)}
                    className="studio-input font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-200 mb-1">
                    Total Payment (ETB)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    value={totalProjectPrice}
                    onChange={(e) => setTotalProjectPrice(e.target.value)}
                    className="studio-input font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-amber-300 mb-1">
                    Remaining Payment (ETB)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={remainingBalanceVal}
                    onChange={(e) => setRemainingBalanceVal(e.target.value)}
                    className="studio-input font-semibold tabular-nums !border-amber-400/45 text-amber-200"
                  />
                </div>
              </div>
            )}

            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-3.5 space-y-3">
              <div className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5" />
                <span>Record Additional Payment (Optional)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Amount (ETB)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={newPayAmount}
                    onChange={(e) => setNewPayAmount(e.target.value)}
                    className="studio-input"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Payment Method</label>
                  <select
                    value={newPayMethod}
                    onChange={(e) => setNewPayMethod(e.target.value as (typeof PAYMENT_METHODS)[number])}
                    className="studio-input"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <DualDatePicker
                    label="Payment Date (EC / GC)"
                    value={newPayDate}
                    onChange={setNewPayDate}
                    required={false}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Payment Note</label>
                  <input type="text" value={newPayNotes} onChange={(e) => setNewPayNotes(e.target.value)} placeholder="Optional receipt note" className="studio-input" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 5. Payment History */}
      <div className="rounded-2xl border border-white/12 bg-black/45 overflow-hidden">
        {renderSectionHeader(
          'payments',
          '5. Payment History',
          `${payments.length} recorded transaction(s) — edits preserve audit log`,
          Receipt,
          'text-amber-400'
        )}
        {openSections.payments && (
          <div className="px-4 pb-4 pt-2 border-t border-white/[0.07] space-y-3">
            {payments.length === 0 ? (
              <p className="text-xs text-zinc-400 py-2">No payments recorded yet.</p>
            ) : (
              payments.map((p) => {
                const pid = p.paymentId;
                const draft = pid ? paymentDrafts[pid] : null;
                return (
                  <div key={p.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono text-amber-300 font-semibold">{pid || p.receiptNumber}</span>
                      <span className="text-zinc-400">{p.receiptNumber}</span>
                    </div>
                    {draft && pid ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] uppercase text-zinc-400 mb-1">Amount (ETB)</label>
                          <input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min="0.01"
                            value={draft.amount}
                            onChange={(e) => updatePaymentDraft(pid, { amount: e.target.value })}
                            className="studio-input !min-h-[42px]"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase text-zinc-400 mb-1">Method</label>
                          <select
                            value={draft.paymentMethod}
                            onChange={(e) => updatePaymentDraft(pid, { paymentMethod: e.target.value as (typeof PAYMENT_METHODS)[number] })}
                            className="studio-input !min-h-[42px]"
                          >
                            {PAYMENT_METHODS.map((m) => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <DualDatePicker
                            label="Transaction Date (EC / GC)"
                            value={draft.paymentDate}
                            onChange={(v) => updatePaymentDraft(pid, { paymentDate: v })}
                            required={false}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] uppercase text-zinc-400 mb-1">Notes</label>
                          <input
                            type="text"
                            value={draft.notes}
                            onChange={(e) => updatePaymentDraft(pid, { notes: e.target.value })}
                            className="studio-input !min-h-[42px]"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="text-xs text-zinc-300">{formatETB(p.amountPaid)} • {formatDate(p.paymentDate)}</div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* 6. Registration Information */}
      <div className="rounded-2xl border border-white/12 bg-black/45 overflow-hidden">
        {renderSectionHeader(
          'registration',
          '6. Registration Information',
          `Original preserved: ${formatDate(originalRegDateStr)}`,
          History,
          'text-rose-400'
        )}
        {openSections.registration && (
          <div className="px-4 pb-4 pt-2 border-t border-white/[0.07] space-y-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs text-zinc-300">
              Original First Registration Date (permanently preserved):{' '}
              <strong className="text-emerald-300">{formatDate(originalRegDateStr)}</strong>
            </div>
            <DualDatePicker
              label="Current Registration Date (EC / GC)"
              value={registrationDate}
              onChange={setRegistrationDate}
              required={false}
            />
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Edit Note</label>
              <input
                type="text"
                value={registrationDateNote}
                onChange={(e) => setRegistrationDateNote(e.target.value)}
                placeholder="Reason for adjusting registration date"
                className="studio-input"
              />
            </div>
          </div>
        )}
      </div>

      {/* 7. Additional Details */}
      <div className="rounded-2xl border border-white/12 bg-black/45 overflow-hidden">
        {renderSectionHeader(
          'additional',
          '7. Additional Details',
          'Language, status & general studio notes',
          FileText,
          'text-sky-400'
        )}
        {openSections.additional && (
          <div className="px-4 pb-4 pt-2 border-t border-white/[0.07] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Artist ID (Read-only)</label>
              <input type="text" value={artist.artistId} disabled className="studio-input font-mono opacity-70" />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Profile Status</label>
              <select value={artistStatus} onChange={(e) => setArtistStatus(e.target.value as ArtistStatus)} className="studio-input">
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Preferred Language</label>
              <input type="text" value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)} placeholder="e.g. Amharic, English" className="studio-input" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">Artist Notes</label>
              <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="studio-input !min-h-[84px]" />
            </div>
          </div>
        )}
      </div>

      {/* Sticky Save / Cancel Action Bar (mobile keyboard-safe) */}
      <div className="sticky bottom-0 z-20 -mx-1 px-2 py-3 rounded-2xl border border-emerald-400/30 bg-[#0b0e0d]/95 backdrop-blur-xl shadow-[0_-12px_32px_rgba(0,0,0,0.65)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-white/10 min-h-[46px] disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          data-testid="complete-editor-save-btn"
          disabled={saving}
          className="studio-btn-primary min-h-[46px] px-6"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving Changes...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>Save Changes</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
