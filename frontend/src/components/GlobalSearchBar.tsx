import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePopupNavigate } from './PopupLink';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarClock,
  ChevronRight,
  CreditCard,
  Loader2,
  Music4,
  Search,
  User,
  X,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { usePreferences } from '../contexts/PreferencesContext';
import { formatETB } from '../utils/money';
import type { ApiSuccess } from '../types/auth';

interface GlobalSearchData {
  artists: Array<{
    id: string;
    artistId: string;
    fullName: string;
    phoneNumber: string;
    preferredGenre: string;
    status: string;
    registrationDate?: string | null;
    scheduleStatus?: string;
    primaryProject?: {
      projectId: string;
      projectName: string;
      projectType: 'Single' | 'Album';
      priority: 'Normal' | 'Urgent';
      status: string;
      remainingBalance: number;
      paymentStatus: string;
    } | null;
    upcomingAppointment?: {
      appointmentId: string;
      appointmentDate: string;
      startTime: string;
      endTime: string;
      appointmentStatus: string;
      priority: 'Normal' | 'Urgent';
    } | null;
  }>;
  genres: Array<{ id: string; name: string; status: string }>;
  appointments: Array<{
    id: string;
    appointmentId: string;
    artistId: string;
    artistName: string;
    projectName: string;
    genreName: string;
    appointmentDate: string;
    startTime: string;
    endTime: string;
    status: string;
    priority: string;
  }>;
  payments: Array<{
    id: string;
    paymentId: string;
    receiptNumber: string;
    artistId: string;
    artistName: string;
    projectName: string;
    amount: number;
    paymentDate: string;
    paymentMethod: string;
    status: string;
  }>;
}

interface DropdownLayout {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  isMobile: boolean;
}

const EMPTY_RESULTS: GlobalSearchData = {
  artists: [],
  genres: [],
  appointments: [],
  payments: [],
};

