import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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

  // All THREE mandatory fields start directly editable with the exact database values
  const [initialPayment, setInitialPayment] = useState(
    project ? String(project.initialPayment ?? 0) : '0'
  );
  const [totalPayment, setTotalPayment] = useState(
    project ? String(project.totalProjectPrice ?? 0) : '0'
  );
  const [remainingPayment, setRemainingPayment] = useState(
    project ? String(project.remainingBalance ?? 0) : '0'
  );
  const [totalAmountPaid, setTotalAmountPaid] = useState(
    project ? String(project.totalPaymentsReceived ?? 0) : '0'
  );
  const [reason, setReason] = useState('');
  const [showTransactions, setShowTransactions] = useState(false);

  const buildTxDrafts = (list: ArtistPaymentRecord[]) => {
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
    for (const p of list) {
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
  };

  const [txDrafts, setTxDrafts] = useState(() => buildTxDrafts(projectPayments));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchProject = (nextId: string) => {
    setSelectedProjectId(nextId);
    const nextProj = projects.find((p) => p.projectId === nextId);
    const nextPays = payments.filter((p) => p.projectId === nextId && p.status !== 'Voided');
    setInitialPayment(nextProj ? String(nextProj.initialPayment ?? 0) : '0');
    setTotalPayment(nextProj ? String(nextProj.totalProjectPrice ?? 0) : '0');
    setRemainingPayment(nextProj ? String(nextProj.remainingBalance ?? 0) : '0');
    setTotalAmountPaid(nextProj ? String(nextProj.totalPaymentsReceived ?? 0) : '0');
    setTxDrafts(buildTxDrafts(nextPays));
    setError(null);
  };

  const updateTxDraft = (paymentId: string, patch: Partial<(typeof txDrafts)[string]>) => {
    setTxDrafts((prev) => ({
      ...prev,
      [paymentId]: { ...prev[paymentId], ...patch, dirty: true },
    }));
  };

  const handleAutoCalcRemaining = () => {
    const total = Math.max(0, Number(totalPayment) || 0);
    const init = Math.max(0, Number(initialPayment) || 0);
    const paid = Math.max(0, Number(totalAmountPaid) || 0);
    const deducted = Math.max(paid, init);
    const nextRem = Math.max(0, Math.round((total - deducted) * 100) / 100);
    setRemainingPayment(String(nextRem));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || saving) return;
    setError(null);

    const parsedInitial = Number(initialPayment);
    const parsedTotal = Number(totalPayment);
    const parsedRemaining = Number(remainingPayment);
    const parsedPaid = Number(totalAmountPaid);

    if (!Number.isFinite(parsedInitial) || parsedInitial < 0) {
      setError('Initial Payment must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      setError('Total Payment must be greater than zero.');
      return;
    }
    if (!Number.isFinite(parsedRemaining) || parsedRemaining < 0) {
      setError('Remaining Payment must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(parsedPaid) || parsedPaid < 0) {
      setError('Total Amount Paid must be a valid non-negative number.');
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
      initialPayment: parsedInitial,
      totalProjectPrice: parsedTotal,
      totalPayment: parsedTotal,
      remainingBalance: parsedRemaining,
      remainingPayment: parsedRemaining,
      reason: reason.trim() || 'Financial correction via Artist Profile',
    };

    if (Math.abs(parsedPaid - Number(project.totalPaymentsReceived || 0)) > 0.001) {
      payload.totalAmountPaid = parsedPaid;
    }
    if (dirtyTx.length > 0) {
      payload.editPayments = dirtyTx;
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
          : 'Unable to save financial changes. Please verify your values and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!project) {
    return (
      <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 space-y-3">
        <p className="text-sm text-amber-200">
          This artist does not have a music project yet. Create a project first to edit financial values.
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
      className="rounded-3xl border border-emerald-400/45 bg-[#07110d]/96 p-4 sm:p-6 space-y-5 shadow-[0_20px_54px_rgba(0,0,0,0.65),0_0_28px_rgba(0,255,102,0.12)]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-emerald-500/20 pb-3.5">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-neon shrink-0">
            <Edit3 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold text-white">
              Edit Financial Information
            </h3>
            <p className="text-xs text-emerald-200/80 mt-0.5">
              Direct correction for <strong>{artist.fullName}</strong> ({artist.artistId}) • All three fields save independently.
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

      {projects.length > 1 && (
        <div>
          <label className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
            Project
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

      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-3.5 py-2.5 text-[11px] sm:text-xs text-emerald-200 flex items-start gap-2">
        <ShieldCheck className="h-4 w-4 text-emerald-neon shrink-0 mt-0.5" />
        <span>
          Financial corrections persist directly to the artist&apos;s project record and audit log.{' '}
          <strong>Does not create a new payment transaction</strong> or add duplicate income to your dashboard.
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

      {/* Three Mandatory Directly Editable Numeric Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div>
          <label
            htmlFor="edit-initial-payment"
            className="block text-[11px] font-bold uppercase tracking-wider text-emerald-300 mb-1.5"
          >
            Initial Payment (ETB)
          </label>
          <input
            id="edit-initial-payment"
            data-testid="edit-initial-payment"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={initialPayment}
            onChange={(e) => setInitialPayment(e.target.value)}
            disabled={saving}
            className="studio-input text-base font-bold tabular-nums !border-emerald-400/40"
          />
          <p className="mt-1 text-[10px] text-zinc-400">
            Current: {formatETB(project.initialPayment || 0)}
          </p>
        </div>

        <div>
          <label
            htmlFor="edit-total-payment"
            className="block text-[11px] font-bold uppercase tracking-wider text-white mb-1.5"
          >
            Total Payment (ETB)
          </label>
          <input
            id="edit-total-payment"
            data-testid="edit-total-payment"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            value={totalPayment}
            onChange={(e) => setTotalPayment(e.target.value)}
            disabled={saving}
            className="studio-input text-base font-bold tabular-nums !border-emerald-400/40"
          />
          <p className="mt-1 text-[10px] text-zinc-400">
            Current: {formatETB(project.totalProjectPrice || 0)}
          </p>
        </div>

        <div>
          <label
            htmlFor="edit-remaining-payment"
            className="block text-[11px] font-bold uppercase tracking-wider text-amber-300 mb-1.5"
          >
            Remaining Payment (ETB)
          </label>
          <input
            id="edit-remaining-payment"
            data-testid="edit-remaining-payment"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={remainingPayment}
            onChange={(e) => setRemainingPayment(e.target.value)}
            disabled={saving}
            className="studio-input text-base font-bold tabular-nums !border-amber-400/50 text-amber-200"
          />
          <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
            <span className="text-zinc-400">
              Current: {formatETB(project.remainingBalance || 0)}
            </span>
            <button
              type="button"
              onClick={handleAutoCalcRemaining}
              className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold cursor-pointer"
            >
              <Calculator className="h-3 w-3" />
              Auto-calc
            </button>
          </div>
        </div>
      </div>

      {/* Optional Total Amount Paid correction */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
        <div>
          <label
            htmlFor="edit-total-paid"
            className="block text-[11px] uppercase tracking-wider text-zinc-300 mb-1.5"
          >
            Total Amount Paid Summary (Optional, ETB)
          </label>
          <input
            id="edit-total-paid"
            data-testid="edit-total-paid"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={totalAmountPaid}
            onChange={(e) => setTotalAmountPaid(e.target.value)}
            disabled={saving}
            className="studio-input text-sm font-semibold tabular-nums"
          />
        </div>

        <div>
          <label
            htmlFor="fin-correction-reason"
            className="block text-[11px] uppercase tracking-wider text-zinc-300 mb-1.5"
          >
            Reason for Correction (Audit Log)
          </label>
          <input
            id="fin-correction-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Fixed mistyped payment amount"
            disabled={saving}
            className="studio-input text-sm"
          />
        </div>
      </div>

      {/* Optional Collapsible Individual Payment Records */}
      {projectPayments.length > 0 && (
        <div className="rounded-2xl border border-white/10 bg-black/35 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTransactions((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.03]"
          >
            <span className="inline-flex items-center gap-2">
              <Receipt className="h-3.5 w-3.5 text-amber-400" />
              <span>Optional: Edit Individual Payment Transactions ({projectPayments.length})</span>
            </span>
            {showTransactions ? (
              <ChevronUp className="h-4 w-4 text-zinc-400" />
            ) : (
              <ChevronDown className="h-4 w-4 text-zinc-400" />
            )}
          </button>

          {showTransactions && (
            <div className="p-3.5 border-t border-white/[0.08] space-y-2.5">
              {projectPayments.map((p) => {
                const pid = p.paymentId;
                const draft = pid ? txDrafts[pid] : null;
                if (!pid || !draft) return null;
                return (
                  <div
                    key={p.id}
                    className={cn(
                      'rounded-xl border p-3 space-y-2.5',
                      draft.dirty
                        ? 'border-emerald-400/45 bg-emerald-500/[0.06]'
                        : 'border-white/10 bg-white/[0.02]'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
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
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] uppercase text-zinc-400 mb-1">
                          Notes
                        </label>
                        <input
                          type="text"
                          value={draft.notes}
                          onChange={(e) => updateTxDraft(pid, { notes: e.target.value })}
                          className="studio-input !min-h-[42px]"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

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
