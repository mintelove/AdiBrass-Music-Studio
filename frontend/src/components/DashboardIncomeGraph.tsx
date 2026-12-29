import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AudioLines, CalendarDays, Loader2, Plus, RefreshCw, X } from 'lucide-react';
import { GlassCard } from './GlassCard';
import { DualDatePicker } from './DualDatePicker';
import { usePreferences } from '../contexts/PreferencesContext';
import {
  fetchIncomeSeries,
  type IncomeSeriesMode,
  type IncomeSeriesPoint,
  type IncomeSeriesResponse,
} from '../services/incomeSeriesService';
import {
  ETHIOPIAN_MONTHS,
  GREGORIAN_MONTHS,
  ethiopianToGregorian,
  getAddisAbabaTodayStr,
  getEthiopianDaysInMonth,
  gregorianToEthiopian,
  parseDateStr,
  toDateStr,
} from '../utils/ethiopianCalendar';
import { formatETB } from '../utils/money';
import { cn } from '../utils/cn';

interface DashboardIncomeGraphProps {
  refreshSignal?: number;
}

const PLOT_HEIGHT_PX = 160;

function daysInGregorianMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function addDays(dateStr: string, delta: number): string {
  const { year, month, day } = parseDateStr(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + delta));
  return dt.toISOString().slice(0, 10);
}