export const GlobalSearchBar: React.FC = () => {
  const { t, formatDate, formatTime } = usePreferences();
  const navigate = usePopupNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalSearchData>(EMPTY_RESULTS);
  const [resolvedQuery, setResolvedQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [dropdownLayout, setDropdownLayout] = useState<DropdownLayout>({
    top: 64,
    left: 8,
    width: 344,
    maxHeight: 420,
    isMobile: true,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reqIdRef = useRef(0);

  const computeDropdownLayout = useCallback(() => {
    if (typeof window === 'undefined' || !containerRef.current) return;

    const vw = window.innerWidth;
    const vh = window.visualViewport?.height ?? window.innerHeight;
    const mobile = vw < 640;
    setIsCompactViewport(mobile);

    const anchorEl = containerRef.current;
    const anchorRect = anchorEl.getBoundingClientRect();

    if (mobile) {
      const headerEl = anchorEl.closest('header');
      const headerBottom = headerEl ? headerEl.getBoundingClientRect().bottom : anchorRect.bottom;
      const sideMargin = 8;
      const top = Math.max(Math.round(headerBottom + 6), 56);
      const maxHeight = Math.max(200, Math.round(vh - top - 16));
      setDropdownLayout({
        top,
        left: sideMargin,
        width: Math.max(260, vw - sideMargin * 2),
        maxHeight,
        isMobile: true,
      });
      return;
    }

    const sideMargin = 12;
    const desiredWidth = Math.min(Math.max(Math.round(anchorRect.width), 480), vw - sideMargin * 2);
    const centeredLeft = Math.round(anchorRect.left + anchorRect.width / 2 - desiredWidth / 2);
    const left = Math.max(sideMargin, Math.min(centeredLeft, vw - desiredWidth - sideMargin));
    const top = Math.round(anchorRect.bottom + 8);
    const maxHeight = Math.min(Math.round(vh * 0.68), Math.max(260, Math.round(vh - top - 16)));

    setDropdownLayout({
      top,
      left,
      width: desiredWidth,
      maxHeight,
      isMobile: false,
    });
  }, []);

  useEffect(() => {
    const onResizeViewport = () => {
      setIsCompactViewport(window.innerWidth < 640);
      if (open) computeDropdownLayout();
    };
    window.addEventListener('resize', onResizeViewport);
    window.visualViewport?.addEventListener('resize', onResizeViewport);
    return () => {
      window.removeEventListener('resize', onResizeViewport);
      window.visualViewport?.removeEventListener('resize', onResizeViewport);
    };
  }, [open, computeDropdownLayout]);

  useLayoutEffect(() => {
    if (!open) return;
    computeDropdownLayout();
    const onScrollOrResize = () => computeDropdownLayout();
    window.addEventListener('scroll', onScrollOrResize, { passive: true });
    window.addEventListener('resize', onScrollOrResize);
    window.visualViewport?.addEventListener('resize', onScrollOrResize);
    window.visualViewport?.addEventListener('scroll', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize);
      window.removeEventListener('resize', onScrollOrResize);
      window.visualViewport?.removeEventListener('resize', onScrollOrResize);
      window.visualViewport?.removeEventListener('scroll', onScrollOrResize);
    };
  }, [open, computeDropdownLayout]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      abortRef.current?.abort();
    };
  }, []);

  const clearSearch = () => {
    reqIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setQuery('');
    setResolvedQuery('');
    setResults(EMPTY_RESULTS);
    setLoading(false);
    setOpen(false);
  };

  useEffect(() => {
    const trimmed = query.trim();

    // Immediately invalidate any stale in-flight request & clear old visible results
    reqIdRef.current += 1;
    const myReqId = reqIdRef.current;
    abortRef.current?.abort();
    abortRef.current = null;

    if (!trimmed) {
      setResults(EMPTY_RESULTS);
      setResolvedQuery('');
      setLoading(false);
      setOpen(false);
      return;
    }

    // Clear previous query's results right away so stale matches never flash
    setResults(EMPTY_RESULTS);
    setResolvedQuery('');
    setLoading(true);
    setOpen(true);

    const timer = window.setTimeout(async () => {
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      try {
        const res = await apiRequest<ApiSuccess<GlobalSearchData>>(
          `/api/studio/search?q=${encodeURIComponent(trimmed)}`,
          { signal: ctrl.signal }
        );
        if (myReqId === reqIdRef.current && !ctrl.signal.aborted) {
          setResults(res.data || EMPTY_RESULTS);
          setResolvedQuery(trimmed);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && myReqId === reqIdRef.current) {
          setResults(EMPTY_RESULTS);
          setResolvedQuery(trimmed);
        }
      } finally {
        if (myReqId === reqIdRef.current && !ctrl.signal.aborted) {
          setLoading(false);
        }
      }
    }, 220);

    return () => {
      window.clearTimeout(timer);
    };
  }, [query]);

  const trimmedQuery = query.trim();
  const showFreshResults = resolvedQuery === trimmedQuery;
  const displayResults = showFreshResults ? results : EMPTY_RESULTS;
  const totalMatches =
    displayResults.artists.length +
    displayResults.appointments.length +
    displayResults.genres.length +
    displayResults.payments.length;

  const go = (path: string) => {
    clearSearch();
    navigate(path);
  };

  const placeholderText = isCompactViewport
    ? t('search.shortPlaceholder')
    : t('search.placeholder');

  const dropdownPortal =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open && trimmedQuery && (
              <>
                {/* Mobile click-away backdrop (starts below header so search bar stays sharp!) */}
                {dropdownLayout.isMobile && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    onClick={() => setOpen(false)}
                    aria-hidden="true"
                    style={{ top: Math.max(0, dropdownLayout.top - 6) }}
                    className="fixed inset-x-0 bottom-0 z-[65] bg-black/50 backdrop-blur-[2px]"
                  />
                )}

                <motion.div
                  ref={dropdownRef}
                  data-testid="global-search-dropdown"
                  role="region"
                  aria-label={t('search.shortPlaceholder')}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.16 }}
                  style={{
                    position: 'fixed',
                    top: dropdownLayout.top,
                    left: dropdownLayout.left,
                    width: dropdownLayout.width,
                    maxHeight: dropdownLayout.maxHeight,
                  }}
                  className="z-[70] flex flex-col rounded-2xl border border-rose-500/45 bg-[#0e0b13]/96 backdrop-blur-2xl shadow-[0_24px_60px_rgba(0,0,0,0.82),0_0_24px_rgba(225,29,72,0.16)] overflow-hidden"
                >
                  {/* Compact sticky header */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-black/35 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <Search className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                      <span className="text-xs font-medium text-zinc-200 truncate">
                        &ldquo;{trimmedQuery}&rdquo;
                      </span>
                      {!loading && showFreshResults && (
                        <span className="rounded-full bg-rose-500/20 border border-rose-500/35 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200 shrink-0 tabular-nums">
                          {totalMatches}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setOpen(false)}
                      aria-label={t('common.close', 'Close')}
                      className="relative z-10 h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer touch-manipulation"
                    >
                      <X className="h-4 w-4 pointer-events-none" />
                    </button>
                  </div>

                  {/* Scrollable results body */}
                  <div className="overflow-y-auto overscroll-contain p-2.5 sm:p-3 space-y-3">
                    {loading || !showFreshResults ? (
                      <div className="px-3 py-6 text-center text-xs text-zinc-300 flex items-center justify-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
                        <span>{t('search.searching')}</span>
                      </div>
                    ) : totalMatches === 0 ? (
                      <div className="px-4 py-6 text-center space-y-2">
                        <Music4 className="h-7 w-7 mx-auto text-rose-400/50" />
                        <div className="text-sm font-medium text-zinc-200">{t('search.noResults')}</div>
                        <div className="text-[11px] text-zinc-500 break-words">&ldquo;{trimmedQuery}&rdquo;</div>
                      </div>
                    ) : (
                      <>
                        {displayResults.artists.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                              <User className="h-3 w-3 shrink-0" />
                              <span>{t('search.artists')}</span>
                              <span className="text-rose-400/70">({displayResults.artists.length})</span>
                            </div>
                            <div className="space-y-1.5">
                              {displayResults.artists.map((a) => {
                                const apt = a.upcomingAppointment;
                                const isPending = !apt;
                                return (
                                  <button
                                    key={a.id}
                                    type="button"
                                    onClick={() => go(`/artists/${a.artistId}`)}
                                    className="w-full text-left rounded-xl px-3 py-2.5 bg-white/[0.03] hover:bg-rose-500/14 active:bg-rose-500/20 transition-colors border border-white/[0.06] hover:border-rose-500/35 min-h-[44px]"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0 flex-1 space-y-1.5">
                                        {/* Row 1: Full artist name */}
                                        <div className="text-sm font-semibold text-white leading-snug break-words">
                                          {a.fullName}
                                        </div>

                                        {/* Row 2: Artist ID + project type + schedule status pills */}
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span className="rounded-md border border-white/15 bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300 whitespace-nowrap">
                                            {a.artistId}
                                          </span>
                                          {a.primaryProject && (
                                            <span className="rounded-md border border-purple-400/35 bg-purple-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-purple-200 whitespace-nowrap">
                                              {a.primaryProject.projectType}
                                            </span>
                                          )}
                                          <span
                                            className={
                                              isPending
                                                ? 'rounded-md px-1.5 py-0.5 text-[10px] font-semibold border border-amber-400/45 bg-amber-500/15 text-amber-300'
                                                : apt.priority === 'Urgent'
                                                ? 'rounded-md px-1.5 py-0.5 text-[10px] font-semibold dash-badge-red'
                                                : 'rounded-md px-1.5 py-0.5 text-[10px] font-semibold dash-badge-green'
                                            }
                                          >
                                            {isPending
                                              ? t('schedule.pending')
                                              : `${formatDate(apt.appointmentDate)} • ${formatTime(apt.startTime)}`}
                                          </span>
                                        </div>

                                        {/* Row 3: Contact + genre + project/balance summary */}
                                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                                          <span className="tabular-nums whitespace-nowrap">{a.phoneNumber}</span>
                                          {a.preferredGenre && (
                                            <>
                                              <span className="text-zinc-600" aria-hidden="true">•</span>
                                              <span className="break-words">{a.preferredGenre}</span>
                                            </>
                                          )}
                                          {a.primaryProject && (
                                            <>
                                              <span className="text-zinc-600" aria-hidden="true">•</span>
                                              {a.primaryProject.remainingBalance > 0 ? (
                                                <span className="text-amber-300 font-semibold whitespace-nowrap">
                                                  {formatETB(a.primaryProject.remainingBalance)} due
                                                </span>
                                              ) : (
                                                <span className="text-emerald-neon font-semibold whitespace-nowrap">
                                                  ✓ Fully Paid
                                                </span>
                                              )}
                                            </>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-1 text-[11px] font-semibold text-rose-300 shrink-0 pt-0.5">
                                        <span className="hidden sm:inline whitespace-nowrap">
                                          {t('schedule.openProfile')}
                                        </span>
                                        <ChevronRight className="h-4 w-4 shrink-0" />
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {displayResults.appointments.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                              <CalendarClock className="h-3 w-3 shrink-0" />
                              <span>{t('search.appointments')}</span>
                              <span className="text-emerald-400/70">({displayResults.appointments.length})</span>
                            </div>
                            <div className="space-y-1.5">
                              {displayResults.appointments.map((apt) => (
                                <button
                                  key={apt.id}
                                  type="button"
                                  onClick={() => go(`/appointments/${apt.appointmentId}`)}
                                  className="w-full text-left rounded-xl px-3 py-2.5 bg-white/[0.03] hover:bg-emerald-500/14 active:bg-emerald-500/20 transition-colors border border-white/[0.06] hover:border-emerald-500/35 min-h-[44px]"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <div className="text-sm font-semibold text-white leading-snug break-words">
                                        {apt.artistName}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="rounded-md border border-emerald-400/30 bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300 whitespace-nowrap">
                                          {apt.appointmentId}
                                        </span>
                                        {apt.genreName && (
                                          <span className="text-[11px] text-zinc-300 break-words">
                                            {apt.genreName}
                                          </span>
                                        )}
                                        <span
                                          className={
                                            apt.priority === 'Urgent'
                                              ? 'rounded-md px-1.5 py-0.5 text-[10px] font-semibold dash-badge-red'
                                              : 'rounded-md px-1.5 py-0.5 text-[10px] font-semibold dash-badge-green'
                                          }
                                        >
                                          {apt.priority}
                                        </span>
                                      </div>
                                      <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                        <span className="whitespace-nowrap">{formatDate(apt.appointmentDate)}</span>
                                        <span className="text-zinc-600" aria-hidden="true">•</span>
                                        <span className="whitespace-nowrap">{formatTime(apt.startTime)}</span>
                                      </div>
                                    </div>
                                    <ChevronRight className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {displayResults.payments.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                              <CreditCard className="h-3 w-3 shrink-0" />
                              <span>{t('search.payments')}</span>
                              <span className="text-amber-400/70">({displayResults.payments.length})</span>
                            </div>
                            <div className="space-y-1.5">
                              {displayResults.payments.map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => go(`/payments?artistId=${p.artistId}`)}
                                  className="w-full text-left rounded-xl px-3 py-2.5 bg-white/[0.03] hover:bg-amber-500/14 active:bg-amber-500/20 transition-colors border border-white/[0.06] hover:border-amber-500/35 min-h-[44px]"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <div className="text-sm font-semibold text-white leading-snug break-words">
                                        {p.artistName}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                                        <span className="font-mono text-[10px] text-amber-200/90 whitespace-nowrap">
                                          {p.receiptNumber}
                                        </span>
                                        <span className="text-zinc-600" aria-hidden="true">•</span>
                                        <span className="whitespace-nowrap">{formatDate(p.paymentDate)}</span>
                                        {p.paymentMethod && (
                                          <>
                                            <span className="text-zinc-600" aria-hidden="true">•</span>
                                            <span className="whitespace-nowrap">{p.paymentMethod}</span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                    <span className="font-mono text-xs sm:text-sm font-bold text-emerald-neon shrink-0 whitespace-nowrap tabular-nums pt-0.5">
                                      {formatETB(p.amount)}
                                    </span>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {displayResults.genres.length > 0 && (
                          <div className="space-y-1.5">
                            <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                              <Music4 className="h-3 w-3 shrink-0" />
                              <span>{t('search.genres')}</span>
                              <span className="text-sky-400/70">({displayResults.genres.length})</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5 px-1 pb-1">
                              {displayResults.genres.map((g) => (
                                <button
                                  key={g.id}
                                  type="button"
                                  onClick={() => go('/music-genres')}
                                  className="rounded-lg border border-sky-400/35 bg-sky-500/12 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/20 min-h-[34px]"
                                >
                                  {g.name}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div ref={containerRef} className="relative w-full max-w-[540px] min-w-0">
      <div className="global-search-shell flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 h-9 sm:h-11 w-full min-w-0">
        <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-rose-400 shrink-0" />
        <input
          id="studio-global-search"
          name="studio-global-search"
          type="text"
          role="searchbox"
          data-testid="global-search-input"
          value={query}
          onFocus={() => {
            computeDropdownLayout();
            if (trimmedQuery) setOpen(true);
          }}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') clearSearch();
          }}
          placeholder={placeholderText}
          aria-label={t('search.placeholder')}
          className="w-full min-w-0 bg-transparent text-xs sm:text-sm text-white placeholder:text-zinc-400 outline-none"
        />
        {/* Subtle audio wave indicator when searching */}
        {loading && (
          <div className="flex items-end gap-0.5 h-3.5 shrink-0" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{ animationDelay: `${i * 0.12}s` }}
                className="eq-bar w-0.5 h-3 rounded-full bg-rose-400"
              />
            ))}
          </div>
        )}
        {!loading && query && (
          <button
            type="button"
            onClick={clearSearch}
            aria-label={t('common.clear')}
            title={t('common.clear')}
            className="h-6 w-6 sm:h-7 sm:w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        {/* Glowing animated red/magenta musical line beneath search input */}
        <span className="global-search-line" aria-hidden="true" />
      </div>

      {dropdownPortal}
    </div>
  );
};
