import React, { useMemo, useState } from 'react';
import { LayoutGrid, LayoutList, RefreshCw, Search, Star } from 'lucide-react';
import type { FootballMatch, LeagueOption } from '../types/football';
import { TeamCrest } from './TeamCrest';

interface MatchListSectionProps {
  leagues: LeagueOption[];
  selectedLeague: string;
  onSelectLeague: (slug: string) => void;
  selectedDateOffset: number;
  onSelectDateOffset: (offset: number) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  matches: FootballMatch[];
  loading: boolean;
  error: string | null;
  selectedMatchId: string | null;
  favoriteTeamIds: string[];
  onToggleFavoriteTeam: (teamId: string) => void;
  onSelectMatch: (match: FootballMatch) => void;
  onRefresh: () => void;
}

type StatusFilter = 'all' | 'in' | 'pre' | 'post';
type ViewMode = 'table' | 'cards';

export const MatchListSection: React.FC<MatchListSectionProps> = ({
  leagues,
  selectedLeague,
  onSelectLeague,
  selectedDateOffset,
  onSelectDateOffset,
  searchQuery,
  onSearchChange,
  matches,
  loading,
  error,
  selectedMatchId,
  favoriteTeamIds,
  onToggleFavoriteTeam,
  onSelectMatch,
  onRefresh,
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const favTeamSet = useMemo(() => new Set(favoriteTeamIds), [favoriteTeamIds]);

  const counts = useMemo(() => {
    let live = 0;
    let pre = 0;
    let post = 0;
    for (const m of matches) {
      if (m.state === 'in') live++;
      else if (m.state === 'pre') pre++;
      else post++;
    }
    return { all: matches.length, in: live, pre, post };
  }, [matches]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = matches.filter((m) => {
      if (statusFilter !== 'all' && m.state !== statusFilter) return false;
      if (q) {
        return (
          m.home.name.toLowerCase().includes(q) ||
          m.away.name.toLowerCase().includes(q) ||
          m.leagueName.toLowerCase().includes(q)
        );
      }
      return true;
    });

    // Float matches featuring followed clubs to the top within the same status group
    return [...list].sort((a, b) => {
      const aFav = favTeamSet.has(a.home.id) || favTeamSet.has(a.away.id) ? 0 : 1;
      const bFav = favTeamSet.has(b.home.id) || favTeamSet.has(b.away.id) ? 0 : 1;
      return aFav - bFav;
    });
  }, [matches, statusFilter, searchQuery, favTeamSet]);

  return (
    <section id="matches" className="pb-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Live Scores & Fixtures
          </h1>
          <p className="mt-1 text-sm text-slate-400 tabular-nums">
            {counts.in > 0
              ? `${counts.in} matches live right now · Select any fixture for tactical lineups & commentary`
              : `${filteredMatches.length} fixtures · Select any match for stats, lineups & commentary`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status Filter Segmented Control */}
          <div className="flex items-center rounded-lg border border-white/10 bg-[#121824] p-1">
            {(
              [
                { id: 'all', label: `All (${counts.all})` },
                { id: 'in', label: `Live (${counts.in})` },
                { id: 'pre', label: `Upcoming (${counts.pre})` },
                { id: 'post', label: `Results (${counts.post})` },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  statusFilter === st.id
                    ? 'bg-[#1D273B] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* Date Selector Segmented Control */}
          <div className="flex items-center rounded-lg border border-white/10 bg-[#121824] p-1">
            {[
              { offset: -1, label: 'Yesterday' },
              { offset: 0, label: 'Today' },
              { offset: 1, label: 'Tomorrow' },
            ].map((d) => (
              <button
                key={d.offset}
                type="button"
                onClick={() => onSelectDateOffset(d.offset)}
                className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedDateOffset === d.offset
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          {/* View Mode Switcher: Table | Cards (Tablet & PC) */}
          <div className="hidden md:flex items-center rounded-lg border border-white/10 bg-[#121824] p-1">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[#1D273B] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Cards view"
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-[#1D273B] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Cards</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh scores"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121824] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1B2436] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* League Filter & Search Toolbar */}
      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 touchline-scroll">
          {leagues.map((lg) => {
            const active = selectedLeague === lg.slug;
            return (
              <button
                key={lg.slug}
                type="button"
                onClick={() => onSelectLeague(lg.slug)}
                className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#0B0F17] font-semibold'
                    : 'border border-white/[0.08] bg-[#121824] text-slate-300 hover:bg-[#182030] hover:text-white'
                }`}
              >
                {lg.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-64 shrink-0">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter team or league..."
            className="h-10 w-full rounded-lg border border-white/10 bg-[#121824] pr-3 pl-9 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Matches Display: Loading / Error / Empty / Table or Cards */}
      {loading && matches.length === 0 ? (
        <div className="mt-5 space-y-2 rounded-xl border border-white/[0.08] bg-[#121824] p-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-md bg-white/[0.03]" />
          ))}
        </div>
      ) : error ? (
        <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#121824] p-8 text-center">
          <p className="text-sm text-rose-400">{error}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            Try Again
          </button>
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#121824] p-10 text-center">
          <p className="text-sm font-medium text-slate-300">
            No matches found for this filter.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try switching status, choosing All Leagues, or another matchday.
          </p>
        </div>
      ) : (
        <>
          {/* Tablet & PC Fixtures Table */}
          {viewMode === 'table' && (
            <div className="mt-5 hidden md:block overflow-hidden rounded-xl border border-white/[0.08] bg-[#121824]">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-[#0F141F] text-xs font-medium text-slate-400">
                      <th className="w-28 px-4 py-3">Status</th>
                      <th className="px-3 py-3">Competition</th>
                      <th className="px-3 py-3 text-right">Home</th>
                      <th className="w-24 px-3 py-3 text-center">Score</th>
                      <th className="px-3 py-3">Away</th>
                      <th className="hidden lg:table-cell px-3 py-3">TV / Venue</th>
                      <th className="w-36 px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredMatches.map((m) => {
                      const isSelected = m.id === selectedMatchId;
                      const isLive = m.state === 'in';
                      const isPre = m.state === 'pre';
                      const isFollowed = favTeamSet.has(m.home.id) || favTeamSet.has(m.away.id);
                      const kickoffTime = new Date(m.date).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      const broadcasterText = m.broadcasts[0]?.names?.[0];

                      return (
                        <tr
                          key={m.id}
                          className={`transition-colors ${
                            isSelected ? 'bg-emerald-500/[0.08]' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`font-mono text-xs font-semibold tabular-nums ${
                                isLive
                                  ? 'text-emerald-400'
                                  : isPre
                                    ? 'text-slate-300'
                                    : 'text-slate-400'
                              }`}
                            >
                              {isLive
                                ? `LIVE ${m.clock || m.shortDetail}`
                                : isPre
                                  ? kickoffTime
                                  : m.shortDetail || 'FT'}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-400 max-w-[180px] truncate">
                            {m.leagueName}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-end gap-2.5">
                              <span
                                className={`truncate text-right font-medium ${
                                  m.home.winner ? 'text-white font-semibold' : 'text-slate-200'
                                }`}
                              >
                                {m.home.shortName}
                              </span>
                              <TeamCrest
                                src={m.home.logo}
                                name={m.home.name}
                                abbreviation={m.home.abbreviation}
                                size="sm"
                              />
                            </div>
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-sm font-bold text-white tabular-nums whitespace-nowrap">
                            {isPre ? 'vs' : `${m.home.score} - ${m.away.score}`}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2.5">
                              <TeamCrest
                                src={m.away.logo}
                                name={m.away.name}
                                abbreviation={m.away.abbreviation}
                                size="sm"
                              />
                              <span
                                className={`truncate font-medium ${
                                  m.away.winner ? 'text-white font-semibold' : 'text-slate-200'
                                }`}
                              >
                                {m.away.shortName}
                              </span>
                            </div>
                          </td>
                          <td className="hidden lg:table-cell px-3 py-3 text-xs text-slate-500 max-w-[180px] truncate">
                            {broadcasterText ? `TV: ${broadcasterText}` : m.venue || '—'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => onToggleFavoriteTeam(m.home.id)}
                                aria-label={isFollowed ? 'Unfollow match clubs' : `Follow ${m.home.shortName}`}
                                title={isFollowed ? 'Followed club' : `Pin ${m.home.shortName} matches`}
                                className={`flex h-9 w-9 items-center justify-center rounded-md border border-white/10 transition-colors cursor-pointer ${
                                  isFollowed
                                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                                    : 'bg-[#182030] text-slate-500 hover:text-slate-200'
                                }`}
                              >
                                <Star className={`h-3.5 w-3.5 ${isFollowed ? 'fill-current' : ''}`} />
                              </button>

                              <button
                                type="button"
                                onClick={() => onSelectMatch(m)}
                                className={`h-9 rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                  isSelected
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : 'border border-white/10 bg-[#182030] text-slate-200 hover:bg-[#222C42]'
                                }`}
                              >
                                {isSelected ? 'Viewing' : 'Details'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Responsive Cards (Always shown on Phone < md, or when Cards selected on Tablet/PC) */}
          <div
            className={`mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3 ${
              viewMode === 'table' ? 'md:hidden' : ''
            }`}
          >
          {filteredMatches.map((m) => {
            const isSelected = m.id === selectedMatchId;
            const isLive = m.state === 'in';
            const isPre = m.state === 'pre';
            const isFollowed = favTeamSet.has(m.home.id) || favTeamSet.has(m.away.id);
            const kickoffTime = new Date(m.date).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            const broadcasterText = m.broadcasts[0]?.names?.[0];

            return (
              <div
                key={m.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-emerald-500/60 bg-emerald-500/[0.07]'
                    : 'border-white/[0.08] bg-[#121824] hover:border-white/20 hover:bg-[#161E2D]'
                }`}
              >
                {/* Unboxed 1-line metadata kicker */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-slate-400">{m.leagueName}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        isLive
                          ? 'text-emerald-400'
                          : isPre
                            ? 'text-slate-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {isLive
                        ? `LIVE ${m.clock || m.shortDetail}`
                        : isPre
                          ? kickoffTime
                          : m.shortDetail || 'FT'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteTeam(m.home.id)}
                      aria-label={isFollowed ? 'Unfollow match clubs' : `Follow ${m.home.shortName}`}
                      title={isFollowed ? 'Followed club' : `Pin ${m.home.shortName} matches`}
                      className={`flex h-6 w-6 items-center justify-center rounded transition-colors cursor-pointer ${
                        isFollowed
                          ? 'text-amber-400'
                          : 'text-slate-600 hover:text-slate-300'
                      }`}
                    >
                      <Star className={`h-3.5 w-3.5 ${isFollowed ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Clickable Match Teams & Scores */}
                <button
                  type="button"
                  onClick={() => onSelectMatch(m)}
                  className="mt-3 text-left cursor-pointer focus-visible:outline-none"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <TeamCrest
                          src={m.home.logo}
                          name={m.home.name}
                          abbreviation={m.home.abbreviation}
                          size="sm"
                        />
                        <span
                          className={`truncate text-sm font-medium ${
                            m.home.winner ? 'text-white font-semibold' : 'text-slate-200'
                          }`}
                        >
                          {m.home.shortName}
                        </span>
                      </div>
                      <span className="font-mono text-base font-bold text-white tabular-nums">
                        {isPre ? '-' : m.home.score}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <TeamCrest
                          src={m.away.logo}
                          name={m.away.name}
                          abbreviation={m.away.abbreviation}
                          size="sm"
                        />
                        <span
                          className={`truncate text-sm font-medium ${
                            m.away.winner ? 'text-white font-semibold' : 'text-slate-200'
                          }`}
                        >
                          {m.away.shortName}
                        </span>
                      </div>
                      <span className="font-mono text-base font-bold text-white tabular-nums">
                        {isPre ? '-' : m.away.score}
                      </span>
                    </div>
                  </div>

                  {/* Quiet Footer Line */}
                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-xs text-slate-500">
                    <span className="truncate">
                      {broadcasterText ? `TV: ${broadcasterText}` : m.venue || 'Match Center'}
                    </span>
                    <span className="shrink-0 font-medium text-emerald-400">
                      {isSelected ? 'Viewing' : 'Match Center'}
                    </span>
                  </div>
                </button>
              </div>
            );
          })}
          </div>
        </>
      )}
    </section>
  );
};

