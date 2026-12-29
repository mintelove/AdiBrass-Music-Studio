import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PopupLink, usePopupNavigate } from '../components/PopupLink';
import {
  AlertCircle,
  CalendarCheck,
  CalendarPlus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock3,
  CreditCard,
  Edit3,
  Eye,
  Loader2,
  PhoneCall,
  Plus,
  Search,
  Trash2,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { QuickArtistModal } from '../components/QuickArtistModal';
import { ScheduleAppointmentPopup } from '../components/ScheduleAppointmentPopup';
import { DateFilterToolbar, type DateFilterValue } from '../components/DateFilterToolbar';
import { usePreferences } from '../contexts/PreferencesContext';
import { artistService } from '../services/artistService';
import { appointmentService } from '../services/appointmentService';
import { ApiError } from '../services/api';
import type { Artist, ArtistSearchResult, PaginationMeta } from '../types/artist';
import type { Appointment } from '../types/appointment';
import { formatETB } from '../utils/money';
import { cn } from '../utils/cn';

export const ArtistsPage: React.FC = () => {
  const navigate = usePopupNavigate();
  const { t, formatDate } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const viewMode = searchParams.get('view') === 'recent' ? 'recent' : 'directory';

  const [quickOpen, setQuickOpen] = useState(searchParams.get('register') === '1');
  const [schedArtist, setSchedArtist] = useState<Artist | null>(null);
  const [schedExisting, setSchedExisting] = useState<Appointment | null>(null);
  const [schedOpen, setSchedOpen] = useState(false);
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});

  const toggleCardExpanded = (id: string) => {
    setExpandedCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openScheduleForArtist = async (artist: Artist, mode: 'add' | 'reschedule' = 'add') => {
    setSchedArtist(artist);
    setSchedExisting(null);
    if (mode === 'reschedule' && artist.nextAppointment?.appointmentId) {
      try {
        const fullApt = await appointmentService.getById(artist.nextAppointment.appointmentId);
        setSchedExisting(fullApt);
      } catch {
        setSchedExisting(null);
      }
    }
    setSchedOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('register') === '1') {
      setQuickOpen(true);
    }
  }, [searchParams]);

  const [artists, setArtists] = useState<Artist[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilterValue>({
    preset: 'all',
    dateFrom: '',
    dateTo: '',
    dateField: 'any',
    scheduleFilter: '',
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Debounced glowing-red artist search with instant dropdown & race-condition protection
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [instantResults, setInstantResults] = useState<ArtistSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<Artist | null>(null);
  const [deleting, setDeleting] = useState(false);

  const dirReqIdRef = useRef(0);

  const fetchDirectory = useCallback(async () => {
    dirReqIdRef.current += 1;
    const myId = dirReqIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await artistService.list({
        page: viewMode === 'recent' ? 1 : page,
        limit: viewMode === 'recent' ? 12 : limit,
        search: activeSearch || undefined,
        status: statusFilter || undefined,
        dateFrom: dateFilter.dateFrom || undefined,
        dateTo: dateFilter.dateTo || undefined,
        dateField: dateFilter.dateField,
        scheduleFilter: dateFilter.scheduleFilter || undefined,
        sort: 'createdAt',
      });
      if (myId === dirReqIdRef.current) {
        setArtists(data.items);
        setPagination(data.pagination);
      }
    } catch (err) {
      if (myId === dirReqIdRef.current) {
        setError(
          err instanceof ApiError ? err.message : t('artists.loadError')
        );
      }
    } finally {
      if (myId === dirReqIdRef.current) {
        setLoading(false);
      }
    }
  }, [page, limit, activeSearch, statusFilter, viewMode, dateFilter, t]);

  useEffect(() => {
    void fetchDirectory();
  }, [fetchDirectory]);

  useEffect(() => {
    const onAppointmentsUpdated = () => void fetchDirectory();
    window.addEventListener('adibrass:appointments-updated', onAppointmentsUpdated);
    return () => window.removeEventListener('adibrass:appointments-updated', onAppointmentsUpdated);
  }, [fetchDirectory]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      abortRef.current?.abort();
    };
  }, []);

  const searchReqIdRef = useRef(0);
  useEffect(() => {
    const trimmed = searchInput.trim();
    searchReqIdRef.current += 1;
    const mySearchId = searchReqIdRef.current;
    abortRef.current?.abort();
    abortRef.current = null;

    if (!trimmed) {
      setInstantResults([]);
      setSearching(false);
      setActiveSearch('');
      setDropdownOpen(false);
      setPage(1);
      return;
    }

    setInstantResults([]);
    setSearching(true);

    const timer = window.setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      setActiveSearch(trimmed);
      setPage(1);
      try {
        const items = await artistService.search(trimmed, controller.signal);
        if (mySearchId === searchReqIdRef.current && !controller.signal.aborted) {
          setInstantResults(items);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && mySearchId === searchReqIdRef.current) {
          setInstantResults([]);
        }
      } finally {
        if (mySearchId === searchReqIdRef.current && !controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await artistService.remove(deleteTarget.artistId);
      setFeedback(res.message);
      setDeleteTarget(null);
      await fetchDirectory();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('artists.deleteError'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // Real statistics computed directly from loaded database records
  const stats = useMemo(() => {
    let scheduledCount = 0;
    let urgentCount = 0;
    let remainingSum = 0;
    for (const a of artists) {
      if (a.nextAppointment || a.nextScheduledVisit) scheduledCount += 1;
      if (a.latestProject?.priority === 'Urgent') urgentCount += 1;
      remainingSum += Number(a.outstandingBalance || 0);
    }
    return {
      totalMatched: pagination.total,
      scheduledCount,
      urgentCount,
      remainingSum,
    };
  }, [artists, pagination.total]);

  const clearSearch = () => {
    searchReqIdRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    setSearchInput('');
    setActiveSearch('');
    setInstantResults([]);
    setSearching(false);
    setDropdownOpen(false);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* 1. Title, 2. Short Description & 3. Prominent Bold Neon-Green "+ Register New Artist" CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="min-w-0">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white truncate">
            {viewMode === 'recent' ? t('nav.recently-added') : t('nav.artists')}
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-zinc-400">
            {t('artists.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setQuickOpen(true)}
          data-testid="btn-register-new-artist"
          className="cta-register-neon inline-flex items-center justify-center gap-2.5 rounded-2xl px-5 py-3 text-sm font-extrabold tracking-wide min-h-[48px] w-full sm:w-auto shrink-0 cursor-pointer"
        >
          <Plus className="h-5 w-5 stroke-[2.75]" />
          <span>{t('nav.register-artist')}</span>
          <span className="flex items-end gap-[2.5px] h-4 ml-0.5" aria-hidden="true">
            {[45, 90, 60, 100, 50].map((pct, i) => (
              <span
                key={i}
                style={{
                  height: `${Math.round((pct / 100) * 16)}px`,
                  animationDelay: `${i * 0.12}s`,
                  animationDuration: '0.95s',
                }}
                className="eq-bar cta-eq-bar w-[2.5px] rounded-full bg-[#03150a]"
              />
            ))}
          </span>
        </button>
      </div>

      {/* 4. Artist Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => {
            setSearchParams({});
            setPage(1);
          }}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold border transition-all min-h-[40px] shrink-0',
            viewMode === 'directory'
              ? 'bg-emerald-500/18 text-emerald-neon border-emerald-400/45 shadow-[0_0_14px_rgba(0,255,102,0.16)]'
              : 'studio-surface-subtle text-zinc-400 hover:text-white'
          )}
        >
          <Users className="h-3.5 w-3.5" />
          <span>
            {t('artists.tabAll')} ({pagination.total})
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setSearchParams({ view: 'recent' });
            setPage(1);
          }}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold border transition-all min-h-[40px] shrink-0',
            viewMode === 'recent'
              ? 'bg-emerald-500/18 text-emerald-neon border-emerald-400/45 shadow-[0_0_14px_rgba(0,255,102,0.16)]'
              : 'studio-surface-subtle text-zinc-400 hover:text-white'
          )}
        >
          <Clock3 className="h-3.5 w-3.5" />
          <span>{t('artists.tabRecent')}</span>
        </button>
      </div>

      {/* 5. Compact, Well-Organized Date & Schedule Filter Panel */}
      <DateFilterToolbar
        value={dateFilter}
        onChange={(next) => {
          setDateFilter(next);
          setPage(1);
        }}
        totalCount={pagination.total}
      />

      {/* 6. Glowing Red Professional Artist Search Bar + Compact Status / Page Size */}
      <div className="flex flex-col md:flex-row gap-2.5 items-stretch md:items-center">
        <div ref={searchBoxRef} className="relative flex-1 min-w-0">
          <div className="global-search-shell flex items-center px-3 min-h-[46px]">
            <Search className="h-4 w-4 text-rose-400 shrink-0 mr-2.5" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setDropdownOpen(true);
              }}
              onFocus={() => searchInput.trim() && setDropdownOpen(true)}
              placeholder={t('artists.searchPlaceholder')}
              className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none py-2"
              aria-label={t('artists.searchPlaceholder')}
              data-testid="artists-search-input"
            />
            <span className="flex items-end gap-[2px] h-3.5 mr-2 shrink-0" aria-hidden="true">
              {[40, 85, 55, 100].map((pct, i) => (
                <span
                  key={i}
                  style={{
                    height: `${Math.round((pct / 100) * 14)}px`,
                    animationDelay: `${i * 0.14}s`,
                  }}
                  className="eq-bar w-[2px] rounded-full dash-eq-red"
                />
              ))}
            </span>
            {searching ? (
              <Loader2 className="h-4 w-4 animate-spin text-rose-400 shrink-0" />
            ) : (
              searchInput && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white shrink-0"
                  aria-label={t('common.clear')}
                >
                  <X className="h-4 w-4" />
                </button>
              )
            )}
            <span className="global-search-line" aria-hidden="true" />
          </div>

          {/* Instant Floating Search Dropdown */}
          {dropdownOpen && searchInput.trim() && (
            <div className="absolute left-0 right-0 mt-2 z-30 rounded-2xl border border-rose-500/40 bg-[#0d0b10]/96 backdrop-blur-xl shadow-glass max-h-80 overflow-y-auto divide-y divide-white/10">
              {searching && instantResults.length === 0 && (
                <div className="px-4 py-4 text-sm text-zinc-400 flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
                  <span>{t('artists.searching')}</span>
                </div>
              )}
              {!searching && instantResults.length === 0 && (
                <div className="px-4 py-4 text-sm text-zinc-400 text-center">
                  {t('artists.noSearchMatch')} &ldquo;{searchInput.trim()}&rdquo;
                </div>
              )}
              {instantResults.map((result) => (
                <button
                  key={result.id}
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    navigate(`/artists/${result.artistId}`);
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-rose-500/12 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-white truncate">
                      {result.fullName}
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-x-2.5 text-xs text-zinc-400">
                      <span className="font-mono text-rose-300">{result.artistId}</span>
                      <span>{result.phoneNumber}</span>
                      <span>{result.preferredGenre}</span>
                    </div>
                  </div>
                  <div className="text-right text-xs shrink-0">
                    <div className="text-zinc-300">
                      {result.totalProjects} {t('artists.projectsShort')}
                    </div>
                    <div className="text-emerald-300 font-semibold tabular-nums">
                      {formatETB(result.outstandingBalance)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-2 shrink-0">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="studio-input flex-1 md:w-40 min-h-[46px] text-xs sm:text-sm"
            aria-label={t('common.status')}
          >
            <option value="">{t('artists.allStatuses')}</option>
            <option value="Active">{t('artists.statusActive')}</option>
            <option value="Inactive">{t('artists.statusInactive')}</option>
            <option value="Archived">{t('artists.statusArchived')}</option>
          </select>

          {viewMode === 'directory' && (
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
              className="studio-input w-28 sm:w-32 min-h-[46px] text-xs sm:text-sm"
              aria-label={t('artists.pageSize')}
            >
              <option value={10}>10 / {t('artists.perPage')}</option>
              <option value={20}>20 / {t('artists.perPage')}</option>
              <option value={50}>50 / {t('artists.perPage')}</option>
            </select>
          )}
        </div>
      </div>

      {/* 7. Compact Artist Statistics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="glass-panel rounded-2xl p-3.5 border border-[#00FF66]/30 studio-card-emerald flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 truncate">
              {t('artists.statTotal')}
            </div>
            <div className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums mt-0.5">
              {stats.totalMatched}
            </div>
          </div>
          <span className="h-9 w-9 rounded-xl border dash-icon-green flex items-center justify-center shrink-0">
            <Users className="h-4 w-4" />
          </span>
        </div>

        <div className="glass-panel rounded-2xl p-3.5 border border-cyan-400/30 studio-card-cyan flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 truncate">
              {t('artists.statScheduled')}
            </div>
            <div className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums mt-0.5">
              {stats.scheduledCount}
            </div>
          </div>
          <span className="h-9 w-9 rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-300 flex items-center justify-center shrink-0">
            <CalendarCheck className="h-4 w-4" />
          </span>
        </div>

        <div className="glass-panel rounded-2xl p-3.5 border border-rose-500/35 studio-card-rose flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 truncate">
              {t('artists.statUrgent')}
            </div>
            <div className="font-display text-xl sm:text-2xl font-bold text-white tabular-nums mt-0.5">
              {stats.urgentCount}
            </div>
          </div>
          <span className="h-9 w-9 rounded-xl border dash-icon-red flex items-center justify-center shrink-0">
            <Zap className="h-4 w-4" />
          </span>
        </div>

        <div className="glass-panel rounded-2xl p-3.5 border border-amber-400/35 studio-card-amber flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 truncate">
              {t('artists.statBalancePage')}
            </div>
            <div className="font-display text-base sm:text-xl font-bold text-amber-300 tabular-nums mt-0.5 truncate">
              {formatETB(stats.remainingSum)}
            </div>
          </div>
          <span className="h-9 w-9 rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300 flex items-center justify-center shrink-0">
            <Wallet className="h-4 w-4" />
          </span>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#00FF66]/45 bg-[#003B20]/55 px-4 py-3 text-xs sm:text-sm text-[#b7ffcf] flex items-center justify-between gap-3">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[#00FF66]">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs sm:text-sm text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* 8. Artist List: Clean 12-Column Desktop Table + Compact Expandable Mobile Cards */}
      <GlassCard className="overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center gap-3 text-zinc-400">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
            <span className="text-sm">{t('artists.loading')}</span>
          </div>
        ) : artists.length === 0 ? (
          <div className="p-10 sm:p-12 text-center space-y-3">
            <Users className="mx-auto h-10 w-10 text-emerald-500/45" />
            <h3 className="font-display text-lg font-bold text-white">
              {activeSearch ? t('artists.emptySearchTitle') : t('artists.emptyTitle')}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto">
              {activeSearch
                ? `${t('artists.emptySearchDesc')} "${activeSearch}".`
                : t('artists.emptyDesc')}
            </p>
            {!activeSearch && (
              <button
                type="button"
                onClick={() => setQuickOpen(true)}
                className="cta-register-neon mt-2 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold"
              >
                <Plus className="h-4 w-4" />
                <span>{t('artists.registerFirst')}</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Clean 12-Column Table */}
            <div className="hidden xl:block overflow-x-auto">
              <table className="w-full text-[13px] text-left">
                <thead className="border-b border-emerald-500/15 bg-black/30 text-[10px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-3 py-3 font-semibold">{t('artists.colName')}</th>
                    <th className="px-2.5 py-3 font-semibold">{t('common.phone')}</th>
                    <th className="px-2.5 py-3 font-semibold">{t('common.genre')}</th>
                    <th className="px-2.5 py-3 font-semibold">{t('artists.colType')}</th>
                    <th className="px-2.5 py-3 font-semibold whitespace-nowrap">{t('artists.colRegistered')}</th>
                    <th className="px-2.5 py-3 font-semibold whitespace-nowrap">{t('artists.colFirstSchedule')}</th>
                    <th className="px-2.5 py-3 font-semibold whitespace-nowrap">{t('artists.colNextSchedule')}</th>
                    <th className="px-2.5 py-3 font-semibold text-right whitespace-nowrap">{t('artists.colAgreed')}</th>
                    <th className="px-2.5 py-3 font-semibold text-right whitespace-nowrap">{t('artists.colReceived')}</th>
                    <th className="px-2.5 py-3 font-semibold text-right whitespace-nowrap">{t('artists.colBalance')}</th>
                    <th className="px-2.5 py-3 font-semibold">{t('artists.colApptStatus')}</th>
                    <th className="px-3 py-3 font-semibold text-right">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-500/10">
                  {artists.map((artist) => {
                    const lp = artist.latestProject;
                    const firstSchedStr = artist.firstScheduleDate || null;
                    const nextSchedStr = artist.nextScheduledVisit || null;
                    const telHref = `tel:${artist.phoneNumber.replace(/\s+/g, '')}`;
                    const hasAppt = Boolean(artist.nextAppointment?.appointmentId);
                    const isUrgent = lp?.priority === 'Urgent';
                    return (
                      <tr
                        key={artist.id}
                        className="hover:bg-emerald-500/[0.04] transition-colors"
                      >
                        <td className="px-3 py-3 max-w-[170px]">
                          <PopupLink
                            to={`/artists/${artist.artistId}`}
                            className="font-semibold text-white hover:text-emerald-neon block truncate"
                          >
                            {artist.fullName}
                          </PopupLink>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] text-zinc-500">
                              {artist.artistId}
                            </span>
                            {isUrgent && (
                              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#FF3B30] shadow-[0_0_6px_#FF3B30]" title="Urgent" />
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 py-3 text-zinc-300 font-mono text-[11px] whitespace-nowrap">
                          {artist.phoneNumber}
                        </td>
                        <td className="px-2.5 py-3 text-zinc-300 text-xs max-w-[110px] truncate">
                          {artist.preferredGenre}
                        </td>
                        <td className="px-2.5 py-3 whitespace-nowrap">
                          {lp ? (
                            <StatusBadge value={lp.projectType} />
                          ) : (
                            <span className="text-xs text-zinc-500">—</span>
                          )}
                        </td>
                        <td className="px-2.5 py-3 text-[11px] text-zinc-400 whitespace-nowrap">
                          {formatDate(artist.createdAt.slice(0, 10))}
                        </td>
                        <td className="px-2.5 py-3 text-[11px] text-zinc-300 whitespace-nowrap">
                          {firstSchedStr ? (
                            formatDate(firstSchedStr)
                          ) : (
                            <span className="text-zinc-500">—</span>
                          )}
                        </td>
                        <td className="px-2.5 py-3 text-[11px] text-cyan-300 font-medium whitespace-nowrap">
                          {nextSchedStr ? (
                            formatDate(nextSchedStr)
                          ) : (
                            <span className="text-zinc-500">{t('artists.notScheduled')}</span>
                          )}
                        </td>
                        <td className="px-2.5 py-3 text-right text-zinc-200 text-xs whitespace-nowrap tabular-nums">
                          {formatETB(artist.totalProjectValue)}
                        </td>
                        <td className="px-2.5 py-3 text-right text-emerald-300 text-xs whitespace-nowrap tabular-nums">
                          {formatETB(artist.totalAmountPaid)}
                        </td>
                        <td
                          className={cn(
                            'px-2.5 py-3 text-right text-xs whitespace-nowrap tabular-nums font-semibold',
                            artist.outstandingBalance > 0 ? 'text-amber-300' : 'text-emerald-400'
                          )}
                        >
                          {formatETB(artist.outstandingBalance)}
                        </td>
                        <td className="px-2.5 py-3 whitespace-nowrap">
                          <StatusBadge
                            value={
                              artist.nextAppointment?.appointmentStatus ||
                              lp?.status ||
                              artist.status
                            }
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-0.5">
                            <PopupLink
                              to={`/artists/${artist.artistId}`}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-emerald-neon hover:bg-emerald-500/12"
                              title={t('artists.viewProfile')}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </PopupLink>
                            <a
                              href={telHref}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-emerald-neon hover:bg-emerald-500/12"
                              title={t('artists.callBtn')}
                            >
                              <PhoneCall className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => void openScheduleForArtist(artist, 'add')}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-cyan-300 hover:bg-cyan-500/12"
                              title={t('schedule.addSchedule')}
                            >
                              <CalendarPlus className="h-3.5 w-3.5" />
                            </button>
                            {hasAppt && (
                              <button
                                type="button"
                                onClick={() => void openScheduleForArtist(artist, 'reschedule')}
                                className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-amber-300 hover:bg-amber-500/12"
                                title={t('schedule.rescheduleBtn')}
                              >
                                <Clock3 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <PopupLink
                              to={`/payments?artistId=${artist.artistId}`}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-emerald-300 hover:bg-emerald-500/12"
                              title={t('artists.viewPaymentDetails')}
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                            </PopupLink>
                            <PopupLink
                              to={`/artists/${artist.artistId}/edit`}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10"
                              title={t('common.edit')}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </PopupLink>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(artist)}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-400 hover:bg-rose-500/12"
                              title={t('common.delete')}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Compact Cards with Expandable Details */}
            <div className="xl:hidden divide-y divide-emerald-500/10">
              {artists.map((artist) => {
                const lp = artist.latestProject;
                const firstSchedStr = artist.firstScheduleDate || null;
                const nextSchedStr = artist.nextScheduledVisit || null;
                const telHref = `tel:${artist.phoneNumber.replace(/\s+/g, '')}`;
                const isExpanded = Boolean(expandedCards[artist.id]);
                const hasAppt = Boolean(artist.nextAppointment?.appointmentId);

                return (
                  <div key={artist.id} className="p-3.5 sm:p-4 space-y-2.5">
                    {/* Compact Always-Visible Summary */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <PopupLink
                            to={`/artists/${artist.artistId}`}
                            className="font-bold text-base text-white hover:text-emerald-neon truncate"
                          >
                            {artist.fullName}
                          </PopupLink>
                          {lp?.priority === 'Urgent' && (
                            <span className="h-2 w-2 rounded-full bg-[#FF3B30] shadow-[0_0_8px_#FF3B30] shrink-0" />
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                          <span className="font-mono text-zinc-300">{artist.phoneNumber}</span>
                          <span>•</span>
                          <span>{artist.preferredGenre}</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-[10px] uppercase text-zinc-500">
                          {t('artists.colBalance')}
                        </div>
                        <div
                          className={cn(
                            'text-sm font-bold tabular-nums',
                            artist.outstandingBalance > 0 ? 'text-amber-300' : 'text-emerald-400'
                          )}
                        >
                          {formatETB(artist.outstandingBalance)}
                        </div>
                      </div>
                    </div>

                    {/* Key Status & Next Scheduled Date Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge
                          value={
                            artist.nextAppointment?.appointmentStatus ||
                            lp?.status ||
                            artist.status
                          }
                        />
                        {lp && <StatusBadge value={lp.projectType} />}
                      </div>

                      <span className="text-[11px] text-cyan-300 font-medium">
                        {nextSchedStr
                          ? formatDate(nextSchedStr)
                          : t('artists.notScheduled')}
                      </span>
                    </div>

                    {/* Expandable Full Details */}
                    {isExpanded && (
                      <div className="grid grid-cols-2 gap-2 studio-surface-subtle rounded-xl border p-3 text-[11px]">
                        <div>
                          <div className="text-[10px] text-zinc-500 uppercase">
                            {t('artists.colRegistered')}
                          </div>
                          <div className="text-zinc-200 font-medium">
                            {formatDate(artist.createdAt.slice(0, 10))}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-zinc-500 uppercase">
                            {t('artists.colFirstSchedule')}
                          </div>
                          <div className="text-zinc-200 font-medium">
                            {firstSchedStr ? formatDate(firstSchedStr) : '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-zinc-500 uppercase">
                            {t('artists.colAgreed')}
                          </div>
                          <div className="text-zinc-200 font-semibold tabular-nums">
                            {formatETB(artist.totalProjectValue)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-zinc-500 uppercase">
                            {t('artists.colReceived')}
                          </div>
                          <div className="text-emerald-300 font-semibold tabular-nums">
                            {formatETB(artist.totalAmountPaid)}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Touch-Friendly Primary Actions Row */}
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                      <PopupLink
                        to={`/artists/${artist.artistId}`}
                        className="studio-btn-ghost py-2 px-1.5 text-[11px] min-h-[38px]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span className="truncate">{t('common.view')}</span>
                      </PopupLink>
                      <a
                        href={telHref}
                        className="studio-btn-ghost py-2 px-1.5 text-[11px] min-h-[38px]"
                      >
                        <PhoneCall className="h-3.5 w-3.5 text-emerald-neon" />
                        <span className="truncate">{t('artists.callBtn')}</span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          void openScheduleForArtist(artist, hasAppt ? 'reschedule' : 'add')
                        }
                        className="studio-btn-ghost py-2 px-1.5 text-[11px] min-h-[38px]"
                      >
                        <CalendarPlus className="h-3.5 w-3.5 text-cyan-300" />
                        <span className="truncate">
                          {hasAppt ? t('workflow.reschedule') : t('schedule.addSchedule')}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCardExpanded(artist.id)}
                        className="studio-btn-ghost py-2 px-1.5 text-[11px] min-h-[38px]"
                        aria-expanded={isExpanded}
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        <span className="truncate">
                          {isExpanded ? t('artists.lessDetails') : t('artists.moreDetails')}
                        </span>
                      </button>
                      <PopupLink
                        to={`/payments?artistId=${artist.artistId}`}
                        className="studio-btn-ghost py-2 px-1.5 text-[11px] min-h-[38px] col-span-2 sm:col-span-1"
                      >
                        <CreditCard className="h-3.5 w-3.5 text-amber-300" />
                        <span className="truncate">{t('artists.payBtn')}</span>
                      </PopupLink>
                      <div className="flex gap-1 col-span-2 sm:col-span-1">
                        <PopupLink
                          to={`/artists/${artist.artistId}/edit`}
                          className="studio-btn-ghost flex-1 py-2 px-1.5 text-[11px] min-h-[38px]"
                          aria-label={t('common.edit')}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </PopupLink>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(artist)}
                          className="flex-1 rounded-xl flex items-center justify-center border border-rose-500/25 bg-rose-500/10 text-rose-300 min-h-[38px]"
                          aria-label={t('common.delete')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination Footer */}
            {viewMode === 'directory' && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-t border-emerald-500/15 bg-black/20 text-xs text-zinc-400">
                <span>
                  {t('artists.showing')}{' '}
                  <strong className="text-zinc-200">{artists.length}</strong> /{' '}
                  <strong className="text-zinc-200">{pagination.total}</strong> •{' '}
                  {t('artists.pageLabel')}{' '}
                  <strong className="text-zinc-200">{pagination.page}</strong> /{' '}
                  <strong className="text-zinc-200">{pagination.totalPages}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>{t('common.previous')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                  >
                    <span>{t('common.next')}</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </GlassCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t('artists.deleteConfirmTitle')}
        description={
          deleteTarget
            ? `${t('artists.deleteConfirmDesc')} (${deleteTarget.fullName} — ${deleteTarget.artistId})`
            : ''
        }
        warning={
          deleteTarget && deleteTarget.totalProjects > 0
            ? t('artists.deleteArchiveWarning')
            : undefined
        }
        confirmLabel={t('common.delete')}
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <QuickArtistModal
        open={quickOpen}
        onClose={() => {
          setQuickOpen(false);
          if (searchParams.get('register') === '1') {
            const next = new URLSearchParams(searchParams);
            next.delete('register');
            setSearchParams(next, { replace: true });
          }
        }}
        onSuccess={(msg) => {
          setFeedback(msg);
          void fetchDirectory();
        }}
      />

      {schedArtist && (
        <ScheduleAppointmentPopup
          open={schedOpen}
          artistId={schedArtist.artistId}
          artistName={schedArtist.fullName}
          existingAppointment={schedExisting}
          onClose={() => {
            setSchedOpen(false);
            setSchedArtist(null);
            setSchedExisting(null);
          }}
          onSaved={(_apt, msg) => {
            setFeedback(msg);
            void fetchDirectory();
          }}
        />
      )}
    </div>
  );
};
