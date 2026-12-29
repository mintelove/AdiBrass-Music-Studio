import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Edit3,
  Eye,
  FileDown,
  History,
  Loader2,
  Music2,
  Plus,
  Printer,
  Search,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { DualDatePicker } from '../components/DualDatePicker';
import {
  AdvancedDualDateFilter,
  type DateSelectionMode,
  type PaymentDatePreset,
} from '../components/AdvancedDualDateFilter';
import { ReceiptPreviewModal } from '../components/ReceiptPreviewModal';
import { financeService } from '../services/financeService';
import { usePreferences } from '../contexts/PreferencesContext';
import { useFeedback } from '../contexts/FeedbackContext';
import { ApiError } from '../services/api';
import {
  addDaysToDateStr,
  ethiopianToGregorian,
  getAddisAbabaTodayStr,
  getEthiopianDaysInMonth,
  getGregorianDaysInMonth,
  gregorianToEthiopian,
  isEthiopianLeapYear,
  parseDateStr,
  toDateStr,
  type CalendarMode,
} from '../utils/ethiopianCalendar';
import { formatETB } from '../utils/money';
import { exportPaymentsLedgerPdf } from '../utils/exportPaymentsPdf';
import {
  PAYMENT_METHODS,
  type ArtistLedgerPayment,
  type ArtistLedgerProject,
  type ArtistLedgerRow,
  type ArtistsLedgerData,
  type PaymentMethod,
  type PaymentRecord,
} from '../types/finance';
import { cn } from '../utils/cn';

type DatePreset = PaymentDatePreset;
type SortField = 'name' | 'remaining' | 'schedule';

const FILTER_STORAGE_KEY = 'adi_payments_filter_v2';

interface SavedFilterState {
  preset: DatePreset;
  selectionMode: DateSelectionMode;
  dateFrom: string;
  dateTo: string;
  dateFilterType: 'payment' | 'schedule';
}

