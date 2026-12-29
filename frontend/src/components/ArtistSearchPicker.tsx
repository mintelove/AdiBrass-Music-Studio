import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Search, UserCheck, X } from 'lucide-react';
import { artistService } from '../services/artistService';
import type { ArtistSearchResult } from '../types/artist';
import { formatETB } from '../utils/money';

interface ArtistSearchPickerProps {
  selectedArtist: ArtistSearchResult | null;
  onSelect: (artist: ArtistSearchResult | null) => void;
  disabled?: boolean;
}

export const ArtistSearchPicker: React.FC<ArtistSearchPickerProps> = ({
  selectedArtist,
  onSelect,
  disabled = false,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ArtistSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (selectedArtist) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setError(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);
      try {
        const items = await artistService.search(trimmed, controller.signal);
        setResults(items);
        setOpen(true);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Unable to search artists right now.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [query, selectedArtist]);

  if (selectedArtist) {
    return (
      <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-4 flex items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-neon shrink-0">
            <UserCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-white truncate">{selectedArtist.fullName}</div>
            <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-zinc-300">
              <span className="font-mono text-emerald-300">{selectedArtist.artistId}</span>
              <span>{selectedArtist.phoneNumber}</span>
              <span className="text-zinc-400">Genre: {selectedArtist.preferredGenre}</span>
            </div>
          </div>
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setQuery('');
              setResults([]);
            }}
            className="studio-btn-ghost px-3 py-2 text-xs shrink-0"
          >
            Change
          </button>
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/80" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => query.trim() && setOpen(true)}
          placeholder="Search registered artist by name, phone, or ADS-ART ID..."
          className="studio-input pl-10 pr-10"
          disabled={disabled}
        />
        {loading ? (
          <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-emerald-400" />
        ) : (
          query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setResults([]);
                setOpen(false);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {open && query.trim() && (
        <div className="absolute left-0 right-0 mt-2 z-30 rounded-2xl border border-emerald-400/30 bg-[#09120f] shadow-glass max-h-72 overflow-y-auto divide-y divide-emerald-500/10">
          {error && <div className="px-4 py-3 text-xs text-rose-300">{error}</div>}
          {!loading && !error && results.length === 0 && (
            <div className="px-4 py-4 text-sm text-zinc-400 text-center">
              No registered artist found matching &ldquo;{query.trim()}&rdquo;.
            </div>
          )}
          {results.map((artist) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => {
                onSelect(artist);
                setOpen(false);
              }}
              className="w-full text-left px-4 py-3 hover:bg-emerald-500/10 transition-colors flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-white truncate">{artist.fullName}</div>
                <div className="mt-0.5 flex flex-wrap gap-x-2.5 text-[11px] text-zinc-400">
                  <span className="font-mono text-emerald-400">{artist.artistId}</span>
                  <span>{artist.phoneNumber}</span>
                  <span>{artist.preferredGenre}</span>
                </div>
              </div>
              <div className="text-right shrink-0 text-[11px]">
                <div className="text-zinc-300">{artist.totalProjects} project(s)</div>
                <div className="text-emerald-300">{formatETB(artist.outstandingBalance)}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
