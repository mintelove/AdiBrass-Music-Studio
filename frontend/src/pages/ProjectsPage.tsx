import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Eye,
  Loader2,
  Music,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { projectService } from '../services/projectService';
import { genreService } from '../services/genreService';
import { ApiError } from '../services/api';
import { PROJECT_STATUSES, type MusicProject, type ProjectStatus } from '../types/project';
import type { MusicGenre } from '../types/genre';
import type { PaginationMeta } from '../types/artist';
import { formatETB } from '../utils/money';
import { usePreferences } from '../contexts/PreferencesContext';

export const ProjectsPage: React.FC = () => {
  const { formatDate } = usePreferences();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab =
    searchParams.get('type') === 'Single'
      ? 'Single'
      : searchParams.get('type') === 'Album'
      ? 'Album'
      : 'All';

  const [projects, setProjects] = useState<MusicProject[]>([]);
  const [genres, setGenres] = useState<MusicGenre[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [genreId, setGenreId] = useState('');
  const [priority, setPriority] = useState<'' | 'Normal' | 'Urgent'>('');
  const [status, setStatus] = useState<ProjectStatus | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [sort, setSort] = useState('newest');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    genreService
      .list()
      .then(setGenres)
      .catch(() => setGenres([]));
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        limit: 12,
        search: searchQuery || undefined,
        genreId: genreId || undefined,
        priority: priority || undefined,
        status: status || undefined,
        fromDate: fromDate || undefined,
        sort,
      };
      const data =
        activeTab === 'Single'
          ? await projectService.listSingles(params)
          : activeTab === 'Album'
          ? await projectService.listAlbums(params)
          : await projectService.list(params);

      setProjects(data.items);
      setPagination(data.pagination);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load music projects.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, page, searchQuery, genreId, priority, status, fromDate, sort]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const setTab = (tab: 'All' | 'Single' | 'Album') => {
    setPage(1);
    if (tab === 'All') {
      setSearchParams({});
    } else {
      setSearchParams({ type: tab });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            {activeTab === 'Single'
              ? 'Single Projects'
              : activeTab === 'Album'
              ? 'Album Projects'
              : 'Music Projects'}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Track Single and Album projects, ETB pricing, remaining balances, and status progress.
          </p>
        </div>

        <Link
          to={
            activeTab === 'Album'
              ? '/projects/new?type=Album'
              : activeTab === 'Single'
              ? '/projects/new?type=Single'
              : '/projects/new'
          }
          className="studio-btn-primary self-start sm:self-center shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Create New Project</span>
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(['All', 'Single', 'Album'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setTab(tab)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold border transition-all min-h-[40px] ${
              activeTab === tab
                ? 'bg-emerald-500/15 text-emerald-neon border-emerald-400/40'
                : 'bg-white/[0.03] text-zinc-400 border-emerald-500/15 hover:text-white'
            }`}
          >
            {tab === 'Single' ? (
              <Music className="h-3.5 w-3.5" />
            ) : (
              <Disc3 className="h-3.5 w-3.5" />
            )}
            <span>{tab === 'All' ? 'All Projects' : `${tab}s`}</span>
          </button>
        ))}
      </div>

      {/* Search & Filters */}
      <GlassCard className="p-4 sm:p-5 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/80" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by project name, ADS-PRJ / ADS-ALB ID, artist, or genre..."
            className="studio-input pl-10 pr-10"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={genreId}
            onChange={(e) => {
              setGenreId(e.target.value);
              setPage(1);
            }}
            className="studio-input text-xs"
            aria-label="Filter by genre"
          >
            <option value="">All Genres</option>
            {genres.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>

          <select
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value as '' | 'Normal' | 'Urgent');
              setPage(1);
            }}
            className="studio-input text-xs"
            aria-label="Filter by priority"
          >
            <option value="">All Priorities</option>
            <option value="Normal">Normal</option>
            <option value="Urgent">Urgent</option>
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ProjectStatus | '');
              setPage(1);
            }}
            className="studio-input text-xs"
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="studio-input text-xs"
            aria-label="Registered from date"
          />

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="studio-input text-xs"
            aria-label="Sort projects"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="priceHigh">Highest Price</option>
            <option value="priceLow">Lowest Price</option>
            <option value="balanceHigh">Highest Balance</option>
            <option value="name">Name (A-Z)</option>
          </select>
        </div>
      </GlassCard>

      {error && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <GlassCard className="overflow-hidden">
        {loading ? (
          <div className="p-12 flex flex-col items-center gap-3 text-zinc-400">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-neon" />
            <span className="text-sm">Loading music projects...</span>
          </div>
        ) : projects.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Disc3 className="mx-auto h-10 w-10 text-emerald-500/40" />
            <h3 className="font-display text-lg font-semibold text-white">No projects found</h3>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              Create a Single or Album project linked to a registered artist to track production
              and ETB balances.
            </p>
            <Link to="/projects/new" className="studio-btn-primary mt-2 inline-flex">
              <Plus className="h-4 w-4" />
              <span>Create First Project</span>
            </Link>
          </div>
        ) : (
          <>
            <div className="hidden xl:block overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-emerald-500/15 bg-black/30 text-[11px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3.5">Project</th>
                    <th className="px-4 py-3.5">Artist</th>
                    <th className="px-4 py-3.5">Type</th>
                    <th className="px-4 py-3.5">Genre</th>
                    <th className="px-4 py-3.5 text-right">Total Price</th>
                    <th className="px-4 py-3.5 text-right">Paid</th>
                    <th className="px-4 py-3.5 text-right">Balance</th>
                    <th className="px-4 py-3.5">Priority</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Registered</th>
                    <th className="px-4 py-3.5 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-500/10">
                  {projects.map((p) => (
                    <tr key={p.id} className="hover:bg-emerald-500/[0.04]">
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/projects/${p.projectId}`}
                          className="font-medium text-white hover:text-emerald-neon block"
                        >
                          {p.projectName}
                        </Link>
                        <span className="font-mono text-[11px] text-emerald-300">
                          {p.projectId}
                        </span>
                        {p.projectType === 'Album' && (
                          <span className="ml-2 text-[10px] text-zinc-500">
                            {p.tracks.length} track(s)
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/artists/${p.artistId}`}
                          className="text-zinc-200 hover:text-emerald-300 block"
                        >
                          {p.artist?.fullName || p.artistId}
                        </Link>
                        <span className="text-[11px] text-zinc-500">
                          {p.artist?.phoneNumber || p.artistId}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge value={p.projectType} />
                      </td>
                      <td className="px-4 py-3.5 text-zinc-300">{p.genreName}</td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums">
                        {formatETB(p.totalProjectPrice)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-emerald-300 whitespace-nowrap tabular-nums">
                        {formatETB(p.totalPaymentsReceived)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-amber-300 whitespace-nowrap tabular-nums">
                        {formatETB(p.remainingBalance)}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge value={p.priority} />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusBadge value={p.status} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-400 whitespace-nowrap">
                        {formatDate((p.registrationDate || p.createdAt).slice(0, 10))}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          to={`/projects/${p.projectId}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:text-emerald-neon hover:bg-emerald-500/10"
                          title="View Project"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile/Tablet Cards */}
            <div className="xl:hidden divide-y divide-emerald-500/10">
              {projects.map((p) => (
                <Link
                  key={p.id}
                  to={`/projects/${p.projectId}`}
                  className="block p-4 space-y-3 hover:bg-emerald-500/[0.03]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{p.projectName}</div>
                      <div className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-zinc-400">
                        <span className="font-mono text-emerald-300">{p.projectId}</span>
                        <span>{p.artist?.fullName || p.artistId}</span>
                        <span>{p.genreName}</span>
                      </div>
                    </div>
                    <StatusBadge value={p.status} />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge value={p.projectType} />
                    <StatusBadge value={p.priority} />
                    {p.projectType === 'Album' && (
                      <span className="rounded-full bg-white/5 border border-emerald-500/15 px-2.5 py-0.5 text-[11px] text-zinc-300">
                        {p.tracks.length} track(s)
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-black/30 border border-emerald-500/10 p-2.5 text-xs">
                    <div>
                      <div className="text-[10px] text-zinc-500 uppercase">Total</div>
                      <div className="font-semibold text-white truncate">
                        {formatETB(p.totalProjectPrice)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500 uppercase">Paid</div>
                      <div className="font-semibold text-emerald-300 truncate">
                        {formatETB(p.totalPaymentsReceived)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-zinc-500 uppercase">Balance</div>
                      <div className="font-semibold text-amber-300 truncate">
                        {formatETB(p.remainingBalance)}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 border-t border-emerald-500/15 bg-black/20 text-xs text-zinc-400">
              <span>
                Showing <strong className="text-zinc-200">{projects.length}</strong> of{' '}
                <strong className="text-zinc-200">{pagination.total}</strong> project(s)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Prev</span>
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="studio-btn-ghost px-3 py-1.5 min-h-[36px] text-xs"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
};
