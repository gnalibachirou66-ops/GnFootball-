import React, { useMemo, useState } from 'react';
import { X, Tv, MapPin, Users } from 'lucide-react';
import type { MatchCenterDetail, MatchKeyEvent, TeamRoster } from '../types/football';
import { TeamCrest } from './TeamCrest';

interface MatchCenterPanelProps {
  detail: MatchCenterDetail | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onWatchChannelSuggest?: () => void;
}

function parseMinute(clock: string): number {
  const match = clock.match(/(\d+)/);
  if (!match) return 0;
  return Math.min(95, Math.max(1, parseInt(match[1], 10)));
}

function parseFormationRows(formation: string, totalStarters: number): number[] {
  const nums = formation
    .split('-')
    .map((n) => parseInt(n.trim(), 10))
    .filter((n) => !Number.isNaN(n) && n > 0);
  if (nums.length >= 2 && nums.reduce((a, b) => a + b, 0) === 10 && totalStarters >= 11) {
    return [1, ...nums];
  }
  return [1, 4, 4, 2];
}

const TacticalPitch: React.FC<{
  rosters: TeamRoster[];
  homeName: string;
  awayName: string;
}> = ({ rosters, homeName, awayName }) => {
  if (rosters.length < 2) return null;

  const homeRoster = rosters[0];
  const awayRoster = rosters[1];
  const homeStarters = homeRoster.players.filter((p) => p.starter).slice(0, 11);
  const awayStarters = awayRoster.players.filter((p) => p.starter).slice(0, 11);

  if (homeStarters.length < 11 || awayStarters.length < 11) return null;

  const homeRows = parseFormationRows(homeRoster.formation, homeStarters.length);
  const awayRows = parseFormationRows(awayRoster.formation, awayStarters.length);

  const layoutSide = (
    players: typeof homeStarters,
    rows: number[],
    isHome: boolean
  ) => {
    const nodes: { x: number; y: number; jersey: string; name: string }[] = [];
    let cursor = 0;
    const xMin = isHome ? 6 : 94;
    const xMax = isHome ? 45 : 55;

    rows.forEach((count, rowIdx) => {
      const t = rows.length > 1 ? rowIdx / (rows.length - 1) : 0;
      const x = xMin + (xMax - xMin) * t;
      for (let i = 0; i < count && cursor < players.length; i++) {
        const player = players[cursor++];
        const y = ((i + 1) / (count + 1)) * 100;
        const shortLast = player.name.split(' ').slice(-1)[0] || player.name;
        nodes.push({ x, y, jersey: player.jersey || '-', name: shortLast });
      }
    });
    return nodes;
  };

  const homeNodes = layoutSide(homeStarters, homeRows, true);
  const awayNodes = layoutSide(awayStarters, awayRows, false);

  return (
    <div className="mb-6">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          <strong className="text-emerald-400">{homeName}</strong> ({homeRoster.formation || 'XI'})
        </span>
        <span>Tactical Formation View</span>
        <span>
          <strong className="text-sky-400">{awayName}</strong> ({awayRoster.formation || 'XI'})
        </span>
      </div>

      <div className="relative w-full overflow-hidden rounded-xl border border-white/10 bg-[#0D2118]">
        <svg viewBox="0 0 100 58" className="block w-full h-auto">
          {/* Pitch Stripes */}
          <rect x="0" y="0" width="100" height="58" fill="#0D2118" />
          <rect x="10" y="0" width="10" height="58" fill="#0F261C" />
          <rect x="30" y="0" width="10" height="58" fill="#0F261C" />
          <rect x="50" y="0" width="10" height="58" fill="#0F261C" />
          <rect x="70" y="0" width="10" height="58" fill="#0F261C" />
          <rect x="90" y="0" width="10" height="58" fill="#0F261C" />

          {/* Pitch Markings */}
          <g stroke="rgba(255,255,255,0.22)" strokeWidth="0.35" fill="none">
            <rect x="2" y="2" width="96" height="54" />
            <line x1="50" y1="2" x2="50" y2="56" />
            <circle cx="50" cy="29" r="7.5" />
            <circle cx="50" cy="29" r="0.5" fill="rgba(255,255,255,0.4)" />
            <rect x="2" y="14" width="13" height="30" />
            <rect x="2" y="21" width="5" height="16" />
            <rect x="85" y="14" width="13" height="30" />
            <rect x="93" y="21" width="5" height="16" />
          </g>

          {/* Home Players */}
          {homeNodes.map((n, idx) => {
            const py = (n.y / 100) * 52 + 3;
            return (
              <g key={`h-${idx}`}>
                <circle cx={n.x} cy={py} r="2.2" fill="#10B981" stroke="#06281E" strokeWidth="0.4" />
                <text
                  x={n.x}
                  y={py + 0.75}
                  textAnchor="middle"
                  fontSize="1.9"
                  fontWeight="700"
                  fill="#04150F"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {n.jersey}
                </text>
                <text
                  x={n.x}
                  y={py + 4.3}
                  textAnchor="middle"
                  fontSize="1.85"
                  fontWeight="500"
                  fill="#E2E8F0"
                >
                  {n.name.slice(0, 10)}
                </text>
              </g>
            );
          })}

          {/* Away Players */}
          {awayNodes.map((n, idx) => {
            const py = (n.y / 100) * 52 + 3;
            return (
              <g key={`a-${idx}`}>
                <circle cx={n.x} cy={py} r="2.2" fill="#38BDF8" stroke="#082032" strokeWidth="0.4" />
                <text
                  x={n.x}
                  y={py + 0.75}
                  textAnchor="middle"
                  fontSize="1.9"
                  fontWeight="700"
                  fill="#061926"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {n.jersey}
                </text>
                <text
                  x={n.x}
                  y={py + 4.3}
                  textAnchor="middle"
                  fontSize="1.85"
                  fontWeight="500"
                  fill="#E2E8F0"
                >
                  {n.name.slice(0, 10)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

const EventTimelineStrip: React.FC<{
  events: MatchKeyEvent[];
  homeId: string;
}> = ({ events, homeId }) => {
  const milestones = useMemo(
    () =>
      events.filter(
        (e) =>
          e.scoringPlay ||
          /goal|yellow|red|card/i.test(e.type) ||
          /goal|yellow|red/i.test(e.text)
      ),
    [events]
  );

  if (milestones.length === 0) return null;

  return (
    <div className="border-b border-white/[0.08] bg-[#0D121C] px-5 py-3.5 sm:px-7">
      <div className="mb-2 flex items-center justify-between text-[11px] font-mono text-slate-500">
        <span>0&apos;</span>
        <span>HT 45&apos;</span>
        <span>90&apos;</span>
      </div>
      <div className="relative h-6 w-full">
        <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-white/10" />
        <div className="absolute top-1/2 left-1/2 h-3 w-[1px] -translate-y-1/2 bg-white/25" />

        {milestones.map((ev) => {
          const min = parseMinute(ev.clock);
          const leftPct = Math.min(98, Math.max(2, (min / 95) * 100));
          const isHome = ev.teamId === homeId;
          const isGoal = ev.scoringPlay;
          const isRed = /red/i.test(ev.type) || /red card/i.test(ev.text);

          return (
            <div
              key={ev.id}
              title={`${ev.clock} · ${ev.text}`}
              style={{ left: `${leftPct}%` }}
              className={`absolute -translate-x-1/2 flex items-center justify-center rounded-sm px-1 font-mono text-[10px] font-bold leading-none ${
                isHome ? 'top-0' : 'bottom-0'
              } ${
                isGoal
                  ? 'bg-emerald-500 text-[#04150F] py-0.5'
                  : isRed
                    ? 'bg-rose-500 text-white py-0.5'
                    : 'bg-amber-400 text-[#1F1500] py-0.5'
              }`}
            >
              {isGoal ? 'G' : isRed ? 'R' : 'Y'}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const MatchCenterPanel: React.FC<MatchCenterPanelProps> = ({
  detail,
  loading,
  error,
  onClose,
  onWatchChannelSuggest,
}) => {
  const [tab, setTab] = useState<'commentary' | 'stats' | 'lineups'>('commentary');
  const [keyMomentsOnly, setKeyMomentsOnly] = useState(false);

  const filteredCommentary = useMemo(() => {
    if (!detail) return [];
    if (!keyMomentsOnly) return detail.commentary;
    return detail.commentary.filter((c) =>
      /goal|attempt|saved|card|penalty|var|offside|corner|shot/i.test(
        `${c.playType || ''} ${c.text}`
      )
    );
  }, [detail, keyMomentsOnly]);

  if (!loading && !detail && !error) return null;

  return (
    <section
      aria-label="Match Center"
      className="mt-6 rounded-xl border border-white/[0.09] bg-[#121824] overflow-hidden"
    >
      {loading && (
        <div className="p-8 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-5 w-48 animate-pulse rounded bg-white/10" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close match center"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="h-20 w-full animate-pulse rounded-lg bg-white/[0.04]" />
          <div className="h-40 w-full animate-pulse rounded-lg bg-white/[0.04]" />
        </div>
      )}

      {!loading && error && (
        <div className="flex items-center justify-between p-6">
          <p className="text-sm text-rose-400">{error}</p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            Close
          </button>
        </div>
      )}

      {!loading && detail && (
        <div>
          {/* Match Scoreboard Header */}
          <div className="border-b border-white/[0.08] bg-[#0F141F] px-5 py-5 sm:px-7">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span className="font-medium text-slate-200">{detail.leagueName}</span>
                {detail.venue && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {detail.venue}
                    </span>
                  </>
                )}
                {detail.attendance && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Users className="h-3 w-3" />
                      {detail.attendance.toLocaleString()}
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close match center"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 items-center gap-6 sm:grid-cols-3">
              {/* Home Team */}
              <div className="flex items-center gap-3.5 sm:justify-end sm:text-right">
                <div className="order-2 sm:order-1 min-w-0">
                  <div className="font-display text-lg sm:text-xl font-bold text-white truncate">
                    {detail.home.name}
                  </div>
                  <div className="text-xs text-slate-400">Home</div>
                </div>
                <div className="order-1 sm:order-2">
                  <TeamCrest
                    src={detail.home.logo}
                    name={detail.home.name}
                    abbreviation={detail.home.abbreviation}
                    size="lg"
                  />
                </div>
              </div>

              {/* Scoreline & Status */}
              <div className="flex flex-col items-center justify-center text-center">
                {detail.state === 'pre' ? (
                  <div className="font-mono text-2xl font-bold text-slate-200 tabular-nums">
                    {new Date(detail.date).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                ) : (
                  <div className="font-mono text-3xl sm:text-4xl font-bold tracking-tight text-white tabular-nums">
                    {detail.home.score} <span className="text-slate-500">-</span> {detail.away.score}
                  </div>
                )}
                <div
                  className={`mt-1.5 font-mono text-xs font-semibold ${
                    detail.state === 'in' ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {detail.state === 'in'
                    ? `LIVE · ${detail.clock || detail.statusDetail}`
                    : detail.statusDetail}
                </div>
              </div>

              {/* Away Team */}
              <div className="flex items-center gap-3.5">
                <TeamCrest
                  src={detail.away.logo}
                  name={detail.away.name}
                  abbreviation={detail.away.abbreviation}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="font-display text-lg sm:text-xl font-bold text-white truncate">
                    {detail.away.name}
                  </div>
                  <div className="text-xs text-slate-400">Away</div>
                </div>
              </div>
            </div>

            {/* Broadcasters & Quick Watch Action */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Tv className="h-3.5 w-3.5 text-slate-500" />
                <span>
                  {detail.broadcasts.length > 0
                    ? `Broadcast: ${detail.broadcasts.flatMap((b) => b.names).join(', ')}`
                    : 'Broadcast schedule updates before kickoff'}
                </span>
              </div>
              {onWatchChannelSuggest && (
                <button
                  type="button"
                  onClick={onWatchChannelSuggest}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                >
                  Open Free Football TV Stream
                </button>
              )}
            </div>
          </div>

          {/* Visual 0'-90' Match Timeline */}
          <EventTimelineStrip events={detail.keyEvents} homeId={detail.home.id} />

          {/* Match Center Tabs */}
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 sm:px-7 overflow-x-auto touchline-scroll">
            <div className="flex items-center gap-6">
              {(
                [
                  {
                    id: 'commentary',
                    label: `Timeline & Commentary (${detail.commentary.length || detail.keyEvents.length})`,
                  },
                  { id: 'stats', label: `Match Stats (${detail.stats.length})` },
                  { id: 'lineups', label: `Lineups (${detail.rosters.length})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`relative py-3.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === item.id ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                  {tab === item.id && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-emerald-500" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Tab Body */}
          <div className="p-5 sm:p-7">
            {tab === 'commentary' && (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                {/* Key Events Column */}
                <div className="lg:col-span-5">
                  <h3 className="font-display text-sm font-semibold text-white mb-3">
                    Key Match Events
                  </h3>
                  {detail.keyEvents.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Key match events will appear once play begins.
                    </p>
                  ) : (
                    <div className="divide-y divide-white/[0.06] max-h-[360px] overflow-y-auto touchline-scroll pr-2">
                      {detail.keyEvents.map((ev) => (
                        <div key={ev.id} className="flex items-start gap-3 py-2.5 text-xs">
                          <span className="w-11 shrink-0 font-mono font-semibold text-emerald-400 tabular-nums">
                            {ev.clock || `${ev.period}H`}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className={ev.scoringPlay ? 'font-semibold text-white' : 'text-slate-300'}>
                              {ev.text}
                            </p>
                            {ev.teamName && (
                              <span className="text-slate-500">{ev.teamName}</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Live Commentary Feed */}
                <div className="lg:col-span-7 border-t border-white/[0.06] pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Minute-by-Minute Commentary
                    </h3>
                    {detail.commentary.length > 0 && (
                      <div className="flex items-center rounded-md border border-white/10 bg-[#0F141F] p-0.5">
                        <button
                          type="button"
                          onClick={() => setKeyMomentsOnly(false)}
                          className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                            !keyMomentsOnly
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          All
                        </button>
                        <button
                          type="button"
                          onClick={() => setKeyMomentsOnly(true)}
                          className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                            keyMomentsOnly
                              ? 'bg-emerald-600 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Key Moments
                        </button>
                      </div>
                    )}
                  </div>

                  {filteredCommentary.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      {detail.commentary.length === 0
                        ? 'Live text commentary activates at kickoff.'
                        : 'No key moments recorded yet.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-white/[0.06] max-h-[360px] overflow-y-auto touchline-scroll pr-2">
                      {filteredCommentary.map((c) => (
                        <div key={c.id} className="flex items-start gap-3 py-2.5 text-xs leading-relaxed">
                          <span className="w-11 shrink-0 font-mono font-semibold text-slate-400 tabular-nums">
                            {c.clock || '-'}
                          </span>
                          <p className="text-slate-300">{c.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'stats' && (
              <div>
                {detail.stats.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Team statistics are published once the match is underway.
                  </p>
                ) : (
                  <div className="mx-auto max-w-2xl space-y-4">
                    {detail.stats.map((st) => {
                      const hNum = parseFloat(st.homeValue.replace('%', '')) || 0;
                      const aNum = parseFloat(st.awayValue.replace('%', '')) || 0;
                      const total = hNum + aNum;
                      const homePct = total > 0 ? Math.round((hNum / total) * 100) : 50;

                      return (
                        <div key={st.name} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-semibold text-white tabular-nums">
                              {st.homeValue}
                            </span>
                            <span className="font-medium text-slate-400">{st.label}</span>
                            <span className="font-mono font-semibold text-white tabular-nums">
                              {st.awayValue}
                            </span>
                          </div>
                          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              style={{ width: `${homePct}%` }}
                              className="bg-emerald-500 transition-all"
                            />
                            <div
                              style={{ width: `${100 - homePct}%` }}
                              className="bg-sky-500/75 transition-all"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'lineups' && (
              <div>
                {detail.rosters.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Official starting lineups are released roughly 60 minutes before kickoff.
                  </p>
                ) : (
                  <>
                    <TacticalPitch
                      rosters={detail.rosters}
                      homeName={detail.home.shortName}
                      awayName={detail.away.shortName}
                    />
                    <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
                      {detail.rosters.map((roster) => {
                        const starters = roster.players.filter((p) => p.starter);
                        const bench = roster.players.filter((p) => !p.starter);
                        return (
                          <div key={roster.teamId}>
                            <div className="mb-3 flex items-baseline justify-between border-b border-white/[0.08] pb-2">
                              <h4 className="font-display text-sm font-semibold text-white">
                                {roster.teamName}
                              </h4>
                              {roster.formation && (
                                <span className="font-mono text-xs text-emerald-400">
                                  {roster.formation}
                                </span>
                              )}
                            </div>
                            <div className="divide-y divide-white/[0.05]">
                              {starters.map((p) => (
                                <div key={p.id} className="flex items-center justify-between py-2 text-xs">
                                  <div className="flex items-center gap-2.5">
                                    <span className="w-6 font-mono text-slate-400 tabular-nums">
                                      {p.jersey || '-'}
                                    </span>
                                    <span className="font-medium text-slate-200">{p.name}</span>
                                  </div>
                                  <span className="font-mono text-slate-500">{p.position}</span>
                                </div>
                              ))}
                            </div>
                            {bench.length > 0 && (
                              <div className="mt-4">
                                <div className="mb-1.5 text-xs font-medium text-slate-400">
                                  Substitutes
                                </div>
                                <p className="text-xs leading-relaxed text-slate-400">
                                  {bench.map((b) => `${b.jersey ? `#${b.jersey} ` : ''}${b.name}`).join(' · ')}
                                </p>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