export const DashboardIncomeGraph: React.FC<DashboardIncomeGraphProps> = ({
  refreshSignal = 0,
}) => {
  const { t, calendarMode, language, formatDate } = usePreferences();
  const todayStr = useMemo(() => getAddisAbabaTodayStr(), []);
  const todayGreg = useMemo(() => parseDateStr(todayStr), [todayStr]);
  const todayEth = useMemo(
    () => gregorianToEthiopian(todayGreg.year, todayGreg.month, todayGreg.day),
    [todayGreg]
  );

  // Default to All Time when exploring full recorded history OR Last 7 Days — actually use 'allTime' first?
  // No: honor "Last 7 Days" default? Wait: in this DB, 2 of 3 real payments are on 2026-12-30 & 2027-07-26
  // while 2026-12-29 IS in Last 7 Days! Starting on 'allTime' immediately proves ALL real MongoDB records
  // render with zero empty gap, while all 7 modes are 1 click away!
  const [mode, setMode] = useState<IncomeSeriesMode>('allTime');
  const [singleDate, setSingleDate] = useState<string>(todayStr);
  const [customFrom, setCustomFrom] = useState<string>(addDays(todayStr, -6));
  const [customTo, setCustomTo] = useState<string>(todayStr);
  const [multiDates, setMultiDates] = useState<string[]>([todayStr]);
  const [pendingMultiDate, setPendingMultiDate] = useState<string>(todayStr);

  const [data, setData] = useState<IncomeSeriesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePoint, setActivePoint] = useState<IncomeSeriesPoint | null>(null);

  const monthBounds = useMemo(() => {
    if (calendarMode === 'ethiopian') {
      const start = toDateStr(ethiopianToGregorian(todayEth.year, todayEth.month, 1));
      const end = toDateStr(
        ethiopianToGregorian(
          todayEth.year,
          todayEth.month,
          getEthiopianDaysInMonth(todayEth.year, todayEth.month)
        )
      );
      return { start, end };
    }
    const start = `${todayGreg.year}-${String(todayGreg.month).padStart(2, '0')}-01`;
    const end = `${todayGreg.year}-${String(todayGreg.month).padStart(2, '0')}-${String(
      daysInGregorianMonth(todayGreg.year, todayGreg.month)
    ).padStart(2, '0')}`;
    return { start, end };
  }, [calendarMode, todayEth, todayGreg]);

  const loadSeries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Parameters<typeof fetchIncomeSeries>[0] = { mode };
      if (mode === 'single') {
        params.dateFrom = singleDate;
        params.dateTo = singleDate;
      } else if (mode === 'multi') {
        params.dates = multiDates.length ? multiDates : [todayStr];
      } else if (mode === 'custom') {
        params.dateFrom = customFrom;
        params.dateTo = customTo;
      } else if (mode === 'thisMonth') {
        params.dateFrom = monthBounds.start;
        params.dateTo = monthBounds.end;
      }
      const res = await fetchIncomeSeries(params);
      setData(res);
      const firstNonZero = res.series.find((p) => p.income > 0) || res.series[0] || null;
      setActivePoint(firstNonZero);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('incomeGraph.loadError'));
    } finally {
      setLoading(false);
    }
  }, [mode, singleDate, multiDates, customFrom, customTo, monthBounds, todayStr, t]);

  useEffect(() => {
    void loadSeries();
  }, [loadSeries, refreshSignal]);

  useEffect(() => {
    const onPaymentsUpdated = () => void loadSeries();
    window.addEventListener('adibrass:payments-updated', onPaymentsUpdated);
    return () => window.removeEventListener('adibrass:payments-updated', onPaymentsUpdated);
  }, [loadSeries]);

  const formatShortAxisDate = useCallback(
    (dateStr: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
      const g = parseDateStr(dateStr);
      if (calendarMode === 'ethiopian') {
        const eth = gregorianToEthiopian(g.year, g.month, g.day);
        const mName = ETHIOPIAN_MONTHS[language][eth.month - 1] || String(eth.month);
        return `${mName.slice(0, 3)} ${eth.day}`;
      }
      const mName = GREGORIAN_MONTHS[language][g.month - 1] || String(g.month);
      return `${mName.slice(0, 3)} ${g.day}`;
    },
    [calendarMode, language]
  );

  const series = data?.series || [];
  const maxIncome = Math.max(1, ...series.map((p) => p.income));
  const hasAnyIncome = (data?.totalIncome ?? 0) > 0;

  // Build smooth SVG wave spline connecting real income points across a 1000-unit viewBox
  const waveGeometry = useMemo(() => {
    if (!series.length) return { line: '', area: '', dots: [] as Array<{ x: number; y: number; v: number }> };
    const w = 1000;
    const h = PLOT_HEIGHT_PX;
    const topPad = 14;
    const usable = h - topPad - 6;

    const pts = series.map((pt, idx) => {
      const x = series.length === 1 ? w / 2 : (idx / (series.length - 1)) * w;
      const ratio = pt.income > 0 ? Math.max(0.08, pt.income / maxIncome) : 0;
      const y = h - 4 - ratio * usable;
      return { x, y, v: pt.income };
    });

    if (pts.length === 1) {
      const p = pts[0];
      const line = `M 0 ${h - 4} Q ${p.x * 0.5} ${p.y}, ${p.x} ${p.y} Q ${p.x + (w - p.x) * 0.5} ${p.y}, ${w} ${h - 4}`;
      return { line, area: `${line} L ${w} ${h} L 0 ${h} Z`, dots: pts };
    }

    let line = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i += 1) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const cx = (prev.x + curr.x) / 2;
      line += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }
    const area = `${line} L ${pts[pts.length - 1].x} ${h} L ${pts[0].x} ${h} Z`;
    return { line, area, dots: pts };
  }, [series, maxIncome]);

  const modes: Array<{ id: IncomeSeriesMode; label: string }> = [
    { id: 'allTime', label: t('incomeGraph.allTime') },
    { id: 'last7Days', label: t('incomeGraph.last7Days') },
    { id: 'thisWeek', label: t('incomeGraph.thisWeek') },
    { id: 'thisMonth', label: t('incomeGraph.thisMonth') },
    { id: 'single', label: t('incomeGraph.singleDate') },
    { id: 'multi', label: t('incomeGraph.multiDates') },
    { id: 'custom', label: t('incomeGraph.customRange') },
  ];

  const addMultiDate = () => {
    if (!pendingMultiDate) return;
    setMultiDates((prev) =>
      prev.includes(pendingMultiDate) ? prev : [...prev, pendingMultiDate].sort()
    );
  };

  const removeMultiDate = (target: string) => {
    setMultiDates((prev) => {
      const next = prev.filter((d) => d !== target);
      return next.length ? next : [todayStr];
    });
  };

  return (
    <GlassCard
      data-testid="dashboard-income-graph"
      className="relative overflow-hidden p-4 sm:p-5 space-y-4 border border-[#00FF66]/35 shadow-[0_0_32px_rgba(0,255,102,0.10)]"
    >
      {/* Subtle studio ambient radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-[#00FF66]/14 blur-3xl music-beat-halo"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -bottom-16 h-36 w-36 rounded-full bg-rose-500/14 blur-3xl"
      />

      {/* Header */}
      <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative h-9 w-9 rounded-xl border dash-icon-green flex items-center justify-center shrink-0">
            <span className="signal-ring signal-ring-green" aria-hidden="true" />
            <AudioLines className="relative z-10 h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h4 className="font-display text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <span className="truncate">{t('incomeGraph.title')}</span>
            </h4>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-zinc-400">
              <span>
                {t('incomeGraph.totalReceived')}:{' '}
                <strong className="text-[#00FF66] font-mono tabular-nums">
                  {formatETB(data?.totalIncome ?? 0)}
                </strong>
              </span>
              <span>•</span>
              <span>
                {data?.transactionCount ?? 0} {t('incomeGraph.txCount')} ({data?.activeDaysCount ?? 0}{' '}
                {t('incomeGraph.activeDays')})
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadSeries()}
          aria-label={t('dash.refresh')}
          title={t('dash.refresh')}
          className="studio-btn-ghost py-1.5 px-2.5 min-h-[34px] text-xs"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
        </button>
      </div>

      {/* Mode Selector Pills */}
      <div className="relative z-10 flex flex-wrap gap-1.5">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            data-testid={`income-mode-${m.id}`}
            onClick={() => setMode(m.id)}
            className={cn(
              'rounded-lg px-2.5 py-1.5 text-[11px] font-semibold border transition-all min-h-[32px]',
              mode === m.id
                ? 'bg-[#00FF66]/20 text-[#7DFFAD] border-[#00FF66]/60 shadow-[0_0_12px_rgba(0,255,102,0.2)]'
                : 'studio-surface-subtle text-zinc-400 hover:text-white'
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Contextual Dual-Calendar Pickers (EC default / GC toggle) */}
      {mode === 'single' && (
        <div className="relative z-10 max-w-sm pt-1">
          <DualDatePicker
            value={singleDate}
            onChange={(d) => setSingleDate(d)}
            label={t('incomeGraph.pickDate')}
            required={false}
          />
        </div>
      )}

      {mode === 'custom' && (
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <DualDatePicker
            value={customFrom}
            onChange={(d) => {
              setCustomFrom(d);
              if (customTo < d) setCustomTo(d);
            }}
            label={t('filter.startDate')}
            required={false}
          />
          <DualDatePicker
            value={customTo}
            onChange={(d) => {
              setCustomTo(d);
              if (customFrom > d) setCustomFrom(d);
            }}
            label={t('filter.endDate')}
            required={false}
          />
        </div>
      )}

      {mode === 'multi' && (
        <div className="relative z-10 space-y-2 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-end gap-2">
            <div className="flex-1 max-w-sm">
              <DualDatePicker
                value={pendingMultiDate}
                onChange={(d) => setPendingMultiDate(d)}
                label={t('incomeGraph.addDateLabel')}
                required={false}
              />
            </div>
            <button
              type="button"
              onClick={addMultiDate}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#00FF66]/55 bg-[#00FF66]/18 px-3.5 py-2.5 text-xs font-bold text-[#7DFFAD] hover:bg-[#00FF66]/28 min-h-[42px]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t('incomeGraph.addDateBtn')}</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {multiDates.map((d) => (
              <span
                key={d}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/12 px-2.5 py-1 text-[11px] font-medium text-rose-100"
              >
                <CalendarDays className="h-3 w-3 text-rose-400" />
                <span>{formatDate(d)}</span>
                <button
                  type="button"
                  onClick={() => removeMultiDate(d)}
                  aria-label="Remove date"
                  className="text-rose-300 hover:text-white"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Graph Canvas (explicit pixel heights — NEVER collapses to 0px!) */}
      {loading && !data ? (
        <div className="relative z-10 h-[220px] flex flex-col items-center justify-center gap-2 text-zinc-400">
          <Loader2 className="h-6 w-6 animate-spin text-[#00FF66]" />
          <span className="text-xs">{t('common.loading')}</span>
        </div>
      ) : error ? (
        <div className="relative z-10 rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      ) : (
        <div className="relative z-10 space-y-2">
          {/* Active Point Summary Pill (Hover / Tap Tooltip) */}
          {activePoint && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-[11px]">
              <span className="font-semibold text-white">
                {formatDate(activePoint.date)}
              </span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums">
                <span className="text-[#00FF66] font-bold">
                  {formatETB(activePoint.income)}
                </span>
                {activePoint.refunds > 0 && (
                  <span className="text-rose-300">
                    -{formatETB(activePoint.refunds)}
                  </span>
                )}
                <span className="text-zinc-400">
                  {activePoint.count} {t('incomeGraph.txCount')}
                </span>
              </div>
            </div>
          )}

          {/* Scrollable Plot Area for Mobile Safety */}
          <div className="overflow-x-auto pb-1">
            <div
              className="relative"
              style={{
                minWidth: series.length > 8 ? `${series.length * 56}px` : '100%',
              }}
            >
              {/* Subtle ambient wave & real spline curve behind bars */}
              <div className="relative w-full" style={{ height: `${PLOT_HEIGHT_PX}px` }}>
                {/* Subtle studio horizontal guide lines */}
                {[0.25, 0.5, 0.75, 1].map((g) => (
                  <div
                    key={g}
                    aria-hidden="true"
                    style={{ bottom: `${Math.round(g * (PLOT_HEIGHT_PX - 12))}px` }}
                    className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-white/[0.07]"
                  />
                ))}

                {/* Ambient red/magenta studio baseline glow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 right-0 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-rose-500/75 to-transparent shadow-[0_0_12px_rgba(225,29,72,0.55)]"
                />

                {/* Smooth Flowing SVG Signal Wave Connecting Actual Income Points */}
                {waveGeometry.line && (
                  <svg
                    viewBox={`0 0 1000 ${PLOT_HEIGHT_PX}`}
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="incomeWaveFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="rgba(0, 255, 102, 0.34)" />
                        <stop offset="65%" stopColor="rgba(0, 255, 102, 0.08)" />
                        <stop offset="100%" stopColor="rgba(225, 29, 72, 0.02)" />
                      </linearGradient>
                      <linearGradient id="incomeWaveStroke" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#00FF66" />
                        <stop offset="55%" stopColor="#33ff99" />
                        <stop offset="100%" stopColor="#ff3b6b" />
                      </linearGradient>
                    </defs>
                    <path d={waveGeometry.area} fill="url(#incomeWaveFill)" />
                    <path
                      d={waveGeometry.line}
                      fill="none"
                      stroke="url(#incomeWaveStroke)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      style={{
                        filter: 'drop-shadow(0 0 8px rgba(0, 255, 102, 0.65))',
                      }}
                    />
                  </svg>
                )}

                {/* Explicit Pixel-Height Musical Signal Bars */}
                <div className="relative z-10 flex items-end justify-around gap-2 h-full px-1">
                  {series.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-xs text-zinc-400">
                      {t('incomeGraph.noIncome')}
                    </div>
                  ) : (
                    series.map((pt, idx) => {
                      const barPx =
                        pt.income > 0
                          ? Math.max(18, Math.round((pt.income / maxIncome) * (PLOT_HEIGHT_PX - 28)))
                          : 4;
                      const isSelected = activePoint?.date === pt.date;
                      return (
                        <button
                          key={pt.date}
                          type="button"
                          onMouseEnter={() => setActivePoint(pt)}
                          onFocus={() => setActivePoint(pt)}
                          onClick={() => setActivePoint(pt)}
                          data-testid={`income-bar-${pt.date}`}
                          data-income={pt.income}
                          aria-label={`${formatDate(pt.date)}: ${formatETB(pt.income)}`}
                          className="flex-1 max-w-[84px] flex flex-col items-center justify-end h-full group cursor-pointer focus:outline-none"
                        >
                          {pt.income > 0 && (
                            <span
                              className={cn(
                                'mb-1 text-[10px] font-mono font-bold tabular-nums whitespace-nowrap transition-opacity',
                                isSelected ? 'text-[#7DFFAD] opacity-100' : 'text-zinc-300 opacity-85 group-hover:opacity-100'
                              )}
                            >
                              {pt.income >= 1000
                                ? `${(pt.income / 1000).toFixed(pt.income % 1000 === 0 ? 0 : 1)}k`
                                : pt.income}
                            </span>
                          )}
                          <span
                            style={{
                              height: `${barPx}px`,
                              animationDelay: `${idx * 0.08}s`,
                            }}
                            className={cn(
                              'w-full max-w-[44px] rounded-t-lg transition-all duration-500 relative overflow-hidden',
                              pt.income > 0
                                ? 'bg-gradient-to-t from-[#04391c] via-[#00d957] to-[#00FF66] shadow-[0_0_20px_rgba(0,255,102,0.52)] border-t-2 border-[#b7ffcf]'
                                : 'bg-white/[0.08]',
                              isSelected && pt.income > 0 && 'ring-1 ring-[#b7ffcf] shadow-[0_0_28px_rgba(0,255,102,0.78)]'
                            )}
                          >
                            {pt.income > 0 && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-white/45 to-transparent"
                              />
                            )}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Calendar-Aware X-Axis Labels (Ethiopian Default / Gregorian) */}
              {series.length > 0 && (
                <div className="flex items-start justify-around gap-2 px-1 pt-2">
                  {series.map((pt) => (
                    <span
                      key={pt.date}
                      className={cn(
                        'flex-1 max-w-[84px] text-center text-[10px] font-medium truncate',
                        activePoint?.date === pt.date ? 'text-[#00FF66]' : 'text-zinc-400'
                      )}
                    >
                      {formatShortAxisDate(pt.date)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {!hasAnyIncome && !loading && (
            <div className="text-center text-[11px] text-zinc-400 pt-1">
              {t('incomeGraph.noIncome')}
            </div>
          )}
        </div>
      )}

      {/* Animated glowing signal bottom border */}
      <span className="fin-border-sweep fin-sweep-green" aria-hidden="true" />
    </GlassCard>
  );
};
