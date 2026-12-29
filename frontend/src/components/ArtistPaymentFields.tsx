import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { usePreferences } from '../contexts/PreferencesContext';
import { formatETB } from '../utils/money';
import { cn } from '../utils/cn';

export type StudioPaymentMethod = 'Cash' | 'Bank Transfer' | 'Telebirr' | 'Other';

interface ArtistPaymentFieldsProps {
  /** 'register' matches original registration auto-calc display; 'edit' makes all 3 directly editable & auto-synced */
  mode?: 'register' | 'edit';
  totalPayment: string;
  onTotalPaymentChange: (value: string) => void;
  initialPayment: string;
  onInitialPaymentChange: (value: string) => void;
  /** Used in edit mode for the editable Remaining Payment field */
  remainingPayment?: string;
  onRemainingPaymentChange?: (value: string) => void;
  /** Any additional real payments recorded beyond initialPayment (prevents double-counting during sync) */
  additionalPaid?: number;
  /** Optional payment method selector (used in registration mode when initial payment > 0) */
  paymentMethod?: StudioPaymentMethod;
  onPaymentMethodChange?: (method: StudioPaymentMethod) => void;
  showPaymentMethod?: boolean;
  disabled?: boolean;
}

const PAYMENT_METHODS: readonly StudioPaymentMethod[] = [
  'Cash',
  'Bank Transfer',
  'Telebirr',
  'Other',
];

function computeSyncedRemaining(totalStr: string, initStr: string, additionalPaid = 0): string {
  const total = Number(totalStr);
  const init = Number(initStr);
  if (!Number.isFinite(total) || total < 0) return '0';
  const safeInit = Number.isFinite(init) && init > 0 ? init : 0;
  const safeExtra = Number.isFinite(additionalPaid) && additionalPaid > 0 ? additionalPaid : 0;
  const remaining = Math.max(0, Math.round((total - safeInit - safeExtra) * 100) / 100);
  return String(remaining);
}

/**
 * Single reusable Payment Calculation & Editing box shared by:
 *  - Artist Registration (`QuickArtistModal`, mode="register")
 *  - Artist Profile Edit (`ArtistCompleteEditor`, mode="edit")
 *
 * Keeps Total Payment, Initial Payment, and Remaining Payment automatically
 * synchronized in real time: Remaining = max(0, Total - Initial - AdditionalRealPaid).
 */
export const ArtistPaymentFields: React.FC<ArtistPaymentFieldsProps> = ({
  mode = 'register',
  totalPayment,
  onTotalPaymentChange,
  initialPayment,
  onInitialPaymentChange,
  remainingPayment = '',
  onRemainingPaymentChange,
  additionalPaid = 0,
  paymentMethod,
  onPaymentMethodChange,
  showPaymentMethod = false,
  disabled = false,
}) => {
  const { t } = usePreferences();

  const totalNum = Number(totalPayment) || 0;
  const initNum = Number(initialPayment) || 0;
  const computedRemaining = Math.round((totalNum - initNum - Math.max(0, additionalPaid)) * 100) / 100;
  const invalidBalance = mode === 'register' && initNum > totalNum && totalNum > 0;
  const isFullyPaid =
    totalNum > 0 &&
    (mode === 'edit' ? (Number(remainingPayment) || 0) === 0 : computedRemaining <= 0);

  const handleTotalChange = (nextTotal: string) => {
    onTotalPaymentChange(nextTotal);
    if (mode === 'edit' && onRemainingPaymentChange) {
      onRemainingPaymentChange(computeSyncedRemaining(nextTotal, initialPayment, additionalPaid));
    }
  };

  const handleInitialChange = (nextInit: string) => {
    onInitialPaymentChange(nextInit);
    if (mode === 'edit' && onRemainingPaymentChange) {
      onRemainingPaymentChange(computeSyncedRemaining(totalPayment, nextInit, additionalPaid));
    }
  };

  const handleRemainingChange = (nextRem: string) => {
    // Reject negative input while allowing direct manual editing
    const parsed = Number(nextRem);
    if (nextRem !== '' && Number.isFinite(parsed) && parsed < 0) return;
    onRemainingPaymentChange?.(nextRem);
  };

  return (
    <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.04] p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor={`artist-total-payment-${mode}`}
            className="text-xs font-medium uppercase tracking-wider text-zinc-300"
          >
            {t('quick.totalPayment')} *
          </label>
          <input
            id={`artist-total-payment-${mode}`}
            data-testid={mode === 'edit' ? 'edit-total-payment' : 'register-total-payment'}
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={totalPayment}
            onChange={(e) => handleTotalChange(e.target.value)}
            placeholder="0.00"
            disabled={disabled}
            required
            className="studio-input tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`artist-initial-payment-${mode}`}
            className="text-xs font-medium uppercase tracking-wider text-zinc-300"
          >
            {t('quick.initialPayment')}
          </label>
          <input
            id={`artist-initial-payment-${mode}`}
            data-testid={mode === 'edit' ? 'edit-initial-payment' : 'register-initial-payment'}
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={initialPayment}
            onChange={(e) => handleInitialChange(e.target.value)}
            placeholder="0.00"
            disabled={disabled}
            className="studio-input tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={`artist-remaining-amount-${mode}`}
              className="text-xs font-medium uppercase tracking-wider text-zinc-300"
            >
              {t('quick.remainingAmount')}
            </label>
            {isFullyPaid && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/55 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-neon">
                <CheckCircle2 className="h-3 w-3" />
                Fully Paid
              </span>
            )}
          </div>
          {mode === 'edit' ? (
            <input
              id={`artist-remaining-amount-${mode}`}
              data-testid="edit-remaining-payment"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={remainingPayment}
              onChange={(e) => handleRemainingChange(e.target.value)}
              placeholder="0.00"
              disabled={disabled}
              className={cn(
                'studio-input tabular-nums font-semibold',
                isFullyPaid
                  ? 'border-emerald-400/60 text-emerald-neon bg-emerald-500/10'
                  : 'border-emerald-500/30 text-emerald-neon'
              )}
            />
          ) : (
            <div
              className={cn(
                'flex flex-col justify-center rounded-xl border px-4 min-h-[46px] tabular-nums',
                invalidBalance
                  ? 'border-rose-500/50 bg-rose-500/12 text-rose-200'
                  : 'border-emerald-500/30 bg-black/40 text-emerald-neon'
              )}
            >
              <span className="font-display font-bold text-base">
                {formatETB(Math.max(0, computedRemaining))}
              </span>
              <span className="text-[10px] text-zinc-400">
                {isFullyPaid ? 'Fully Paid' : t('quick.autoCalc')}
              </span>
            </div>
          )}
        </div>
      </div>

      {additionalPaid > 0 && mode === 'edit' && (
        <p className="text-[11px] text-emerald-200/80">
          Note: Remaining Payment automatically accounts for {formatETB(additionalPaid)} in additional recorded payments.
        </p>
      )}

      {showPaymentMethod && initNum > 0 && paymentMethod && onPaymentMethodChange && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs text-zinc-400 mr-1">{t('quick.paymentMethod')}:</span>
          {PAYMENT_METHODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onPaymentMethodChange(m)}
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
  );
};
