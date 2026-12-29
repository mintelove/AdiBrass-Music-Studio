import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X } from 'lucide-react';
import { usePreferences } from '../contexts/PreferencesContext';
import type { PaymentRecord } from '../types/finance';
import { formatETB } from '../utils/money';

interface ReceiptPreviewModalProps {
  payment: PaymentRecord | null;
  onClose: () => void;
}

/**
 * Topmost Document-Body Portal Modal (z-[10050]).
 * Always renders above Artist Profile popups, GlassPopup (z-[85]),
 * PaymentsPage modals (z-[9000]), ScheduleAppointmentPopup (z-[9200]),
 * Sidebar, Header, and Search Bar.
 *
 * Nested-modal safe:
 * - Captures Escape key in capture phase and stops propagation so ONLY the receipt closes.
 * - Saves and restores previous `document.body.style.overflow` so parent popups stay intact.
 * - Clicking the backdrop closes; clicking inside the receipt never closes accidentally.
 */
export const ReceiptPreviewModal: React.FC<ReceiptPreviewModalProps> = ({
  payment,
  onClose,
}) => {
  const { t, formatDate, brandStrings } = usePreferences();

  useEffect(() => {
    if (!payment) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };

    // Capture phase ensures Escape closes ONLY this topmost receipt modal, never the modal beneath it
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [payment, onClose]);

  if (!payment) return null;

  const modal = (
    <div
      data-testid="receipt-preview-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`${t('receipt.previewTitle')} ${payment.receiptNumber}`}
      onClick={onClose}
      className="fixed inset-0 z-[10050] flex items-center justify-center p-3 sm:p-5 bg-black/78 backdrop-blur-sm overflow-y-auto cursor-pointer print:bg-white print:p-0 print:static print:overflow-visible"
    >
      <div
        data-testid="receipt-preview-card"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl max-h-[92dvh] flex flex-col bg-white text-zinc-900 rounded-2xl shadow-[0_28px_80px_rgba(0,0,0,0.65)] overflow-hidden cursor-default print:shadow-none print:rounded-none print:max-w-none print:max-h-none"
      >
        {/* Non-print toolbar */}
        <div className="print:hidden flex items-center justify-between px-4 sm:px-5 py-3 bg-[#0f1320] text-white border-b border-rose-500/40 shrink-0">
          <span className="font-display text-xs sm:text-sm font-bold truncate pr-2">
            {t('receipt.previewTitle')} — {payment.receiptNumber}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="receipt-print-btn"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00FF66] px-3.5 py-2 text-xs font-extrabold text-[#04140b] hover:bg-[#33ff85] cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{t('receipt.print')}</span>
            </button>
            <button
              type="button"
              data-testid="receipt-close-btn"
              onClick={onClose}
              className="h-9 w-9 rounded-lg flex items-center justify-center bg-white/10 text-zinc-200 hover:text-white hover:bg-rose-500/30 cursor-pointer"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable A4 Receipt Body */}
        <div className="p-5 sm:p-8 space-y-5 overflow-y-auto printable-area">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-zinc-900 pb-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/adi-music-studio-logo.png"
                alt="AdiBrass Music Studio"
                className="h-12 w-auto object-contain rounded-lg bg-zinc-900 p-1.5 shrink-0 print:bg-zinc-900"
              />
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 leading-tight">
                  {brandStrings.fullName}
                </h2>
                <p className="text-xs text-zinc-600 mt-0.5">{t('receipt.subtitle')}</p>
              </div>
            </div>
            <div className="sm:text-right text-xs space-y-0.5 shrink-0">
              <div className="font-mono font-bold text-sm text-rose-700">
                {payment.receiptNumber}
              </div>
              <div className="text-zinc-600">
                {t('finance.paymentId')}: <span className="font-mono">{payment.paymentId}</span>
              </div>
              <div className="text-zinc-700 font-semibold">
                {t('finance.paymentDate')}: {formatDate(payment.paymentDate)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-zinc-50 rounded-xl p-4 border border-zinc-200">
            <div className="space-y-0.5">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                {t('common.artist')}
              </div>
              <div className="font-bold text-zinc-900">{payment.artistNameSnapshot}</div>
              <div className="text-xs font-mono text-zinc-600">{payment.artistId}</div>
              <div className="text-xs text-zinc-600">{payment.artistPhoneSnapshot}</div>
            </div>
            <div className="space-y-0.5">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                {t('common.project')}
              </div>
              <div className="font-bold text-zinc-900">{payment.projectNameSnapshot}</div>
              <div className="text-xs font-mono text-zinc-600">
                {payment.projectId} • {payment.projectType}
              </div>
              <div className="text-xs text-zinc-600">
                {t('finance.method')}: <strong>{payment.paymentMethod}</strong>
                {payment.referenceNumber && ` • Ref: ${payment.referenceNumber}`}
              </div>
            </div>
          </div>

          <table className="w-full text-sm border border-zinc-200 rounded-xl overflow-hidden">
            <tbody className="divide-y divide-zinc-200">
              <tr>
                <td className="px-4 py-2.5 text-zinc-600">{t('finance.agreedPrice')}</td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                  {formatETB(payment.agreedProjectPrice)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-zinc-600">{t('receipt.previousPaid')}</td>
                <td className="px-4 py-2.5 text-right font-medium tabular-nums">
                  {formatETB(payment.previousPaidAmount)}
                </td>
              </tr>
              <tr className="bg-emerald-50">
                <td className="px-4 py-3 font-bold text-emerald-900">{t('receipt.currentPayment')}</td>
                <td className="px-4 py-3 text-right font-extrabold text-lg text-emerald-700 tabular-nums">
                  {formatETB(payment.amount)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 text-zinc-600">{t('receipt.totalPaidAfter')}</td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                  {formatETB(payment.totalPaidAfter)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-bold text-zinc-800">{t('finance.remainingBalance')}</td>
                <td className="px-4 py-2.5 text-right font-extrabold text-zinc-900 tabular-nums">
                  {formatETB(payment.remainingBalanceAfter)}
                </td>
              </tr>
            </tbody>
          </table>

          {payment.notes && (
            <div className="text-xs text-zinc-600 border-l-2 border-rose-600 pl-3">
              <strong>{t('common.notes')}:</strong> {payment.notes}
            </div>
          )}

          <div className="pt-8 grid grid-cols-2 gap-8 text-xs text-zinc-600">
            <div>
              <div className="border-t border-zinc-400 pt-2">{t('receipt.receivedBy')}</div>
            </div>
            <div>
              <div className="border-t border-zinc-400 pt-2">{t('receipt.authorizedSignature')}</div>
            </div>
          </div>

          <p className="text-[10px] text-center text-zinc-400 pt-1">
            {t('receipt.footer')} • {formatDate(payment.paymentDate, 'ethiopian')} /{' '}
            {formatDate(payment.paymentDate, 'gregorian')}
          </p>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : null;
};
