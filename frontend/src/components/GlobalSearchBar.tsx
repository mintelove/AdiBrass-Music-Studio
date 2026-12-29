import React, { useEffect, useRef, useState } from 'react';
import { usePopupNavigate } from './PopupLink';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarClock,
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
    scheduleStatus?: string;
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
  appointments: Array<{ id: string; appointmentId: string; artistId: string; artistName: string; projectName: string; genreName: string; appointmentDate: string; startTime: string; endTime: string; status: string; priority: string }>;
  payments: Array<{ id: string; paymentId: string; receiptNumber: string; artistId: string; artistName: string; projectName: string; amount: number; paymentDate: string; paymentMethod: string; status: string }>;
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
  const containerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const reqIdRef = useRef(0);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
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

    // Clear previous query's results right away so "Abebe" NEVER flashes while searching "Mekdes"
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

  return (
    <div ref={containerRef} className="relative w-full max-w-[540px] min-w-0">
      <div className="global-search-shell flex items-center gap-2 px-3 h-10 sm:h-11">
        <Search className="h-4 w-4 text-rose-400 shrink-0" />
        <input
          type="text"
          role="searchbox"
          value={query}
          onFocus={() => {
            if (trimmedQuery) setOpen(true);
          }}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') clearSearch();
          }}
          placeholder={t('search.placeholder')}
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
            className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        {/* Glowing animated red/magenta musical line beneath search input */}
        <span className="global-search-line" aria-hidden="true" />
      </div>

      {/* Floating Transparent Glass Suggestions Dropdown */}
      <AnimatePresence>
        {open && trimmedQuery && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.16 }}
            className="glass-panel absolute left-0 right-0 mt-2 rounded-2xl border border-rose-500/40 max-h-[65dvh] overflow-y-auto z-[70] p-2.5 space-y-2 shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
          >
            {loading || !showFreshResults ? (
              <div className="px-3 py-5 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
                <span>{t('search.searching')}</span>
              </div>
            ) : totalMatches === 0 ? (
              <div className="px-4 py-6 text-center space-y-2">
                <Music4 className="h-7 w-7 mx-auto text-rose-400/50" />
                <div className="text-sm font-medium text-zinc-200">{t('search.noResults')}</div>
                <div className="text-[11px] text-zinc-500">&ldquo;{trimmedQuery}&rdquo;</div>
              </div>
            ) : (
              <>
                {displayResults.artists.length > 0 && (
                  <div className="space-y-1">
                    <div className="px-2.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                      <User className="h-3 w-3" />
                      <span>{t('search.artists')}</span>
                    </div>
                    {displayResults.artists.map((a) => {
                      const apt = a.upcomingAppointment;
                      const isPending = !apt;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => go(`/artists/${a.artistId}`)}
                          className="w-full text-left rounded-xl px-3 py-2.5 hover:bg-rose-500/12 transition-colors flex items-center justify-between gap-2 border border-transparent hover:border-rose-500/30"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-semibold text-white truncate">{a.fullName}</span>
                              <span
                                className={
                                  isPending
                                    ? 'rounded px-1.5 py-0.5 text-[9px] font-bold border border-amber-400/45 bg-amber-500/15 text-amber-300'
                                    : apt.priority === 'Urgent'
                                    ? 'rounded px-1.5 py-0.5 text-[9px] font-bold dash-badge-red'
                                    : 'rounded px-1.5 py-0.5 text-[9px] font-bold dash-badge-green'
                                }
                              >
                                {isPending
                                  ? t('schedule.pending')
                                  : `${formatDate(apt.appointmentDate)} • ${formatTime(apt.startTime)}`}
                              </span>
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate">
                              {a.phoneNumber} • {a.preferredGenre}
                            </div>
                          </div>
                          <span className="text-[10px] font-semibold text-rose-300 shrink-0 whitespace-nowrap">
                            {t('schedule.openProfile')} →
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {displayResults.appointments.length > 0 && (
                  <div className="space-y-1">
                    <div className="px-2.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      <CalendarClock className="h-3 w-3" />
                      <span>{t('search.appointments')}</span>
                    </div>
                    {displayResults.appointments.map((apt) => (
                      <button
                        key={apt.id}
                        type="button"
                        onClick={() => go(`/appointments/${apt.appointmentId}`)}
                        className="w-full text-left rounded-xl px-3 py-2 hover:bg-emerald-500/12 transition-colors flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">
                            {apt.artistName} — {apt.genreName}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {formatDate(apt.appointmentDate)} • {formatTime(apt.startTime)}
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-emerald-300 shrink-0">
                          {apt.appointmentId}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {displayResults.payments.length > 0 && (
                  <div className="space-y-1">
                    <div className="px-2.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                      <CreditCard className="h-3 w-3" />
                      <span>{t('search.payments')}</span>
                    </div>
                    {displayResults.payments.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => go(`/payments?artistId=${p.artistId}`)}
                        className="w-full text-left rounded-xl px-3 py-2 hover:bg-amber-500/12 transition-colors flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{p.artistName}</div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {p.receiptNumber} • {formatDate(p.paymentDate)}
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-emerald-neon shrink-0">
                          {formatETB(p.amount)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {displayResults.genres.length > 0 && (
                  <div className="space-y-1">
                    <div className="px-2.5 pt-1 text-[10px] font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                      <Music4 className="h-3 w-3" />
                      <span>{t('search.genres')}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 px-2 pb-1">
                      {displayResults.genres.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => go('/music-genres')}
                          className="rounded-lg border border-sky-400/30 bg-sky-500/12 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/20"
                        >
                          {g.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
