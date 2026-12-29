import React from 'react';
import { usePreferences } from '../contexts/PreferencesContext';
import { formatETB } from '../utils/money';
import { cn } from '../utils/cn';

export type StudioPaymentMethod = 'Cash' | 'Bank Transfer' | 'Telebirr' | 'Other';

interface ArtistPaymentFieldsProps {
  /** 'register' matches original registration auto-calc display; 'edit' makes all 3 directly editable */
  mode?: 'register' | 'edit';
  totalPayment: string;
  onTotalPaymentChange: (value: string) => void;
  initialPayment: string;
  onInitialPaymentChange: (value: string) => void;
  /** Required in edit mode so Remaining Payment stays directly editable and persisted independently */
  remainingPayment?: string;
  onRemainingPaymentChange?: (value: string) => void;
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

/**
 * Single reusable Payment Calculation & Editing box shared by:
 *  - Artist Registration (`QuickArtistModal`, mode="register")
 *  - Artist Profile Edit (`ArtistCompleteEditor`, mode="edit")
 *
 * Zero duplicate fields: preserves the exact original labels, localization keys
 * (`quick.totalPayment`, `quick.initialPayment`, `quick.remainingAmount`),
 * layout, validation rules, and styling across the entire app.
 */
export const ArtistPaymentFields: React.FC<ArtistPaymentFieldsProps> = ({
  mode = 'register',
  totalPayment,
  onTotalPaymentChange,
  initialPayment,
  onInitialPaymentChange,
  remainingPayment = '',
  onRemainingPaymentChange,
  paymentMethod,
  onPaymentMethodChange,
  showPaymentMethod = false,
  disabled = false,
}) => {
  const { t } = usePreferences();

  const totalNum = Number(totalPayment) || 0;
  const initNum = Number(initialPayment) || 0;
  const computedRemaining = Math.round((totalNum - initNum) * 100) / 100;
  const invalidBalance = mode === 'register' && initNum > totalNum && totalNum > 0;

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
            onChange={(e) => onTotalPaymentChange(e.target.value)}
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
            onChange={(e) => onInitialPaymentChange(e.target.value)}
            placeholder="0.00"
            disabled={disabled}
            className="studio-input tabular-nums"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`artist-remaining-amount-${mode}`}
            className="text-xs font-medium uppercase tracking-wider text-zinc-300"
          >
            {t('quick.remainingAmount')}
          </label>
          {mode === 'edit' ? (
            <input
              id={`artist-remaining-amount-${mode}`}
              data-testid="edit-remaining-payment"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={remainingPayment}
              onChange={(e) => onRemainingPaymentChange?.(e.target.value)}
              placeholder="0.00"
              disabled={disabled}
              className="studio-input tabular-nums border-emerald-500/30 text-emerald-neon font-semibold"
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
              <span className="text-[10px] text-zinc-400">{t('quick.autoCalc')}</span>
            </div>
          )}
        </div>
      </div>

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
