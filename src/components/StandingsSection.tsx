import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { LeagueOption, StandingEntry } from '../types/football';
import { TeamCrest } from './TeamCrest';

interface StandingsSectionProps {
  leagues: LeagueOption[];
  selectedLeague: string;
  onSelectLeague: (slug: string) => void;
  leagueName: string;
  entries: StandingEntry[];
  loading: boolean;
  error: string | null;
}

export const StandingsSection: React.FC<StandingsSectionProps> = ({
  leagues,
  selectedLeague,
  onSelectLeague,
  leagueName,
  entries,
  loading,
  error,
}) => {
  const [clubQuery, setClubQuery] = useState('');
  const standingLeagues = leagues.filter((l) => l.hasStandings);

  const filteredEntries = useMemo(() => {
    const q = clubQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter((e) => e.teamName.toLowerCase().includes(q));
  }, [entries, clubQuery]);

  const hasNotes = useMemo(() => entries.some((e) => Boolean(e.note)), [entries]);

  return (
    <section id="standings" className="pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            League Standings
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            {leagueName || 'Current competition table'} · Live points & goal difference
          </p>
        </div>

        <div className="relative w-full sm:w-56 shrink-0">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={clubQuery}
            onChange={(e) => setClubQuery(e.target.value)}
            placeholder="Find club..."
            className="h-9 w-full rounded-lg border border-white/10 bg-[#121824] pr-3 pl-9 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 touchline-scroll">
        {standingLeagues.map((lg) => {
          const active = selectedLeague === lg.slug;
          return (
            <button
              key={lg.slug}
              type="button"
              onClick={() => onSelectLeague(lg.slug)}
              className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'border border-white/[0.08] bg-[#121824] text-slate-300 hover:bg-[#182030] hover:text-white'
              }`}
            >
              {lg.shortLabel}
            </button>
          );
        })}
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-white/[0.08] bg-[#121824]">
        {loading && entries.length === 0 ? (
          <div className="divide-y divide-white/[0.06]">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse bg-white/[0.02]" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-slate-400">{error}</div>
        ) : filteredEntries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">
            {entries.length === 0
              ? 'Standings table is not available for this competition yet.'
              : 'No clubs match your search.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#0F141F] text-xs font-medium text-slate-400">
                  <th className="w-9 sm:w-12 px-2 sm:px-4 py-3 text-center">#</th>
                  <th className="px-2 sm:px-4 py-3">Club</th>
                  <th className="w-9 sm:w-12 px-2 sm:px-3 py-3 text-right">P</th>
                  <th className="hidden sm:table-cell w-12 px-3 py-3 text-right">W</th>
                  <th className="hidden sm:table-cell w-12 px-3 py-3 text-right">D</th>
                  <th className="hidden sm:table-cell w-12 px-3 py-3 text-right">L</th>
                  <th className="hidden md:table-cell w-14 px-3 py-3 text-right">GF</th>
                  <th className="hidden md:table-cell w-14 px-3 py-3 text-right">GA</th>
                  <th className="w-11 sm:w-16 px-2 sm:px-3 py-3 text-right">GD</th>
                  <th className="w-12 sm:w-16 px-2 sm:px-4 py-3 text-right font-semibold text-white">Pts</th>
                  {hasNotes && <th className="hidden lg:table-cell px-4 py-3">Qualification</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredEntries.map((row) => {
                  const noteLower = (row.note || '').toLowerCase();
                  const isRelegation = noteLower.includes('relegat');
                  const isChampions = noteLower.includes('champions') || noteLower.includes('round of 16') || noteLower.includes('promotion');

                  return (
                    <tr
                      key={row.teamId}
                      className="h-11 sm:h-10 transition-colors hover:bg-white/[0.03]"
                    >
                      <td
                        className={`px-2 sm:px-4 py-2.5 text-center font-mono text-xs font-semibold tabular-nums ${
                          isChampions
                            ? 'text-emerald-400'
                            : isRelegation
                              ? 'text-rose-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {row.rank}
                      </td>
                      <td className="px-2 sm:px-4 py-2.5 max-w-[140px] sm:max-w-none">
                        <div className="flex items-center gap-2 sm:gap-3">
                          <TeamCrest
                            src={row.logo}
                            name={row.teamName}
                            abbreviation={row.teamShortName}
                            size="sm"
                          />
                          <span className="font-medium text-slate-100 truncate">
                            <span className="sm:hidden">{row.teamShortName}</span>
                            <span className="hidden sm:inline">{row.teamName}</span>
                          </span>
                        </div>
                      </td>
                      <td className="px-2 sm:px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                        {row.played}
                      </td>
                      <td className="hidden sm:table-cell px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                        {row.won}
                      </td>
                      <td className="hidden sm:table-cell px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">
                        {row.drawn}
                      </td>
                      <td className="hidden sm:table-cell px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">
                        {row.lost}
                      </td>
                      <td className="hidden md:table-cell px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">
                        {row.goalsFor}
                      </td>
                      <td className="hidden md:table-cell px-3 py-2.5 text-right font-mono text-slate-400 tabular-nums">
                        {row.goalsAgainst}
                      </td>
                      <td
                        className={`px-2 sm:px-3 py-2.5 text-right font-mono tabular-nums ${
                          row.goalDiff > 0
                            ? 'text-emerald-400'
                            : row.goalDiff < 0
                              ? 'text-rose-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                      </td>
                      <td className="px-2 sm:px-4 py-2.5 text-right font-mono font-bold text-white tabular-nums">
                        {row.points}
                      </td>
                      {hasNotes && (
                        <td
                          className={`hidden lg:table-cell px-4 py-2.5 text-xs truncate max-w-[200px] ${
                            isChampions
                              ? 'text-emerald-400/90'
                              : isRelegation
                                ? 'text-rose-400/90'
                                : 'text-slate-400'
                          }`}
                        >
                          {row.note || ''}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
