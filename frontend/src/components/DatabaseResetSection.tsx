import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { systemService } from '../services/systemService';
import { ApiError } from '../services/api';
import { cn } from '../utils/cn';

const CONFIRMATION_PHRASE = 'RESET ENTIRE DATABASE';

export const DatabaseResetSection: React.FC = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultSummary, setResultSummary] = useState<{
    message: string;
    totalDeleted: number;
    preResetBackupId: string | null;
    preservedAdminCount: number;
  } | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow || '';
      window.removeEventListener('keydown', onKey);
    };
  }, [modalOpen, submitting]);

  const resetFormState = () => {
    setCurrentPassword('');
    setConfirmPassword('');
    setConfirmation('');
    setShowCurrent(false);
    setShowConfirm(false);
    setError(null);
  };

  const openModal = () => {
    resetFormState();
    setResultSummary(null);
    setModalOpen(true);
  };

  const closeModal = () => {
    if (submitting) return;
    setModalOpen(false);
    resetFormState();
  };

  const passwordsEntered = currentPassword.length > 0 && confirmPassword.length > 0;
  const passwordsMatch = passwordsEntered && currentPassword === confirmPassword;
  const phraseMatches = confirmation.trim() === CONFIRMATION_PHRASE;
  const canSubmit = passwordsMatch && phraseMatches && !submitting;

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!currentPassword || !confirmPassword) {
      setError('Please enter and confirm your current administrator password.');
      return;
    }
    if (currentPassword !== confirmPassword) {
      setError('Password confirmation does not match your current password.');
      return;
    }
    if (confirmation.trim() !== CONFIRMATION_PHRASE) {
      setError(`Type "${CONFIRMATION_PHRASE}" exactly to confirm.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await systemService.resetDatabase({
        currentPassword,
        confirmPassword,
        confirmation: confirmation.trim(),
      });
      setResultSummary({
        message: res.message,
        totalDeleted: res.data.totalDeleted,
        preResetBackupId: res.data.preResetBackupId,
        preservedAdminCount: res.data.preservedAdminCount,
      });
      resetFormState();
      setModalOpen(false);
      // Notify live dashboard widgets to refresh after business data reset
      window.dispatchEvent(new CustomEvent('adibrass:payments-updated'));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Database reset failed. Please verify your password and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const modalPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {modalOpen && (
              <motion.div
                data-testid="database-reset-modal-overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                onClick={closeModal}
                className="fixed inset-0 z-[9600] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md safe-top safe-bottom"
              >
                <motion.div
                  data-testid="database-reset-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="reset-db-modal-title"
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 16, scale: 0.97 }}
                  transition={{ duration: 0.2 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-rose-500/50 bg-[#12080b]/96 backdrop-blur-2xl shadow-[0_28px_80px_rgba(0,0,0,0.85),0_0_40px_rgba(244,63,94,0.25)] p-5 sm:p-6 space-y-5"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="h-11 w-11 rounded-2xl bg-rose-500/20 border border-rose-500/50 flex items-center justify-center text-rose-400 shrink-0 shadow-[0_0_20px_rgba(244,63,94,0.3)]">
                        <ShieldAlert className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3
                          id="reset-db-modal-title"
                          className="font-display text-lg font-bold text-white"
                        >
                          Confirm Database Reset
                        </h3>
                        <p className="text-xs text-rose-200/85 mt-0.5">
                          Irreversible business data deletion • Protected by double password check
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={closeModal}
                      disabled={submitting}
                      aria-label="Close confirmation dialog"
                      className="h-9 w-9 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 border border-white/10 shrink-0 disabled:opacity-40"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Warning summary */}
                  <div className="rounded-2xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-100 space-y-1.5 leading-relaxed">
                    <div className="font-semibold flex items-center gap-1.5 text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>This will permanently delete all studio business data:</span>
                    </div>
                    <p className="text-rose-100/90">
                      Artists &amp; profiles, music genres &amp; projects, recording schedules &amp;
                      appointment histories, payments, refunds, expenses, financial audit logs,
                      notifications, and reminder histories.
                    </p>
                    <p className="text-emerald-300/95 pt-1">
                      <strong>Preserved:</strong> All Admin accounts &amp; credentials, essential
                      system settings, database indexes/schema, backup archives, and activity logs.
                      An automatic pre-reset snapshot is created before deletion.
                    </p>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-400/50 bg-rose-500/20 px-3.5 py-2.5 text-xs text-rose-100 flex items-start gap-2"
                    >
                      <AlertTriangle className="h-4 w-4 text-rose-300 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  <form onSubmit={handleReset} className="space-y-4" autoComplete="off">
                    {/* Password 1 */}
                    <div>
                      <label
                        htmlFor="reset-current-password"
                        className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-1.5"
                      >
                        Current Admin Password
                      </label>
                      <div className="relative">
                        <Lock className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="reset-current-password"
                          name="resetCurrentPassword"
                          type={showCurrent ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Enter current admin password"
                          disabled={submitting}
                          className="studio-input !pl-10 !pr-11"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrent((s) => !s)}
                          aria-label={showCurrent ? 'Hide password' : 'Show password'}
                          className="h-9 w-9 absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white"
                        >
                          {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Password 2 */}
                    <div>
                      <label
                        htmlFor="reset-confirm-password"
                        className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-1.5"
                      >
                        Confirm Admin Password
                      </label>
                      <div className="relative">
                        <Lock className="h-4 w-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="reset-confirm-password"
                          name="resetConfirmPassword"
                          type={showConfirm ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter admin password to confirm"
                          disabled={submitting}
                          className={cn(
                            'studio-input !pl-10 !pr-11',
                            passwordsEntered &&
                              (passwordsMatch
                                ? '!border-emerald-400/60'
                                : '!border-rose-400/70')
                          )}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirm((s) => !s)}
                          aria-label={showConfirm ? 'Hide confirmation password' : 'Show confirmation password'}
                          className="h-9 w-9 absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white"
                        >
                          {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {passwordsEntered && (
                        <p
                          className={cn(
                            'mt-1 text-[11px] font-medium',
                            passwordsMatch ? 'text-emerald-300' : 'text-rose-300'
                          )}
                        >
                          {passwordsMatch
                            ? 'Passwords match.'
                            : 'Passwords do not match.'}
                        </p>
                      )}
                    </div>

                    {/* Explicit confirmation phrase */}
                    <div>
                      <label
                        htmlFor="reset-phrase-input"
                        className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-1.5"
                      >
                        Type <span className="font-mono text-rose-300">{CONFIRMATION_PHRASE}</span>
                      </label>
                      <input
                        id="reset-phrase-input"
                        name="resetConfirmationPhrase"
                        type="text"
                        autoComplete="off"
                        value={confirmation}
                        onChange={(e) => setConfirmation(e.target.value)}
                        placeholder={CONFIRMATION_PHRASE}
                        disabled={submitting}
                        className="studio-input font-mono text-xs sm:text-sm"
                      />
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={closeModal}
                        disabled={submitting}
                        className="rounded-xl border border-white/15 bg-white/[0.05] px-4 py-3 text-sm font-medium text-zinc-200 hover:bg-white/10 min-h-[46px] disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        data-testid="confirm-database-reset-btn"
                        disabled={!canSubmit}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-700 to-red-600 border border-rose-400/60 px-5 py-3 text-sm font-bold text-white shadow-[0_0_24px_rgba(244,63,94,0.38)] hover:brightness-110 transition-all min-h-[46px] disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Resetting Database...</span>
                          </>
                        ) : (
                          <>
                            <Trash2 className="h-4 w-4" />
                            <span>Permanently Reset Database</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <section
      data-testid="settings-danger-zone"
      className="rounded-3xl border border-rose-500/45 bg-gradient-to-br from-rose-950/40 via-[#12080b]/90 to-black/95 p-5 sm:p-6 shadow-[0_18px_48px_rgba(0,0,0,0.65),0_0_32px_rgba(244,63,94,0.12)] space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="h-11 w-11 rounded-2xl bg-rose-500/18 border border-rose-500/45 flex items-center justify-center text-rose-400 shrink-0 shadow-[0_0_20px_rgba(244,63,94,0.22)]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-rose-400">
              Danger Zone
            </div>
            <h3 className="font-display text-base sm:text-lg font-bold text-white">
              Reset Entire Database
            </h3>
            <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed max-w-2xl">
              Permanently deletes all application business data — artists, schedules, recording
              histories, payments, refunds, expenses, financial audit logs, and notifications.
              All Admin accounts, credentials, essential settings, schemas, and indexes are strictly
              preserved. Requires double password confirmation and creates an automatic pre-reset
              backup snapshot.
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="open-database-reset-btn"
          onClick={openModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600/90 hover:bg-rose-500 border border-rose-400/60 px-5 py-3 text-sm font-bold text-white shadow-[0_0_24px_rgba(244,63,94,0.32)] transition-all min-h-[46px] shrink-0 w-full sm:w-auto cursor-pointer"
        >
          <Trash2 className="h-4 w-4 shrink-0" />
          <span>Reset Database</span>
        </button>
      </div>

      {resultSummary && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-400/40 bg-emerald-500/12 px-4 py-3 text-xs sm:text-sm text-emerald-100 flex items-start gap-2.5"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-neon shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-semibold">{resultSummary.message}</div>
            <div className="text-[11px] text-emerald-200/85">
              Preserved admin account(s): {resultSummary.preservedAdminCount} • Safety snapshot:{' '}
              <span className="font-mono">{resultSummary.preResetBackupId || 'N/A'}</span>
            </div>
          </div>
        </div>
      )}

      {modalPortal}
    </section>
  );
};
