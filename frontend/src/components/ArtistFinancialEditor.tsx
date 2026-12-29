import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  Edit3,
  Loader2,
  Receipt,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import { DualDatePicker } from './DualDatePicker';
import { artistService } from '../services/artistService';
import { ApiError } from '../services/api';
import { formatETB } from '../utils/money';
import type { Artist, ArtistFinancialCorrectionPayload, ArtistPaymentRecord } from '../types/artist';
import type { MusicProject } from '../types/project';
import { cn } from '../utils/cn';

interface ArtistFinancialEditorProps {
  artist: Artist;
  projects: MusicProject[];
  payments: ArtistPaymentRecord[];
  onSaved: (message: string) => void;
  onCancel: () => void;
}

const PAYMENT_METHODS = ['Cash', 'Bank Transfer', 'Telebirr', 'Other'] as const;

export const ArtistFinancialEditor: React.FC<ArtistFinancialEditorProps> = ({
  artist,
  projects,
  payments,
  onSaved,
  onCancel,
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.projectId || '');
  const project = useMemo(
    () => projects.find((p) => p.projectId === selectedProjectId) || projects[0] || null,
    [projects, selectedProjectId]
  );

  const projectPayments = useMemo(
    () =>
      project
        ? payments.filter((p) => p.projectId === project.projectId && p.status !== 'Voided')
        : [],
    [payments, project]
  );

  const initialPayRecord = useMemo(() => {
    if (projectPayments.length === 0) return null;
    return [...projectPayments].sort((a, b) =>
      String(a.paymentDate || '').localeCompare(String(b.paymentDate || ''))
    )[0];
  }, [projectPayments]);

  const currentGrossPaid = useMemo(
    () =>
      Math.round(
        projectPayments.reduce((s, p) => s + Number(p.amountPaid || 0), 0) * 100
      ) / 100,
    [projectPayments]
  );

  const currentRefunds = useMemo(
    () =>
      Math.round(
        projectPayments.reduce((s, p) => s + Number(p.refundedAmount || 0), 0) * 100
      ) / 100,
    [projectPayments]
  );

  const [totalProjectPrice, setTotalProjectPrice] = useState(
    project ? String(project.totalProjectPrice) : '0'
  );
  const [initialPayment, setInitialPayment] = useState(
    initialPayRecord
      ? String(initialPayRecord.amountPaid)
      : project
      ? String(project.initialPayment || 0)
      : '0'
  );
  const [totalAmountPaid, setTotalAmountPaid] = useState(String(currentGrossPaid));
  const [adjustPaymentId, setAdjustPaymentId] = useState(
    projectPayments[projectPayments.length - 1]?.paymentId || initialPayRecord?.paymentId || ''
  );
  const [remainingMode, setRemainingMode] = useState<'auto' | 'manual_price' | 'manual_paid'>('auto');
  const [manualRemaining, setManualRemaining] = useState(
    project ? String(project.remainingBalance) : '0'
  );
  const [reason, setReason] = useState('');

  // Inline transaction edits keyed by paymentId
  const [txDrafts, setTxDrafts] = useState<
    Record<
      string,
      {
        amount: string;
        paymentDate: string;
        paymentMethod: (typeof PAYMENT_METHODS)[number];
        referenceNumber: string;
        notes: string;
        dirty: boolean;
      }
    >
  >(() => {
    const map: Record<
      string,
      {
        amount: string;
        paymentDate: string;
        paymentMethod: (typeof PAYMENT_METHODS)[number];
        referenceNumber: string;
        notes: string;
        dirty: boolean;
      }
    > = {};
    for (const p of projectPayments) {
      if (!p.paymentId) continue;
      map[p.paymentId] = {
        amount: String(p.amountPaid),
        paymentDate: String(p.paymentDate || '').slice(0, 10),
        paymentMethod: PAYMENT_METHODS.includes(p.paymentMethod as (typeof PAYMENT_METHODS)[number])
          ? (p.paymentMethod as (typeof PAYMENT_METHODS)[number])
          : 'Cash',
        referenceNumber: p.referenceNumber || '',
        notes: p.notes || '',
        dirty: false,
      };
    }
    return map;
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchProject = (nextId: string) => {
    setSelectedProjectId(nextId);
    const nextProj = projects.find((p) => p.projectId === nextId);
    const nextPays = payments.filter((p) => p.projectId === nextId && p.status !== 'Voided');
    const sortedPays = [...nextPays].sort((a, b) =>
      String(a.paymentDate || '').localeCompare(String(b.paymentDate || ''))
    );
    const gross = Math.round(nextPays.reduce((s, p) => s + Number(p.amountPaid || 0), 0) * 100) / 100;
    setTotalProjectPrice(nextProj ? String(nextProj.totalProjectPrice) : '0');
    setInitialPayment(
      sortedPays[0]
        ? String(sortedPays[0].amountPaid)
        : nextProj
        ? String(nextProj.initialPayment || 0)
        : '0'
    );
    setTotalAmountPaid(String(gross));
    setManualRemaining(nextProj ? String(nextProj.remainingBalance) : '0');
    setRemainingMode('auto');
    setAdjustPaymentId(sortedPays[sortedPays.length - 1]?.paymentId || '');
    const map: typeof txDrafts = {};
    for (const p of nextPays) {
      if (!p.paymentId) continue;
      map[p.paymentId] = {
        amount: String(p.amountPaid),
        paymentDate: String(p.paymentDate || '').slice(0, 10),
        paymentMethod: PAYMENT_METHODS.includes(p.paymentMethod as (typeof PAYMENT_METHODS)[number])
          ? (p.paymentMethod as (typeof PAYMENT_METHODS)[number])
          : 'Cash',
        referenceNumber: p.referenceNumber || '',
        notes: p.notes || '',
        dirty: false,
      };
    }
    setTxDrafts(map);
    setError(null);
  };

  // Sync top summary fields when admin edits Initial Payment on a 1-payment project
  const handleInitialPaymentChange = (val: string) => {
    setInitialPayment(val);
    if (projectPayments.length === 1 && initialPayRecord?.paymentId) {
      setTotalAmountPaid(val);
      setTxDrafts((prev) => ({
        ...prev,
        [initialPayRecord.paymentId!]: {
          ...prev[initialPayRecord.paymentId!],
          amount: val,
          dirty: true,
        },
      }));
    } else if (projectPayments.length > 1 && initialPayRecord?.paymentId) {
      const oldInit = Number(initialPayRecord.amountPaid || 0);
      const nextInit = Number(val);
      if (Number.isFinite(nextInit)) {
        const nextTotal = Math.max(0, Math.round((currentGrossPaid - oldInit + nextInit) * 100) / 100);
        setTotalAmountPaid(String(nextTotal));
      }
      setTxDrafts((prev) => ({
        ...prev,
        [initialPayRecord.paymentId!]: {
          ...prev[initialPayRecord.paymentId!],
          amount: val,
          dirty: true,
        },
      }));
    }
  };

  const handleTotalPaidChange = (val: string) => {
    setTotalAmountPaid(val);
    if (projectPayments.length === 1 && initialPayRecord?.paymentId) {
      setInitialPayment(val);
    }
  };

  const handleManualRemainingChange = (val: string) => {
    setManualRemaining(val);
    const desired = Number(val);
    if (!Number.isFinite(desired) || desired < 0) return;

    const netPaid = Math.max(0, (Number(totalAmountPaid) || 0) - currentRefunds);
    const totalPrice = Number(totalProjectPrice) || 0;

    if (remainingMode === 'manual_price') {
      // Adjust Total Project Payment so Remaining = Total - Net Paid
      const nextPrice = Math.round((netPaid + desired) * 100) / 100;
      setTotalProjectPrice(String(nextPrice));
    } else if (remainingMode === 'manual_paid') {
      // Adjust Total Paid so Remaining = Total - Net Paid
      const nextGross = Math.max(0, Math.round((totalPrice - desired + currentRefunds) * 100) / 100);
      setTotalAmountPaid(String(nextGross));
      if (projectPayments.length === 1) {
        setInitialPayment(String(nextGross));
      }
    }
  };

  const updateTxDraft = (
    paymentId: string,
    patch: Partial<(typeof txDrafts)[string]>
  ) => {
    setTxDrafts((prev) => {
      const next = {
        ...prev,
        [paymentId]: { ...prev[paymentId], ...patch, dirty: true },
      };
      // Re-sum Total Amount Paid cleanly when editing transaction rows
      const summed = Math.round(
        Object.values(next).reduce((s, d) => s + (Number(d.amount) || 0), 0) * 100
      ) / 100;
      setTotalAmountPaid(String(summed));
      if (initialPayRecord?.paymentId === paymentId && patch.amount !== undefined) {
        setInitialPayment(patch.amount);
      }
      return next;
    });
  };

  const preview = useMemo(() => {
    const agreed = Math.max(0, Number(totalProjectPrice) || 0);
    const grossPaid = Math.max(0, Number(totalAmountPaid) || 0);
    const netPaid = Math.max(0, Math.round((grossPaid - currentRefunds) * 100) / 100);
    const remaining = Math.max(0, Math.round((agreed - netPaid) * 100) / 100);
    const overpaid = Math.max(0, Math.round((netPaid - agreed) * 100) / 100);
    let status = 'Unpaid';
    if (currentRefunds > 0 && netPaid === 0) status = 'Refunded';
    else if (netPaid === 0) status = 'Unpaid';
    else if (overpaid > 0) status = 'Overpaid';
    else if (remaining === 0) status = 'Paid';
    else status = 'Partially Paid';
    return { agreed, grossPaid, netPaid, remaining, overpaid, status };
  }, [totalProjectPrice, totalAmountPaid, currentRefunds]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || saving) return;
    setError(null);

    const parsedPrice = Number(totalProjectPrice);
    const parsedInitial = Number(initialPayment);
    const parsedPaid = Number(totalAmountPaid);

    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError('Total Project Amount must be greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedInitial) || parsedInitial < 0) {
      setError('Initial Payment cannot be negative.');
      return;
    }
    if (!Number.isFinite(parsedPaid) || parsedPaid < 0) {
      setError('Total Paid cannot be negative.');
      return;
    }

    const dirtyTx = Object.entries(txDrafts)
      .filter(([, d]) => d.dirty)
      .map(([paymentId, d]) => ({
        paymentId,
        amount: Number(d.amount),
        paymentDate: d.paymentDate,
        paymentMethod: d.paymentMethod,
        referenceNumber: d.referenceNumber.trim(),
        notes: d.notes.trim(),
        reason: reason.trim() || 'Financial correction via Artist Profile',
      }));

    for (const tx of dirtyTx) {
      if (!Number.isFinite(tx.amount) || tx.amount <= 0) {
        setError(`Payment ${tx.paymentId} amount must be greater than zero.`);
        return;
      }
    }

    const payload: ArtistFinancialCorrectionPayload = {
      projectId: project.projectId,
      totalProjectPrice: parsedPrice,
      reason: reason.trim() || 'Financial correction via Artist Profile',
    };

    if (dirtyTx.length > 0) {
      payload.editPayments = dirtyTx;
    } else if (Math.abs(parsedInitial - Number(initialPayRecord?.amountPaid ?? project.initialPayment ?? 0)) > 0.001) {
      payload.initialPayment = parsedInitial;
    }

    // Only send totalAmountPaid reconciliation if user changed it independently of inline tx edits
    const draftSum =
      dirtyTx.length > 0
        ? Math.round(
            Object.values(txDrafts).reduce((s, d) => s + (Number(d.amount) || 0), 0) * 100
          ) / 100
        : currentGrossPaid;

    if (Math.abs(parsedPaid - draftSum) > 0.001) {
      payload.totalAmountPaid = parsedPaid;
      if (adjustPaymentId) payload.adjustPaymentId = adjustPaymentId;
    }

    setSaving(true);
    try {
      const res = await artistService.correctFinancials(artist.artistId, payload);
      window.dispatchEvent(new CustomEvent('adibrass:payments-updated'));
      onSaved(res.message);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to save financial corrections. Please verify values and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!project) {
    return (
      <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 space-y-3">
        <p className="text-sm text-amber-200">
          This artist does not have a music project yet. Create a project first to manage financial values.
        </p>
        <button type="button" onClick={onCancel} className="studio-btn-ghost">
          Close
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      data-testid="artist-financial-editor"
      className="rounded-3xl border border-emerald-400/40 bg-[#07110d]/95 p-4 sm:p-6 space-y-5 shadow-[0_20px_54px_rgba(0,0,0,0.65),0_0_28px_rgba(0,255,102,0.1)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-emerald-500/20 pb-3.5">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-neon shrink-0">
            <Edit3 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold text-white">
              Correct Artist Financial Amounts
            </h3>
            <p className="text-xs text-emerald-200/80 mt-0.5">
              In-place correction for <strong>{artist.fullName}</strong> ({artist.artistId}) — never creates duplicate payments.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          aria-label="Close financial editor"
          className="h-9 w-9 rounded-xl border border-white/15 bg-black/40 text-zinc-300 hover:text-white flex items-center justify-center shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Multi-project selector if artist has >1 project */}
      {projects.length > 1 && (
        <div>
          <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
            Select Project to Correct
          </label>
          <select
            value={project.projectId}
            onChange={(e) => switchProject(e.target.value)}
            className="studio-input"
          >
            {projects.map((p) => (
              <option key={p.projectId} value={p.projectId}>
                {p.projectName} ({p.projectId}) — {formatETB(p.totalProjectPrice)}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Safety badge */}
      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-3.5 py-2.5 text-[11px] sm:text-xs text-emerald-200 flex items-start gap-2">
        <ShieldCheck className="h-4 w-4 text-emerald-neon shrink-0 mt-0.5" />
        <span>
          Edits update the existing record in place, recalculate running ledger balances atomically, and log before/after values to the Financial Audit Trail.
        </span>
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

      {/* 4 Core Financial Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div>
          <label
            htmlFor="fin-total-price"
            className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-300 mb-1.5"
          >
            <span>Total Project Amount (ETB)</span>
            <span className="text-[10px] text-emerald-300 font-semibold">Editable</span>
          </label>
          <input
            id="fin-total-price"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            value={totalProjectPrice}
            onChange={(e) => setTotalProjectPrice(e.target.value)}
            disabled={saving}
            className="studio-input text-base font-semibold tabular-nums"
          />
        </div>

        <div>
          <label
            htmlFor="fin-initial-payment"
            className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-300 mb-1.5"
          >
            <span>Initial Payment (ETB)</span>
            <span className="text-[10px] text-emerald-300 font-semibold">Editable</span>
          </label>
          <input
            id="fin-initial-payment"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={initialPayment}
            onChange={(e) => handleInitialPaymentChange(e.target.value)}
            disabled={saving}
            className="studio-input text-base font-semibold tabular-nums"
          />
        </div>

        <div>
          <label
            htmlFor="fin-total-paid"
            className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-300 mb-1.5"
          >
            <span>Total Paid (ETB)</span>
            <span className="text-[10px] text-emerald-300 font-semibold">
              {projectPayments.length > 0 ? 'Editable' : 'No payments'}
            </span>
          </label>
          <input
            id="fin-total-paid"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={totalAmountPaid}
            onChange={(e) => handleTotalPaidChange(e.target.value)}
            disabled={saving || projectPayments.length === 0}
            className="studio-input text-base font-semibold tabular-nums disabled:opacity-55"
          />
          {projectPayments.length > 1 && (
            <div className="mt-1.5">
              <label className="block text-[10px] text-zinc-400 mb-0.5">
                Apply total-paid difference to:
              </label>
              <select
                value={adjustPaymentId}
                onChange={(e) => setAdjustPaymentId(e.target.value)}
                className="studio-input !min-h-[38px] !py-1.5 text-xs"
              >
                {projectPayments.map((p) => (
                  <option key={p.id} value={p.paymentId || ''}>
                    {p.paymentId} — {formatETB(p.amountPaid)} ({p.paymentDate})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-zinc-300 mb-1.5">
            <span>Remaining Balance (ETB)</span>
            <span className="text-[10px] text-amber-300 font-semibold inline-flex items-center gap-1">
              <Calculator className="h-3 w-3" />
              {remainingMode === 'auto' ? 'Auto' : 'Adjusting'}
            </span>
          </div>
          {remainingMode === 'auto' ? (
            <div className="studio-input flex items-center justify-between font-bold text-base tabular-nums text-amber-200 !bg-amber-500/10 !border-amber-400/35">
              <span>{formatETB(preview.remaining)}</span>
              <span className="text-[10px] uppercase tracking-wider text-amber-300">
                {preview.status}
              </span>
            </div>
          ) : (
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={manualRemaining}
              onChange={(e) => handleManualRemainingChange(e.target.value)}
              disabled={saving}
              className="studio-input text-base font-bold tabular-nums !border-amber-400/50 text-amber-200"
            />
          )}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {([
              { id: 'auto' as const, label: 'Auto (Total − Paid)' },
              { id: 'manual_price' as const, label: 'Set → adjust Total' },
              ...(projectPayments.length > 0
                ? [{ id: 'manual_paid' as const, label: 'Set → adjust Paid' }]
                : []),
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRemainingMode(opt.id);
                  setManualRemaining(String(preview.remaining));
                }}
                className={cn(
                  'rounded-lg px-2 py-1 text-[10px] font-semibold border transition-colors',
                  remainingMode === opt.id
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Reconciliation Preview */}
      <div className="grid grid-cols-3 gap-2 text-center rounded-2xl border border-white/10 bg-black/45 p-3">
        <div>
          <div className="text-[10px] uppercase text-zinc-400">New Total</div>
          <div className="text-xs sm:text-sm font-bold text-white tabular-nums mt-0.5">
            {formatETB(preview.agreed)}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-emerald-300">New Net Paid</div>
          <div className="text-xs sm:text-sm font-bold text-emerald-neon tabular-nums mt-0.5">
            {formatETB(preview.netPaid)}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase text-amber-300">
            {preview.overpaid > 0 ? 'Overpaid' : 'Remaining'}
          </div>
          <div className={cn('text-xs sm:text-sm font-bold tabular-nums mt-0.5', preview.overpaid > 0 ? 'text-rose-300' : 'text-amber-200')}>
            {preview.overpaid > 0 ? formatETB(preview.overpaid) : formatETB(preview.remaining)}
          </div>
        </div>
      </div>

      {/* Individual Transaction Corrections */}
      {projectPayments.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
            <Receipt className="h-3.5 w-3.5 text-amber-400" />
            <span>Correct Existing Transactions ({projectPayments.length})</span>
          </div>
          <div className="space-y-2.5">
            {projectPayments.map((p) => {
              const pid = p.paymentId;
              const draft = pid ? txDrafts[pid] : null;
              if (!pid || !draft) return null;
              return (
                <div
                  key={p.id}
                  className={cn(
                    'rounded-2xl border p-3.5 space-y-3',
                    draft.dirty
                      ? 'border-emerald-400/45 bg-emerald-500/[0.06]'
                      : 'border-white/10 bg-white/[0.02]'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-amber-300">
                      {pid} • {p.receiptNumber}
                    </span>
                    {draft.dirty && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Modified
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] uppercase text-zinc-400 mb-1">
                        Amount (ETB)
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0.01"
                        value={draft.amount}
                        onChange={(e) => updateTxDraft(pid, { amount: e.target.value })}
                        className="studio-input !min-h-[42px] font-semibold tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-zinc-400 mb-1">
                        Method
                      </label>
                      <select
                        value={draft.paymentMethod}
                        onChange={(e) =>
                          updateTxDraft(pid, {
                            paymentMethod: e.target.value as (typeof PAYMENT_METHODS)[number],
                          })
                        }
                        className="studio-input !min-h-[42px]"
                      >
                        {PAYMENT_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <DualDatePicker
                        label="Payment Date (EC / GC)"
                        value={draft.paymentDate}
                        onChange={(v) => updateTxDraft(pid, { paymentDate: v })}
                        required={false}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-zinc-400 mb-1">
                        Reference #
                      </label>
                      <input
                        type="text"
                        value={draft.referenceNumber}
                        onChange={(e) => updateTxDraft(pid, { referenceNumber: e.target.value })}
                        placeholder="Optional transfer ref"
                        className="studio-input !min-h-[42px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-zinc-400 mb-1">
                        Notes
                      </label>
                      <input
                        type="text"
                        value={draft.notes}
                        onChange={(e) => updateTxDraft(pid, { notes: e.target.value })}
                        placeholder="Receipt note"
                        className="studio-input !min-h-[42px]"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Correction Reason */}
      <div>
        <label
          htmlFor="fin-correction-reason"
          className="block text-[11px] uppercase tracking-wider text-zinc-300 mb-1.5"
        >
          Reason for Correction (saved in audit log)
        </label>
        <input
          id="fin-correction-reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Corrected mistyped initial payment from 50,000 to 5,000 ETB"
          disabled={saving}
          className="studio-input"
        />
      </div>

      {/* Sticky mobile keyboard-safe Save / Cancel bar */}
      <div className="sticky bottom-0 z-20 -mx-1 px-2 py-3 rounded-2xl border border-emerald-400/35 bg-[#06110c]/96 backdrop-blur-xl shadow-[0_-10px_28px_rgba(0,0,0,0.65)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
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
          data-testid="save-financial-changes-btn"
          disabled={saving}
          className="studio-btn-primary min-h-[46px] px-5"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving Financial Changes...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>Save Financial Changes</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
};