function loadSavedFilter(): SavedFilterState | null {
  try {
    const raw = window.sessionStorage.getItem(FILTER_STORAGE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return {
      preset: ['all', 'today', 'week', 'month', 'year', 'custom'].includes(p.preset) ? p.preset : 'today',
      selectionMode: p.selectionMode === 'range' ? 'range' : 'single',
      dateFrom: typeof p.dateFrom === 'string' ? p.dateFrom : '',
      dateTo: typeof p.dateTo === 'string' ? p.dateTo : '',
      dateFilterType: p.dateFilterType === 'schedule' ? 'schedule' : 'payment',
    };
  } catch {
    return null;
  }
}

function computePresetBounds(preset: DatePreset, mode: CalendarMode, todayStr: string): { dateFrom: string; dateTo: string } {
  if (preset === 'all') return { dateFrom: '', dateTo: '' };
  if (preset === 'today') return { dateFrom: todayStr, dateTo: todayStr };
  if (preset === 'week') return { dateFrom: addDaysToDateStr(todayStr, -6), dateTo: todayStr };

  const g = parseDateStr(todayStr);
  if (mode === 'ethiopian') {
    const e = gregorianToEthiopian(g.year, g.month, g.day);
    if (preset === 'month') {
      const start = toDateStr(ethiopianToGregorian(e.year, e.month, 1));
      const lastDay = getEthiopianDaysInMonth(e.year, e.month);
      const end = toDateStr(ethiopianToGregorian(e.year, e.month, lastDay));
      return { dateFrom: start, dateTo: end };
    }
    if (preset === 'year') {
      const start = toDateStr(ethiopianToGregorian(e.year, 1, 1));
      const pagumeDays = isEthiopianLeapYear(e.year) ? 6 : 5;
      const end = toDateStr(ethiopianToGregorian(e.year, 13, pagumeDays));
      return { dateFrom: start, dateTo: end };
    }
  } else {
    if (preset === 'month') {
      const lastDay = getGregorianDaysInMonth(g.year, g.month);
      return {
        dateFrom: toDateStr({ year: g.year, month: g.month, day: 1 }),
        dateTo: toDateStr({ year: g.year, month: g.month, day: lastDay }),
      };
    }
    if (preset === 'year') {
      return {
        dateFrom: `${g.year}-01-01`,
        dateTo: `${g.year}-12-31`,
      };
    }
  }
  return { dateFrom: '', dateTo: '' };
}

function genKey() {
  return `pay-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export const PaymentsPage: React.FC = () => {
  const { t, formatDate, formatTime, calendarMode } = usePreferences();
  const { showSuccess } = useFeedback();
  const todayStr = getAddisAbabaTodayStr();

  // Default filter calendar strictly follows Admin's saved Settings preference
  const [filterCalendar, setFilterCalendar] = useState<CalendarMode>(calendarMode);
  useEffect(() => {
    setFilterCalendar(calendarMode);
  }, [calendarMode]);

  const savedInitial = useMemo(() => loadSavedFilter(), []);

  const [ledger, setLedger] = useState<ArtistsLedgerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Applied filter state — ALWAYS defaults to Today on first open (never All Time!)
  const [selectionMode, setSelectionMode] = useState<DateSelectionMode>(
    savedInitial?.selectionMode || 'single'
  );
  const [appliedPreset, setAppliedPreset] = useState<DatePreset>(savedInitial?.preset || 'today');
  const [appliedFrom, setAppliedFrom] = useState(savedInitial?.dateFrom ?? todayStr);
  const [appliedTo, setAppliedTo] = useState(savedInitial?.dateTo ?? todayStr);
  const [appliedType, setAppliedType] = useState<'payment' | 'schedule'>(savedInitial?.dateFilterType || 'payment');

  // Draft filter inputs (clearly distinguished until Admin clicks Apply Filter!)
  const [draftFrom, setDraftFrom] = useState(savedInitial?.dateFrom || todayStr);
  const [draftTo, setDraftTo] = useState(savedInitial?.dateTo || todayStr);
  const [draftType, setDraftType] = useState<'payment' | 'schedule'>(savedInitial?.dateFilterType || 'payment');

  // Search & Status filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortField, setSortField] = useState<SortField>('remaining');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const persistApplied = (
    preset: DatePreset,
    mode: DateSelectionMode,
    dateFrom: string,
    dateTo: string,
    dateFilterType: 'payment' | 'schedule'
  ) => {
    try {
      window.sessionStorage.setItem(
        FILTER_STORAGE_KEY,
        JSON.stringify({ preset, selectionMode: mode, dateFrom, dateTo, dateFilterType })
      );
    } catch {
      // Ignore storage errors
    }
  };

  const applyQuickPreset = (preset: DatePreset) => {
    const bounds = computePresetBounds(preset, filterCalendar, todayStr);
    const nextMode: DateSelectionMode =
      preset === 'today' ? 'single' : preset === 'all' ? selectionMode : 'range';
    setSelectionMode(nextMode);
    setAppliedPreset(preset);
    setAppliedFrom(bounds.dateFrom);
    setAppliedTo(bounds.dateTo);
    setAppliedType(draftType);
    setDraftFrom(bounds.dateFrom || todayStr);
    setDraftTo(bounds.dateTo || todayStr);
    persistApplied(preset, nextMode, bounds.dateFrom, bounds.dateTo, draftType);
  };

  const applyCustomFilter = () => {
    const start = selectionMode === 'single' ? draftFrom : draftFrom <= draftTo ? draftFrom : draftTo;
    const end = selectionMode === 'single' ? draftFrom : draftFrom <= draftTo ? draftTo : draftFrom;
    setError(null);
    setAppliedPreset(start === todayStr && end === todayStr ? 'today' : 'custom');
    setAppliedFrom(start);
    setAppliedTo(end);
    setAppliedType(draftType);
    setDraftFrom(start);
    setDraftTo(end);
    persistApplied(
      start === todayStr && end === todayStr ? 'today' : 'custom',
      selectionMode,
      start,
      end,
      draftType
    );
  };

  const resetAllFilters = () => {
    setSearch('');
    setStatusFilter('');
    setSelectionMode('single');
    setAppliedPreset('today');
    setAppliedFrom(todayStr);
    setAppliedTo(todayStr);
    setAppliedType('payment');
    setDraftFrom(todayStr);
    setDraftTo(todayStr);
    setDraftType('payment');
    setError(null);
    persistApplied('today', 'single', todayStr, todayStr, 'payment');
  };

  // Popups
  const [viewArtist, setViewArtist] = useState<ArtistLedgerRow | null>(null);
  const [editArtist, setEditArtist] = useState<ArtistLedgerRow | null>(null);
  const [recordArtist, setRecordArtist] = useState<ArtistLedgerRow | null>(null);
  const [receiptTarget, setReceiptTarget] = useState<PaymentRecord | null>(null);

  // Edit Project Pricing state
  const [pricingProjectId, setPricingProjectId] = useState('');
  const [pricingAmount, setPricingAmount] = useState('');
  const [pricingReason, setPricingReason] = useState('');

  // Edit Individual Payment state
  const [editingPayment, setEditingPayment] = useState<ArtistLedgerPayment | null>(null);
  const [editPayAmount, setEditPayAmount] = useState('');
  const [editPayDate, setEditPayDate] = useState('');
  const [editPayMethod, setEditPayMethod] = useState<PaymentMethod>('Cash');
  const [editPayRef, setEditPayRef] = useState('');
  const [editPayReason, setEditPayReason] = useState('');

  // Record Payment state
  const [recProjectId, setRecProjectId] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recDate, setRecDate] = useState(todayStr);
  const [recMethod, setRecMethod] = useState<PaymentMethod>('Cash');
  const [recRef, setRecRef] = useState('');
  const [recNotes, setRecNotes] = useState('');
  const [recKey, setRecKey] = useState(genKey);

  const [saving, setSaving] = useState(false);

  const activeRange = useMemo(
    () => ({ dateFrom: appliedFrom, dateTo: appliedTo }),
    [appliedFrom, appliedTo]
  );

  const loadLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await financeService.getArtistsLedger({
        search: search.trim() || undefined,
        dateFrom: activeRange.dateFrom || undefined,
        dateTo: activeRange.dateTo || undefined,
        dateFilterType: appliedType,
        status: statusFilter || undefined,
      });
      setLedger(data);

      // Keep open popups synced with freshly persisted DB values
      setViewArtist((prev) =>
        prev ? data.artists.find((a) => a.artistId === prev.artistId) || null : null
      );
      setEditArtist((prev) =>
        prev ? data.artists.find((a) => a.artistId === prev.artistId) || null : null
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load financial ledger.');
    } finally {
      setLoading(false);
    }
  }, [search, activeRange.dateFrom, activeRange.dateTo, appliedType, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLedger();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadLedger]);

  // Escape key closes open popup cleanly (defers to topmost ReceiptPreviewModal when open!)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (receiptTarget) return;
        setViewArtist(null);
        setEditArtist(null);
        setRecordArtist(null);
        setEditingPayment(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [receiptTarget]);

  const sortedArtists = useMemo(() => {
    const list = [...(ledger?.artists || [])];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') cmp = a.fullName.localeCompare(b.fullName);
      else if (sortField === 'remaining') cmp = a.remainingBalance - b.remainingBalance;
      else cmp = (a.scheduledRecordingDate || '9999-99-99').localeCompare(b.scheduledRecordingDate || '9999-99-99');
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [ledger?.artists, sortField, sortDir]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(field);
      setSortDir(field === 'name' ? 'asc' : 'desc');
    }
  };

  const clearFilters = resetAllFilters;

  const openEditModal = (artist: ArtistLedgerRow) => {
    setEditArtist(artist);
    const firstProj = artist.projects[0];
    setPricingProjectId(firstProj?.projectId || '');
    setPricingAmount(firstProj ? String(firstProj.totalProjectPrice) : '');
    setPricingReason('');
    setEditingPayment(null);
    setError(null);
    setFeedback(null);
  };

  const openRecordModal = (artist: ArtistLedgerRow) => {
    setRecordArtist(artist);
    const unpaidProj = artist.projects.find((p) => p.remainingBalance > 0) || artist.projects[0];
    setRecProjectId(unpaidProj?.projectId || '');
    setRecAmount(unpaidProj && unpaidProj.remainingBalance > 0 ? String(unpaidProj.remainingBalance) : '');
    setRecDate(todayStr);
    setRecMethod('Cash');
    setRecRef('');
    setRecNotes('');
    setRecKey(genKey());
    setError(null);
  };

  const startEditPayment = (pay: ArtistLedgerPayment) => {
    setEditingPayment(pay);
    setEditPayAmount(String(pay.amount));
    setEditPayDate(pay.paymentDate);
    setEditPayMethod(pay.paymentMethod);
    setEditPayRef(pay.referenceNumber || '');
    setEditPayReason('');
  };

  const handleSaveProjectPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pricingProjectId) return;
    const val = Number(pricingAmount);
    if (!Number.isFinite(val) || val <= 0) {
      setError('Total agreed payment must be greater than zero.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await financeService.updateProjectPricing(pricingProjectId, {
        totalProjectPrice: val,
        reason: pricingReason.trim() || 'Agreed total payment updated by admin',
      });
      setFeedback(res.message);
      setPricingReason('');
      await loadLedger();
      window.dispatchEvent(new Event('adibrass:appointments-updated'));
      window.dispatchEvent(new Event('adibrass:payments-updated'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update agreed payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEditedPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPayment) return;
    const val = Number(editPayAmount);
    if (!Number.isFinite(val) || val <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await financeService.updatePayment(editingPayment.paymentId, {
        amount: val,
        paymentDate: editPayDate,
        paymentMethod: editPayMethod,
        referenceNumber: editPayRef.trim(),
        notes: editingPayment.notes || '',
        reason: editPayReason.trim() || 'Admin payment adjustment',
      });
      setFeedback(res.message);
      setEditingPayment(null);
      await loadLedger();
      window.dispatchEvent(new Event('adibrass:appointments-updated'));
      window.dispatchEvent(new Event('adibrass:payments-updated'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitNewPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordArtist || !recProjectId) return;
    const val = Number(recAmount);
    if (!Number.isFinite(val) || val <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await financeService.createPayment({
        artistId: recordArtist.artistId,
        projectId: recProjectId,
        amount: val,
        paymentDate: recDate,
        paymentMethod: recMethod,
        referenceNumber: recRef.trim(),
        notes: recNotes.trim(),
        idempotencyKey: recKey,
      });
      setFeedback(res.message);
      showSuccess('success.paymentRecorded', res.payment.receiptNumber);
      setReceiptTarget(res.payment);
      setRecordArtist(null);
      setRecKey(genKey());
      await loadLedger();
      window.dispatchEvent(new Event('adibrass:appointments-updated'));
      window.dispatchEvent(new Event('adibrass:payments-updated'));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to record payment.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = () => {
    if (!ledger) return;
    const calLabel =
      filterCalendar === 'ethiopian' ? t('fin.ethiopianCal') : t('fin.gregorianCal');
    const filterParts: string[] = [calLabel];
    if (search.trim()) filterParts.push(`Search: "${search.trim()}"`);
    if (activeRange.dateFrom || activeRange.dateTo) {
      filterParts.push(
        `${appliedType === 'schedule' ? t('fin.filterByScheduleDate') : t('fin.filterByPaymentDate')}: ${
          activeRange.dateFrom ? formatDate(activeRange.dateFrom, filterCalendar) : '…'
        } – ${activeRange.dateTo ? formatDate(activeRange.dateTo, filterCalendar) : '…'}`
      );
    } else {
      filterParts.push(t('fin.allTime'));
    }
    if (statusFilter) filterParts.push(`Status: ${statusFilter}`);

    const dualLabel =
      activeRange.dateFrom && activeRange.dateTo
        ? `${t('calendar.ethiopian')}: ${formatDate(activeRange.dateFrom, 'ethiopian')} – ${formatDate(activeRange.dateTo, 'ethiopian')}  |  ${t('calendar.gregorian')}: ${formatDate(activeRange.dateFrom, 'gregorian')} – ${formatDate(activeRange.dateTo, 'gregorian')}`
        : `${t('calendar.ethiopian')}: ${formatDate(todayStr, 'ethiopian')}  |  ${t('calendar.gregorian')}: ${formatDate(todayStr, 'gregorian')}`;

    const ok = exportPaymentsLedgerPdf({
      data: { ...ledger, artists: sortedArtists },
      title: t('fin.reportTitle'),
      subtitle: t('fin.reportSubtitle'),
      filterSummary: filterParts.join(' • '),
      dualDateLabel: dualLabel,
      formatDate: (d) => formatDate(d, filterCalendar),
      formatTime,
      labels: {
        totalIncome: t('fin.totalIncome'),
        totalRemaining: t('fin.totalRemaining'),
        totalAgreed: t('fin.totalAgreed'),
        fullyPaid: t('fin.fullyPaidArtists'),
        partiallyPaid: t('fin.partiallyPaidArtists'),
        unpaid: t('fin.unpaidArtists'),
        artistName: t('common.artist'),
        phone: t('common.phone'),
        genre: t('dash.genre'),
        scheduleDate: t('fin.scheduledDate'),
        agreed: t('fin.agreedPayment'),
        received: t('fin.totalReceived'),
        remaining: t('fin.remainingBalance'),
        status: t('common.status'),
        generatedAt: t('fin.generatedAt'),
        transactionsTitle: t('fin.transactionsTitle'),
        txDate: t('fin.filterByPaymentDate'),
        txAmount: t('fin.totalReceived'),
        txMethod: t('fin.txMethod'),
        txRef: t('fin.txRef'),
        txUpdatedBalance: t('fin.txUpdatedBalance'),
      },
    });
    if (!ok) {
      setError('Popup blocked. Please allow popups to export the A4 PDF report.');
    }
  };

  const summary = ledger?.summary;
  const activeFilterBadge =
    activeRange.dateFrom || activeRange.dateTo || search.trim() || statusFilter;

  const renderStatusBadge = (status: string) => {
    if (status === 'Paid') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold dash-badge-green">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          <span>{t('status.Paid')}</span>
        </span>
      );
    }
    if (status === 'Partially Paid') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border border-orange-400/60 bg-orange-500/20 text-orange-300">
          <CreditCard className="h-3 w-3 shrink-0" />
          <span>{t('status.Partially Paid')}</span>
        </span>
      );
    }
    if (status === 'Overpaid') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border border-purple-400/60 bg-purple-500/20 text-purple-200">
          <span>{t('fin.status.Overpaid')}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold dash-badge-red">
        <AlertTriangle className="h-3 w-3 shrink-0" />
        <span>{t('status.Unpaid')}</span>
      </span>
    );
  };

  const selectedRecordProject: ArtistLedgerProject | undefined = recordArtist?.projects.find(
    (p) => p.projectId === recProjectId
  );

  return (
    <div className="space-y-5">
      {/* Header + Export PDF */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Wallet className="h-6 w-6 cal-text-green" />
            <span>{t('nav.payments')}</span>
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-zinc-400">
            {t('fin.artistLedger')} • ETB
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/expenses" className="studio-btn-ghost text-xs min-h-[40px]">
            {t('payments.expensesNav')}
          </Link>
          <Link to="/financial-reports" className="studio-btn-ghost text-xs min-h-[40px]">
            {t('payments.reportsNav')}
          </Link>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={!ledger}
            data-testid="export-pdf-btn"
            className="studio-btn-primary text-xs min-h-[40px]"
          >
            <FileDown className="h-4 w-4" />
            <span>{t('fin.exportPdf')}</span>
          </button>
        </div>
      </div>

      {/* TOPMOST: Advanced Dual Date Filter (Collapsed by default on Mobile ONLY, Always Expanded on Desktop!) */}
      <AdvancedDualDateFilter
        calendarMode={filterCalendar}
        onCalendarModeChange={setFilterCalendar}
        selectionMode={selectionMode}
        onSelectionModeChange={setSelectionMode}
        appliedPreset={appliedPreset}
        appliedFrom={appliedFrom}
        appliedTo={appliedTo}
        appliedType={appliedType}
        draftFrom={draftFrom}
        draftTo={draftTo}
        draftType={draftType}
        onDraftChange={({ from, to }) => {
          setDraftFrom(from);
          setDraftTo(to);
        }}
        onDraftTypeChange={setDraftType}
        onApplyPreset={applyQuickPreset}
        onApplyCustom={applyCustomFilter}
        onResetToToday={resetAllFilters}
        loading={loading}
      />

      {feedback && (
        <div className="rounded-xl border border-[#00FF66]/45 bg-[#003B20]/65 px-4 py-2.5 text-xs sm:text-sm text-[#b7ffcf] flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline">
            {t('common.clear')}
          </button>
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#FF1744]/55 bg-[#3B000B]/65 px-4 py-2.5 text-xs sm:text-sm text-rose-200 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError(null)} className="text-xs underline">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 9 Premium Musical Glass Financial Cards (Matching Main Dashboard Style!) */}
      {(() => {
        const dailyS = ledger?.series?.dailySeries || [];
        const trendS = ledger?.series?.trend7Days || [];
        const maxDaily = Math.max(1, ...dailyS.map((d) => d.income));
        const maxTrend = Math.max(1, ...trendS.map((d) => d.income));

        const renderEq = (barCls: string, heights = [8, 15, 11, 16]) => (
          <div className="relative z-10 flex items-end gap-[2.5px] h-4 shrink-0" aria-hidden="true">
            {heights.map((h, idx) => (
              <span
                key={idx}
                style={{ height: `${h}px`, animationDelay: `${idx * 0.11}s` }}
                className={cn('eq-bar w-[3px] rounded-full', barCls)}
              />
            ))}
          </div>
        );

        const renderWave = (fill: string, stroke: string) => (
          <svg
            aria-hidden="true"
            viewBox="0 0 400 72"
            preserveAspectRatio="none"
            className="pointer-events-none absolute bottom-0 left-0 h-14 w-[200%] opacity-85 music-wave-track"
          >
            <path d="M0 46 Q 25 18, 50 46 T 100 46 T 150 46 T 200 46 T 250 46 T 300 46 T 350 46 T 400 46 V72 H0 Z" fill={fill} />
            <path d="M0 46 Q 25 18, 50 46 T 100 46 T 150 46 T 200 46 T 250 46 T 300 46 T 350 46 T 400 46" fill="none" stroke={stroke} strokeWidth="2" />
          </svg>
        );

        return (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div
                data-testid="payments-total-income"
                className="relative overflow-hidden rounded-2xl border p-5 dash-signal-normal flex items-center justify-between gap-3 transition-transform duration-300 hover:-translate-y-0.5"
              >
                <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#00FF66]/20 blur-2xl music-beat-halo" />
                {renderWave('rgba(0,255,102,0.2)', 'rgba(0,255,102,0.75)')}
                <span aria-hidden="true" className="pointer-events-none absolute right-14 top-4 h-1.5 w-1.5 rounded-full dash-eq-green music-particle" />
                <div className="relative z-10 min-w-0">
                  <span className="text-[11px] uppercase tracking-wider text-zinc-200/90 block">{t('fin.totalIncome')}</span>
                  <div className="mt-1 font-display text-2xl sm:text-3xl font-bold cal-text-green tabular-nums">
                    {formatETB(summary?.totalIncomeReceived ?? 0)}
                  </div>
                </div>
                <div className="relative z-10 flex flex-col items-end gap-2 shrink-0">
                  <div className="h-10 w-10 rounded-xl dash-icon-green border flex items-center justify-center"><Wallet className="h-5 w-5" /></div>
                  {renderEq('dash-eq-green', [9, 15, 11, 16])}
                </div>
              </div>

              <div
                data-testid="payments-total-remaining"
                className="relative overflow-hidden rounded-2xl border p-5 dash-signal-urgent flex items-center justify-between gap-3 transition-transform duration-300 hover:-translate-y-0.5"
              >
                <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#FF1744]/24 blur-2xl music-beat-halo" />
                {renderWave('rgba(255,23,68,0.22)', 'rgba(255,23,68,0.8)')}
                <span aria-hidden="true" className="pointer-events-none absolute right-14 top-4 h-1.5 w-1.5 rounded-full dash-eq-red music-particle" />
                <div className="relative z-10 min-w-0">
                  <span className="text-[11px] uppercase tracking-wider text-zinc-200/90 block">{t('fin.totalRemaining')}</span>
                  <div className="mt-1 font-display text-2xl sm:text-3xl font-bold cal-text-red tabular-nums">
                    {formatETB(summary?.totalRemainingBalance ?? 0)}
                  </div>
                  <span className="text-[11px] text-rose-200">
                    {t('fin.outstandingArtists')}: <strong>{summary?.outstandingArtists ?? 0}</strong>
                  </span>
                </div>
                <div className="relative z-10 flex flex-col items-end gap-2 shrink-0">
                  <div className="h-10 w-10 rounded-xl dash-icon-red border flex items-center justify-center"><AlertTriangle className="h-5 w-5" /></div>
                  {renderEq('dash-eq-red', [12, 16, 9, 15])}
                </div>
              </div>

              <div
                data-testid="payments-total-agreed"
                className="relative overflow-hidden rounded-2xl border p-5 studio-card-orange flex items-center justify-between gap-3 transition-transform duration-300 hover:-translate-y-0.5"
              >
                <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-orange-400/22 blur-2xl music-beat-halo" />
                {renderWave('rgba(249,115,22,0.22)', 'rgba(251,146,60,0.78)')}
                <span aria-hidden="true" className="pointer-events-none absolute right-14 top-4 h-1.5 w-1.5 rounded-full bg-orange-400 music-particle" />
                <div className="relative z-10 min-w-0">
                  <span className="text-[11px] uppercase tracking-wider text-zinc-200/90 block">{t('fin.totalAgreed')}</span>
                  <div className="mt-1 font-display text-2xl sm:text-3xl font-bold text-orange-300 tabular-nums">
                    {formatETB(summary?.totalAgreedPayments ?? 0)}
                  </div>
                </div>
                <div className="relative z-10 flex flex-col items-end gap-2 shrink-0">
                  <div className="h-10 w-10 rounded-xl bg-orange-500/20 border border-orange-400/45 text-orange-300 flex items-center justify-center"><CreditCard className="h-5 w-5" /></div>
                  {renderEq('bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.85)]', [7, 14, 10, 15])}
                </div>
              </div>
            </div>

            {/* Row 2: Today / Week / Month with Real Data-Driven Waveform Graphs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {[
                {
                  label: t('dash.incomeToday'),
                  val: summary?.todayIncome ?? 0,
                  cls: 'studio-card-emerald',
                  text: 'cal-text-green',
                  fill: 'rgba(0,255,102,0.2)',
                  stroke: 'rgba(0,255,102,0.72)',
                  bar: 'bg-gradient-to-t from-[#003B20] to-[#00FF66]',
                  eq: 'dash-eq-green',
                  Icon: Music2,
                  pts: dailyS.map((d) => d.income),
                  max: maxDaily,
                },
                {
                  label: t('dash.incomeWeek'),
                  val: summary?.weekIncome ?? 0,
                  cls: 'studio-card-orange',
                  text: 'text-orange-300',
                  fill: 'rgba(249,115,22,0.2)',
                  stroke: 'rgba(251,146,60,0.72)',
                  bar: 'bg-gradient-to-t from-orange-600/85 to-amber-400',
                  eq: 'bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.85)]',
                  Icon: CreditCard,
                  pts: trendS.map((d) => d.income),
                  max: maxTrend,
                },
                {
                  label: t('dash.incomeMonth'),
                  val: summary?.monthIncome ?? 0,
                  cls: 'studio-card-rose',
                  text: 'cal-text-red',
                  fill: 'rgba(255,23,68,0.22)',
                  stroke: 'rgba(255,23,68,0.76)',
                  bar: 'bg-gradient-to-t from-[#3B000B] to-[#FF1744]',
                  eq: 'dash-eq-red',
                  Icon: Zap,
                  pts: trendS.map((d) => d.income),
                  max: maxTrend,
                },
              ].map((c) => {
                const Icon = c.Icon;
                const bars = c.pts.length ? c.pts : [0, 0, 0, 0, 0, 0, 0];
                return (
                  <div key={c.label} className={cn('relative overflow-hidden rounded-2xl border p-4 flex flex-col gap-2.5 transition-transform duration-300 hover:-translate-y-0.5', c.cls)}>
                    {renderWave(c.fill, c.stroke)}
                    <div className="relative z-10 flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-zinc-200/85">{c.label}</span>
                        <div className={cn('font-display text-2xl font-bold tabular-nums', c.text)}>{formatETB(c.val)}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {renderEq(c.eq, [7, 13, 9])}
                        <Icon className={cn('h-4 w-4', c.text)} />
                      </div>
                    </div>
                    <div className="relative z-10 flex items-end gap-1 h-8">
                      {bars.map((v, i) => (
                        <span
                          key={i}
                          style={{ height: `${v > 0 ? Math.max(24, Math.round((v / c.max) * 100)) : 14}%`, animationDelay: `${i * 0.1}s` }}
                          className={cn('flex-1 rounded-t-sm', v > 0 ? cn(c.bar, 'eq-bar') : 'bg-white/[0.1]')}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Row 3: Fully Paid / Partially Paid / Unpaid Click-to-Filter Musical Cards */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { key: 'Paid', label: t('fin.fullyPaidArtists'), val: summary?.fullyPaidArtists ?? 0, cls: 'studio-card-emerald', text: 'cal-text-green', eq: 'dash-eq-green', ring: 'ring-[#00FF66]', fill: 'rgba(0,255,102,0.18)', stroke: 'rgba(0,255,102,0.65)' },
                { key: 'Partially Paid', label: t('fin.partiallyPaidArtists'), val: summary?.partiallyPaidArtists ?? 0, cls: 'studio-card-orange', text: 'text-orange-300', eq: 'bg-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.8)]', ring: 'ring-orange-400', fill: 'rgba(249,115,22,0.18)', stroke: 'rgba(251,146,60,0.65)' },
                { key: 'Unpaid', label: t('fin.unpaidArtists'), val: summary?.unpaidArtists ?? 0, cls: 'studio-card-rose', text: 'cal-text-red', eq: 'dash-eq-red', ring: 'ring-[#FF1744]', fill: 'rgba(255,23,68,0.2)', stroke: 'rgba(255,23,68,0.7)' },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setStatusFilter((s) => (s === st.key ? '' : st.key))}
                  className={cn(
                    'relative overflow-hidden rounded-2xl border p-3.5 text-left flex items-center justify-between gap-2 transition-all duration-300 hover:-translate-y-0.5',
                    st.cls,
                    statusFilter === st.key && cn('ring-2', st.ring)
                  )}
                >
                  {renderWave(st.fill, st.stroke)}
                  <div className="relative z-10 min-w-0">
                    <span className="text-[10px] uppercase tracking-wider text-zinc-200/85 block truncate">{st.label}</span>
                    <div className={cn('mt-0.5 font-display text-2xl sm:text-3xl font-bold tabular-nums', st.text)}>{st.val}</div>
                  </div>
                  {renderEq(st.eq, [6, 13, 9])}
                </button>
              ))}
            </div>
          </>
        );
      })()}

      {/* Search Bar Matching Top Global Search Design (Glowing Red/Magenta Line!) */}
      <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
        <div className="global-search-shell flex-1 min-w-0 flex items-center gap-2 px-3.5 h-[44px]">
          <Search className="pointer-events-none h-4 w-4 text-rose-400 shrink-0" />
          <input
            type="text"
            value={search}
            data-testid="payments-search-input"
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('fin.searchArtistPlaceholder')}
            aria-label={t('search.artistLabel')}
            className="w-full bg-transparent text-sm text-white placeholder:text-zinc-400 outline-none border-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label={t('search.clearSearch')}
              title={t('search.clearSearch')}
              className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="global-search-line" aria-hidden="true" />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Payment status filter"
          className="studio-input text-xs min-h-[44px] w-auto"
        >
          <option value="">{t('common.all', 'All')}</option>
          <option value="Unpaid">{t('status.Unpaid')}</option>
          <option value="Partially Paid">{t('status.Partially Paid')}</option>
          <option value="Paid">{t('status.Paid')}</option>
          <option value="Overpaid">{t('fin.status.Overpaid')}</option>
        </select>

        {activeFilterBadge && (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 min-h-[44px]"
          >
            <X className="h-3.5 w-3.5" />
            <span>{t('filter.resetToday')}</span>
          </button>
        )}
      </div>

      {/* Artist Payment Status Table (Desktop Table + Mobile Cards) */}
      <GlassCard className="overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 cal-text-green" />
            <h3 className="font-display text-sm sm:text-base font-bold text-white">
              {t('fin.artistLedger')} ({sortedArtists.length})
            </h3>
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin cal-text-green" />}
          </div>
          <div className="flex items-center gap-1.5 text-[11px]">
            <button type="button" onClick={() => toggleSort('name')} className="studio-btn-ghost px-2 py-1 min-h-[30px] text-[11px]">
              <ArrowUpDown className="h-3 w-3" />
              <span>{t('common.artist')}</span>
            </button>
            <button type="button" onClick={() => toggleSort('remaining')} className="studio-btn-ghost px-2 py-1 min-h-[30px] text-[11px]">
              <ArrowUpDown className="h-3 w-3" />
              <span>{t('fin.remainingBalance')}</span>
            </button>
            <button type="button" onClick={() => toggleSort('schedule')} className="studio-btn-ghost px-2 py-1 min-h-[30px] text-[11px]">
              <ArrowUpDown className="h-3 w-3" />
              <span>{t('fin.scheduledDate')}</span>
            </button>
          </div>
        </div>

        {sortedArtists.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-400">
            {loading ? t('common.loading') : t('fin.noFinancialRecords')}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 studio-surface-subtle text-[10px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="py-2.5 px-3">{t('common.artist')}</th>
                    <th className="py-2.5 px-2.5">{t('common.phone')}</th>
                    <th className="py-2.5 px-2.5">{t('dash.genre')}</th>
                    <th className="py-2.5 px-2.5">{t('dash.recordingType')}</th>
                    <th className="py-2.5 px-2.5">{t('fin.firstSampleDate')}</th>
                    <th className="py-2.5 px-2.5">{t('fin.scheduledDate')}</th>
                    <th className="py-2.5 px-2.5 text-right">{t('fin.agreedPayment')}</th>
                    <th className="py-2.5 px-2.5 text-right">{t('fin.totalReceived')}</th>
                    <th className="py-2.5 px-2.5 text-right">{t('fin.remainingBalance')}</th>
                    <th className="py-2.5 px-2.5">{t('common.status')}</th>
                    <th className="py-2.5 px-2.5">{t('fin.lastPaymentDate')}</th>
                    <th className="py-2.5 px-3 text-right">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {sortedArtists.map((a) => (
                    <tr key={a.artistId} className="hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => setViewArtist(a)}
                          className="text-left font-bold text-white hover:underline block"
                        >
                          {a.fullName}
                        </button>
                        <span className="text-[10px] font-mono text-zinc-400">{a.artistId}</span>
                      </td>
                      <td className="py-3 px-2.5 font-mono text-zinc-300 whitespace-nowrap">{a.phoneNumber}</td>
                      <td className="py-3 px-2.5 text-zinc-300">{a.preferredGenre || '—'}</td>
                      <td className="py-3 px-2.5 text-zinc-300">{a.recordingType}</td>
                      <td className="py-3 px-2.5 text-zinc-300 whitespace-nowrap">
                        {a.firstSampleDate ? formatDate(a.firstSampleDate) : '—'}
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap">
                        {a.scheduledRecordingDate ? (
                          <div className="space-y-0.5">
                            <div className="font-semibold text-white flex items-center gap-1">
                              <CalendarDays className="h-3 w-3 cal-text-green shrink-0" />
                              {formatDate(a.scheduledRecordingDate)}
                            </div>
                            <div className="text-[10px] flex items-center gap-1.5 text-zinc-400">
                              <span className="font-mono">{a.scheduledStartTime ? formatTime(a.scheduledStartTime) : ''}</span>
                              {a.appointmentUrgency === 'Urgent' && (
                                <span className="font-bold cal-text-red">• {t('status.Urgent')}</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <span className="text-zinc-500">—</span>
                        )}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono font-semibold text-white whitespace-nowrap tabular-nums">
                        {formatETB(a.totalAgreedPayment)}
                      </td>
                      <td className="py-3 px-2.5 text-right font-mono font-bold cal-text-green whitespace-nowrap tabular-nums">
                        {formatETB(a.totalReceived)}
                      </td>
                      <td className={cn('py-3 px-2.5 text-right font-mono font-bold whitespace-nowrap tabular-nums', a.remainingBalance > 0 ? 'cal-text-red' : 'text-zinc-400')}>
                        {formatETB(a.remainingBalance)}
                      </td>
                      <td className="py-3 px-2.5 whitespace-nowrap">{renderStatusBadge(a.paymentStatus)}</td>
                      <td className="py-3 px-2.5 text-zinc-300 whitespace-nowrap">
                        {a.lastPaymentDate ? formatDate(a.lastPaymentDate) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewArtist(a)}
                            title={t('common.view')}
                            className="h-8 w-8 rounded-lg border border-white/15 bg-white/[0.05] text-zinc-200 hover:border-white/35 flex items-center justify-center"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(a)}
                            title={t('fin.editPayment')}
                            className="h-8 w-8 rounded-lg border border-orange-400/45 bg-orange-500/15 text-orange-300 hover:bg-orange-500/25 flex items-center justify-center"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openRecordModal(a)}
                            title={t('fin.recordPayment')}
                            className="h-8 w-8 rounded-lg dash-badge-green flex items-center justify-center"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="lg:hidden divide-y divide-white/10">
              {sortedArtists.map((a) => (
                <div key={a.artistId} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setViewArtist(a)}
                        className="font-display text-base font-bold text-white truncate block text-left"
                      >
                        {a.fullName}
                      </button>
                      <div className="text-xs font-mono text-zinc-400">{a.phoneNumber}</div>
                    </div>
                    {renderStatusBadge(a.paymentStatus)}
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] rounded-xl border border-white/10 studio-surface-subtle p-2.5">
                    <div>
                      <span className="text-zinc-400 block">{t('fin.agreedPayment')}</span>
                      <strong className="font-mono text-white tabular-nums">{formatETB(a.totalAgreedPayment)}</strong>
                    </div>
                    <div>
                      <span className="text-zinc-400 block">{t('fin.totalReceived')}</span>
                      <strong className="font-mono cal-text-green tabular-nums">{formatETB(a.totalReceived)}</strong>
                    </div>
                    <div>
                      <span className="text-zinc-400 block">{t('fin.remainingBalance')}</span>
                      <strong className={cn('font-mono tabular-nums', a.remainingBalance > 0 ? 'cal-text-red' : 'text-zinc-400')}>
                        {formatETB(a.remainingBalance)}
                      </strong>
                    </div>
                  </div>

                  <div className="text-[11px] text-zinc-300 flex flex-wrap gap-x-3 gap-y-1">
                    {a.scheduledRecordingDate && (
                      <span>
                        <CalendarDays className="inline h-3 w-3 cal-text-green mr-1" />
                        {formatDate(a.scheduledRecordingDate)}{' '}
                        {a.scheduledStartTime ? formatTime(a.scheduledStartTime) : ''}
                      </span>
                    )}
                    {a.preferredGenre && <span>{a.preferredGenre}</span>}
                    <span>{a.recordingType}</span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setViewArtist(a)}
                      className="flex-1 studio-btn-ghost text-xs py-2 min-h-[38px]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{t('common.view')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(a)}
                      className="flex-1 rounded-xl border border-orange-400/45 bg-orange-500/15 text-orange-300 text-xs font-semibold py-2 min-h-[38px] inline-flex items-center justify-center gap-1"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{t('fin.editPayment')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openRecordModal(a)}
                      className="flex-1 rounded-xl dash-badge-green text-xs font-bold py-2 min-h-[38px] inline-flex items-center justify-center gap-1"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{t('fin.recordPayment')}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </GlassCard>

      {/* =================================================================
          POPUP 1: VIEW ARTIST FINANCIALS, PAYMENT HISTORY & COMPLETE SCHEDULE
         ================================================================= */}
      {viewArtist && (
        <div
          className="fixed inset-0 z-[9000] flex items-center justify-center p-3 sm:p-6 bg-black/68 backdrop-blur-sm"
          onClick={() => setViewArtist(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-popup-surface cal-popover-surface w-full max-w-3xl max-h-[88dvh] rounded-2xl border border-white/20 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="font-display text-lg font-bold text-white">{viewArtist.fullName}</h3>
                <p className="text-xs font-mono text-zinc-400">
                  {viewArtist.artistId} • {viewArtist.phoneNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewArtist(null)}
                className="h-9 w-9 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-white/10 studio-surface-subtle p-3">
                  <span className="text-[10px] uppercase text-zinc-400 block">{t('fin.agreedPayment')}</span>
                  <div className="font-mono font-bold text-white tabular-nums">{formatETB(viewArtist.totalAgreedPayment)}</div>
                </div>
                <div className="rounded-xl border p-3 dash-signal-normal">
                  <span className="text-[10px] uppercase text-zinc-300 block">{t('fin.totalReceived')}</span>
                  <div className="font-mono font-bold cal-text-green tabular-nums">{formatETB(viewArtist.totalReceived)}</div>
                </div>
                <div className="rounded-xl border p-3 dash-signal-urgent">
                  <span className="text-[10px] uppercase text-zinc-300 block">{t('fin.remainingBalance')}</span>
                  <div className="font-mono font-bold cal-text-red tabular-nums">{formatETB(viewArtist.remainingBalance)}</div>
                </div>
              </div>

              {/* Payment History + Edit Trail */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                    <History className="h-4 w-4 cal-text-green" />
                    <span>{t('fin.paymentHistory')} ({viewArtist.payments.length})</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewArtist;
                      setViewArtist(null);
                      openEditModal(target);
                    }}
                    className="text-xs font-semibold text-orange-300 hover:underline"
                  >
                    {t('fin.editPayment')}
                  </button>
                </div>

                {viewArtist.payments.length === 0 ? (
                  <p className="text-xs text-zinc-400">{t('dash.noPaymentsYet')}</p>
                ) : (
                  <div className="space-y-2">
                    {viewArtist.payments.map((pay) => (
                      <div key={pay.paymentId} className="rounded-xl border border-white/10 studio-surface-subtle p-3 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span className="font-mono text-sm font-bold cal-text-green tabular-nums">
                              {formatETB(pay.amount)}
                            </span>
                            <span className="ml-2 text-[11px] text-zinc-400">
                              {formatDate(pay.paymentDate)} • {pay.paymentMethod} • {pay.receiptNumber}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setReceiptTarget({
                                ...pay,
                                idempotencyKey: '',
                                artistObjectId: '',
                                artistId: viewArtist.artistId,
                                artistNameSnapshot: viewArtist.fullName,
                                artistPhoneSnapshot: viewArtist.phoneNumber,
                                projectObjectId: '',
                                projectType: 'Single',
                                agreedProjectPrice: viewArtist.totalAgreedPayment,
                                previousPaidAmount: 0,
                                previousBalance: 0,
                                totalPaidAfter: viewArtist.totalReceived,
                                remainingBalanceAfter: viewArtist.remainingBalance,
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2 py-1 text-[11px] text-zinc-200"
                          >
                            <Printer className="h-3 w-3" />
                            <span>Receipt</span>
                          </button>
                        </div>
                        {pay.editHistory && pay.editHistory.length > 0 && (
                          <div className="text-[10px] text-amber-300 border-t border-white/10 pt-1 space-y-0.5">
                            {pay.editHistory.map((h, i) => (
                              <div key={i}>
                                <strong>{t('fin.editAudit')}:</strong> {formatETB(h.previousAmount)} → {formatETB(h.newAmount)}
                                {h.reason ? ` (${h.reason})` : ''} • {h.editedBy}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Complete Appointment Schedule */}
              <div className="space-y-2">
                <h4 className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4 text-cyan-300" />
                  <span>{t('fin.scheduleHistory')} ({viewArtist.appointments.length})</span>
                </h4>
                {viewArtist.appointments.length === 0 ? (
                  <p className="text-xs text-zinc-400">{t('calendar.noSessions')}</p>
                ) : (
                  <div className="space-y-1.5">
                    {viewArtist.appointments.map((apt) => (
                      <div
                        key={apt.appointmentId}
                        className={cn(
                          'rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs',
                          apt.priority === 'Urgent' ? 'dash-signal-urgent' : 'dash-signal-normal'
                        )}
                      >
                        <div>
                          <strong className="text-white">{formatDate(apt.appointmentDate)}</strong>
                          <span className="ml-2 font-mono text-zinc-200">
                            {formatTime(apt.startTime)} – {formatTime(apt.endTime)}
                          </span>
                          <span className="ml-2 text-zinc-300">{apt.projectNameSnapshot}</span>
                        </div>
                        <StatusBadge value={apt.appointmentStatus} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          POPUP 2: EDIT AGREED TOTAL & EXISTING PAYMENT TRANSACTIONS (Audited!)
         ================================================================= */}
      {editArtist && (
        <div
          className="fixed inset-0 z-[9000] flex items-center justify-center p-3 sm:p-6 bg-black/68 backdrop-blur-sm"
          onClick={() => setEditArtist(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-popup-surface cal-popover-surface w-full max-w-2xl max-h-[88dvh] rounded-2xl border border-orange-400/40 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  {t('fin.editPayment')} — {editArtist.fullName}
                </h3>
                <p className="text-xs text-zinc-400">
                  {t('fin.remainingBalance')}:{' '}
                  <strong className={editArtist.remainingBalance > 0 ? 'cal-text-red' : 'cal-text-green'}>
                    {formatETB(editArtist.remainingBalance)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditArtist(null)}
                className="h-9 w-9 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Edit Project Agreed Total */}
              <form onSubmit={handleSaveProjectPricing} className="space-y-3 rounded-xl border border-orange-400/35 p-4 studio-surface-subtle">
                <h4 className="font-display text-sm font-bold text-orange-300">
                  {t('fin.editAgreedTotal')}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-300 mb-1">{t('common.project')}</label>
                    <select
                      value={pricingProjectId}
                      onChange={(e) => {
                        const pid = e.target.value;
                        setPricingProjectId(pid);
                        const proj = editArtist.projects.find((p) => p.projectId === pid);
                        setPricingAmount(proj ? String(proj.totalProjectPrice) : '');
                      }}
                      className="studio-input text-xs min-h-[40px]"
                    >
                      {editArtist.projects.map((p) => (
                        <option key={p.projectId} value={p.projectId}>
                          {p.projectName} ({formatETB(p.totalProjectPrice)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-300 mb-1">{t('fin.agreedPayment')} (ETB)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={pricingAmount}
                      onChange={(e) => setPricingAmount(e.target.value)}
                      className="studio-input text-xs min-h-[40px]"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={pricingReason}
                  onChange={(e) => setPricingReason(e.target.value)}
                  placeholder={t('fin.adjustmentReason')}
                  className="studio-input text-xs min-h-[38px]"
                />
                <button
                  type="submit"
                  disabled={saving || !pricingProjectId}
                  className="studio-btn-primary text-xs px-4 py-2 min-h-[38px]"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>{t('common.save')}</span>
                </button>
              </form>

              {/* Edit Recorded Payment Transactions */}
              <div className="space-y-2.5">
                <h4 className="font-display text-sm font-bold text-white">{t('fin.paymentHistory')}</h4>
                {editArtist.payments.length === 0 ? (
                  <p className="text-xs text-zinc-400">{t('dash.noPaymentsYet')}</p>
                ) : (
                  <div className="space-y-2">
                    {editArtist.payments.map((pay) => (
                      <div key={pay.paymentId} className="rounded-xl border border-white/10 studio-surface-subtle p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <strong className="font-mono cal-text-green">{formatETB(pay.amount)}</strong>
                            <span className="ml-2 text-zinc-400">
                              {formatDate(pay.paymentDate)} • {pay.paymentMethod} • {pay.receiptNumber}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => startEditPayment(pay)}
                            className="inline-flex items-center gap-1 rounded-lg border border-orange-400/45 bg-orange-500/15 px-2.5 py-1 text-[11px] font-semibold text-orange-300"
                          >
                            <Edit3 className="h-3 w-3" />
                            <span>{t('common.edit')}</span>
                          </button>
                        </div>

                        {editingPayment?.paymentId === pay.paymentId && (
                          <form onSubmit={handleSaveEditedPayment} className="border-t border-white/10 pt-3 space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                required
                                value={editPayAmount}
                                onChange={(e) => setEditPayAmount(e.target.value)}
                                className="studio-input text-xs min-h-[38px]"
                                placeholder="Amount (ETB)"
                              />
                              <input
                                type="date"
                                required
                                value={editPayDate}
                                onChange={(e) => setEditPayDate(e.target.value)}
                                className="studio-input cal-date-input text-xs min-h-[38px]"
                              />
                              <select
                                value={editPayMethod}
                                onChange={(e) => setEditPayMethod(e.target.value as PaymentMethod)}
                                className="studio-input text-xs min-h-[38px]"
                              >
                                {PAYMENT_METHODS.map((m) => (
                                  <option key={m} value={m}>{m}</option>
                                ))}
                              </select>
                            </div>
                            <input
                              type="text"
                              value={editPayReason}
                              onChange={(e) => setEditPayReason(e.target.value)}
                              placeholder={t('fin.adjustmentReason')}
                              className="studio-input text-xs min-h-[38px]"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="submit"
                                disabled={saving}
                                className="rounded-xl dash-badge-green px-3.5 py-1.5 text-xs font-bold min-h-[36px]"
                              >
                                {t('common.save')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPayment(null)}
                                className="studio-btn-ghost px-3 py-1.5 text-xs min-h-[36px]"
                              >
                                {t('common.cancel')}
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================
          POPUP 3: RECORD NEW PAYMENT
         ================================================================= */}
      {recordArtist && (
        <div
          className="fixed inset-0 z-[9000] flex items-center justify-center p-3 sm:p-6 bg-black/68 backdrop-blur-sm"
          onClick={() => setRecordArtist(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-popup-surface cal-popover-surface w-full max-w-lg max-h-[88dvh] rounded-2xl border border-[#00FF66]/45 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-white">
                {t('fin.recordPayment')} — {recordArtist.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setRecordArtist(null)}
                className="h-9 w-9 rounded-xl bg-white/10 border border-white/20 text-white flex items-center justify-center"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitNewPayment} className="p-5 overflow-y-auto space-y-3.5">
              <div>
                <label className="block text-[11px] text-zinc-300 mb-1">{t('common.project')}</label>
                <select
                  value={recProjectId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setRecProjectId(pid);
                    const p = recordArtist.projects.find((pr) => pr.projectId === pid);
                    if (p) setRecAmount(String(p.remainingBalance));
                  }}
                  className="studio-input text-xs min-h-[42px]"
                >
                  {recordArtist.projects.map((p) => (
                    <option key={p.projectId} value={p.projectId}>
                      {p.projectName} — {t('fin.remainingBalance')}: {formatETB(p.remainingBalance)}
                    </option>
                  ))}
                </select>
              </div>

              {selectedRecordProject && (
                <div className="rounded-xl border p-3 text-xs flex justify-between dash-signal-normal">
                  <span>{t('fin.remainingBalance')}:</span>
                  <strong className="font-mono cal-text-green">{formatETB(selectedRecordProject.remainingBalance)}</strong>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-300 mb-1">Amount (ETB)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    className="studio-input text-sm min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-300 mb-1">Method</label>
                  <select
                    value={recMethod}
                    onChange={(e) => setRecMethod(e.target.value as PaymentMethod)}
                    className="studio-input text-sm min-h-[42px]"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              <DualDatePicker
                label={t('fin.filterByPaymentDate')}
                value={recDate}
                onChange={setRecDate}
              />

              <input
                type="text"
                value={recRef}
                onChange={(e) => setRecRef(e.target.value)}
                placeholder="Reference number (optional)"
                className="studio-input text-xs min-h-[40px]"
              />
              <textarea
                rows={2}
                value={recNotes}
                onChange={(e) => setRecNotes(e.target.value)}
                placeholder="Notes (optional)"
                className="studio-input text-xs"
              />

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={saving || !recProjectId}
                  className="flex-1 rounded-xl bg-[#00FF66] text-[#04140b] font-extrabold text-sm py-2.5 min-h-[44px] hover:bg-[#33ff85] disabled:opacity-50"
                >
                  {saving ? t('common.loading') : t('fin.recordPayment')}
                </button>
                <button
                  type="button"
                  onClick={() => setRecordArtist(null)}
                  className="studio-btn-ghost px-4 text-sm min-h-[44px]"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {receiptTarget && (
        <ReceiptPreviewModal
          payment={receiptTarget}
          onClose={() => setReceiptTarget(null)}
        />
      )}
    </div>
  );
};
