import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Calendar, ListFilter, PlaySquare, Star, Trophy, Tv, X } from 'lucide-react';
import { TopBar, type NavSection } from './components/TopBar';
import { LiveStreamPlayer } from './components/LiveStreamPlayer';
import { ChannelRail } from './components/ChannelRail';
import { ChannelDirectorySection } from './components/ChannelDirectorySection';
import { MatchListSection } from './components/MatchListSection';
import { MatchCenterPanel } from './components/MatchCenterPanel';
import { HighlightsSection } from './components/HighlightsSection';
import { StandingsSection } from './components/StandingsSection';
import type {
  FootballMatch,
  LeagueOption,
  LiveChannel,
  MatchCenterDetail,
  NewsArticle,
  StandingEntry,
  VideoHighlight,
} from './types/football';

const LEAGUES: LeagueOption[] = [
  { slug: 'all', label: 'All Competitions', shortLabel: 'All Leagues', hasStandings: false },
  { slug: 'uefa.champions', label: 'UEFA Champions League', shortLabel: 'Champions League', hasStandings: true },
  { slug: 'eng.1', label: 'Premier League', shortLabel: 'Premier League', hasStandings: true },
  { slug: 'esp.1', label: 'La Liga', shortLabel: 'La Liga', hasStandings: true },
  { slug: 'ita.1', label: 'Serie A', shortLabel: 'Serie A', hasStandings: true },
  { slug: 'ger.1', label: 'Bundesliga', shortLabel: 'Bundesliga', hasStandings: true },
  { slug: 'fra.1', label: 'Ligue 1', shortLabel: 'Ligue 1', hasStandings: true },
  { slug: 'uefa.europa', label: 'UEFA Europa League', shortLabel: 'Europa League', hasStandings: true },
  { slug: 'usa.1', label: 'MLS', shortLabel: 'MLS', hasStandings: true },
];

const CUSTOM_CHANNELS_STORAGE_KEY = 'touchline_custom_channels_v1';
const LAST_CHANNEL_STORAGE_KEY = 'touchline_last_channel_v1';
const FAVORITE_CHANNELS_STORAGE_KEY = 'touchline_favorite_channels_v1';
const FAVORITE_TEAMS_STORAGE_KEY = 'touchline_favorite_teams_v1';

function formatEspnDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

function readStorageArray(key: string): string[] {
  try {
    const saved = localStorage.getItem(key);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export default function App() {
  const matchCenterRef = useRef<HTMLDivElement | null>(null);
  const [activeNav, setActiveNav] = useState<NavSection>('live');
  const [theaterMode, setTheaterMode] = useState(false);

  // Channels & Player State
  const [baseChannels, setBaseChannels] = useState<LiveChannel[]>([]);
  const [customChannels, setCustomChannels] = useState<LiveChannel[]>(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_CHANNELS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [favoriteChannelIds, setFavoriteChannelIds] = useState<string[]>(() =>
    readStorageArray(FAVORITE_CHANNELS_STORAGE_KEY)
  );
  const [activeChannelId, setActiveChannelId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_CHANNEL_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [activeHighlight, setActiveHighlight] = useState<VideoHighlight | null>(null);

  const allChannels = useMemo(
    () => [...baseChannels, ...customChannels],
    [baseChannels, customChannels]
  );

  const activeChannel = useMemo(() => {
    if (allChannels.length === 0) return null;
    return allChannels.find((c) => c.id === activeChannelId) || allChannels[0];
  }, [allChannels, activeChannelId]);

  const favoriteChannels = useMemo(
    () =>
      favoriteChannelIds
        .map((id) => allChannels.find((ch) => ch.id === id))
        .filter((ch): ch is LiveChannel => Boolean(ch)),
    [favoriteChannelIds, allChannels]
  );

  // Matches State
  const [selectedLeague, setSelectedLeague] = useState<string>('all');
  const [selectedDateOffset, setSelectedDateOffset] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [favoriteTeamIds, setFavoriteTeamIds] = useState<string[]>(() =>
    readStorageArray(FAVORITE_TEAMS_STORAGE_KEY)
  );
  const [matches, setMatches] = useState<FootballMatch[]>([]);
  const [matchesLoading, setMatchesLoading] = useState<boolean>(true);
  const [matchesError, setMatchesError] = useState<string | null>(null);

  // Match Center Detail State
  const [selectedMatch, setSelectedMatch] = useState<FootballMatch | null>(null);
  const [matchDetail, setMatchDetail] = useState<MatchCenterDetail | null>(null);
  const [matchDetailLoading, setMatchDetailLoading] = useState<boolean>(false);
  const [matchDetailError, setMatchDetailError] = useState<string | null>(null);

  // Highlights & News State
  const [highlights, setHighlights] = useState<VideoHighlight[]>([]);
  const [highlightsLoading, setHighlightsLoading] = useState<boolean>(true);
  const [highlightsError, setHighlightsError] = useState<string | null>(null);
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [articlesLoading, setArticlesLoading] = useState<boolean>(true);

  // Standings State
  const [standingsLeague, setStandingsLeague] = useState<string>('eng.1');
  const [standingsLeagueName, setStandingsLeagueName] = useState<string>('Premier League');
  const [standings, setStandings] = useState<StandingEntry[]>([]);
  const [standingsLoading, setStandingsLoading] = useState<boolean>(true);
  const [standingsError, setStandingsError] = useState<string | null>(null);

  // Load Live Channels
  useEffect(() => {
    let active = true;
    fetch('/api/channels')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const list: LiveChannel[] = Array.isArray(data?.channels) ? data.channels : [];
        setBaseChannels(list);
        if (list.length > 0) {
          setActiveChannelId((prev) => prev || list[0].id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load Matches
  const fetchMatches = useCallback(
    async (silent = false) => {
      if (!silent) {
        setMatchesLoading(true);
        setMatchesError(null);
      }
      try {
        const dateStr = formatEspnDate(selectedDateOffset);
        const res = await fetch(
          `/api/matches?league=${encodeURIComponent(selectedLeague)}&dates=${dateStr}`
        );
        if (!res.ok) throw new Error('Unable to load matches.');
        const data = await res.json();
        setMatches(Array.isArray(data?.matches) ? data.matches : []);
        setMatchesError(null);
      } catch {
        if (!silent) {
          setMatchesError('Unable to reach live football scores feed.');
        }
      } finally {
        if (!silent) {
          setMatchesLoading(false);
        }
      }
    },
    [selectedLeague, selectedDateOffset]
  );

  useEffect(() => {
    fetchMatches(false);
    if (selectedDateOffset === 0) {
      const interval = setInterval(() => fetchMatches(true), 30000);
      return () => clearInterval(interval);
    }
  }, [fetchMatches, selectedDateOffset]);

  // Load Match Center Detail
  const fetchMatchDetail = useCallback(async (match: FootballMatch, silent = false) => {
    if (!silent) {
      setMatchDetailLoading(true);
      setMatchDetailError(null);
    }
    try {
      const res = await fetch(
        `/api/match/${match.id}?league=${encodeURIComponent(match.leagueSlug || 'all')}`
      );
      if (!res.ok) throw new Error('Match center unavailable.');
      const data: MatchCenterDetail = await res.json();
      setMatchDetail(data);
    } catch {
      if (!silent) {
        setMatchDetailError('Unable to load match commentary and statistics.');
        setMatchDetail(null);
      }
    } finally {
      if (!silent) {
        setMatchDetailLoading(false);
      }
    }
  }, []);

  const handleSelectMatch = (match: FootballMatch) => {
    setSelectedMatch(match);
    setTimeout(() => {
      matchCenterRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
    fetchMatchDetail(match, false);
  };

  // Auto-refresh active live Match Center every 15s
  useEffect(() => {
    if (!selectedMatch || matchDetail?.state !== 'in') return;
    const interval = setInterval(() => fetchMatchDetail(selectedMatch, true), 15000);
    return () => clearInterval(interval);
  }, [selectedMatch, matchDetail?.state, fetchMatchDetail]);

  // Load Highlights & Football News
  useEffect(() => {
    let active = true;
    setHighlightsLoading(true);
    fetch('/api/highlights')
      .then((r) => {
        if (!r.ok) throw new Error('Highlights unavailable');
        return r.json();
      })
      .then((data) => {
        if (!active) return;
        setHighlights(Array.isArray(data?.highlights) ? data.highlights : []);
        setHighlightsError(null);
      })
      .catch(() => {
        if (!active) return;
        setHighlightsError('Unable to load video highlights right now.');
      })
      .finally(() => {
        if (active) setHighlightsLoading(false);
      });

    setArticlesLoading(true);
    fetch('/api/news')
      .then((r) => (r.ok ? r.json() : { articles: [] }))
      .then((data) => {
        if (!active) return;
        setArticles(Array.isArray(data?.articles) ? data.articles : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setArticlesLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Load Standings
  useEffect(() => {
    let active = true;
    setStandingsLoading(true);
    setStandingsError(null);
    fetch(`/api/standings/${encodeURIComponent(standingsLeague)}`)
      .then((r) => {
        if (!r.ok) throw new Error('Standings unavailable');
        return r.json();
      })
      .then((data) => {
        if (!active) return;
        setStandings(Array.isArray(data?.entries) ? data.entries : []);
        setStandingsLeagueName(data?.leagueName || 'League Standings');
      })
      .catch(() => {
        if (!active) return;
        setStandingsError('Standings table unavailable for this competition.');
        setStandings([]);
      })
      .finally(() => {
        if (active) setStandingsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [standingsLeague]);

  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectChannel = (ch: LiveChannel, openLiveView = false) => {
    setActiveHighlight(null);
    setActiveChannelId(ch.id);
    if (openLiveView) {
      setActiveNav('live');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    try {
      localStorage.setItem(LAST_CHANNEL_STORAGE_KEY, ch.id);
    } catch {}
  };

  const handleToggleFavoriteChannel = (id: string) => {
    setFavoriteChannelIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(FAVORITE_CHANNELS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleToggleFavoriteTeam = (teamId: string) => {
    setFavoriteTeamIds((prev) => {
      const next = prev.includes(teamId) ? prev.filter((x) => x !== teamId) : [...prev, teamId];
      try {
        localStorage.setItem(FAVORITE_TEAMS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleAddCustomChannel = (name: string, url: string) => {
    const newCh: LiveChannel = {
      id: `custom-${Date.now()}`,
      name,
      country: 'Custom',
      language: 'Custom Feed',
      category: 'User Stream',
      quality: 'HLS',
      description: 'Custom added live M3U8 stream.',
      streamUrl: url,
      proxyRequired: true,
      accentLabel: 'Custom M3U8',
    };
    const updated = [...customChannels, newCh];
    setCustomChannels(updated);
    try {
      localStorage.setItem(CUSTOM_CHANNELS_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
    handleSelectChannel(newCh);
  };

  const handleRemoveCustomChannel = (id: string) => {
    const updated = customChannels.filter((c) => c.id !== id);
    setCustomChannels(updated);
    try {
      localStorage.setItem(CUSTOM_CHANNELS_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
    if (activeChannelId === id && baseChannels[0]) {
      handleSelectChannel(baseChannels[0]);
    }
  };

  const handleSelectHighlight = (highlight: VideoHighlight) => {
    setActiveHighlight(highlight);
    setActiveNav('live');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrevChannel = () => {
    if (allChannels.length === 0) return;
    const idx = allChannels.findIndex((c) => c.id === activeChannel?.id);
    const prevIdx = idx <= 0 ? allChannels.length - 1 : idx - 1;
    handleSelectChannel(allChannels[prevIdx]);
  };

  const handleNextChannel = () => {
    if (allChannels.length === 0) return;
    const idx = allChannels.findIndex((c) => c.id === activeChannel?.id);
    const nextIdx = idx < 0 || idx >= allChannels.length - 1 ? 0 : idx + 1;
    handleSelectChannel(allChannels[nextIdx]);
  };

  const handlePrevHighlight = () => {
    if (!activeHighlight || highlights.length === 0) return;
    const idx = highlights.findIndex((h) => h.id === activeHighlight.id);
    const prevIdx = idx <= 0 ? highlights.length - 1 : idx - 1;
    setActiveHighlight(highlights[prevIdx]);
  };

  const handleNextHighlight = () => {
    if (!activeHighlight || highlights.length === 0) return;
    const idx = highlights.findIndex((h) => h.id === activeHighlight.id);
    const nextIdx = idx < 0 || idx >= highlights.length - 1 ? 0 : idx + 1;
    setActiveHighlight(highlights[nextIdx]);
  };

  const activeChannelNumber = allChannels.findIndex((c) => c.id === activeChannel?.id);
  const channelIndexLabel =
    activeChannelNumber >= 0 && allChannels.length > 0
      ? `Ch ${activeChannelNumber + 1}/${allChannels.length}`
      : undefined;

  const liveMatchCount = useMemo(
    () => matches.filter((m) => m.state === 'in').length,
    [matches]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0F17] text-[#F8FAFC]">
      <TopBar
        activeSection={activeNav}
        onNavigate={handleNavigate}
        onWatchLive={() => {
          setActiveHighlight(null);
          handleNavigate('live');
        }}
      />

      <main className="mx-auto w-full flex-1 max-w-[1440px] px-4 pt-4 sm:px-8 sm:pt-7">

        {/* Slim Now Tuned bar when viewing separated directory/table tabs */}
        {activeNav !== 'live' && activeChannel && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5 text-xs">
            <div className="flex items-center gap-2 text-slate-400 min-w-0">
              <Tv className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="shrink-0">Current Channel:</span>
              <span className="font-semibold text-white truncate">{activeChannel.name}</span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{activeChannel.language}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono shrink-0 tabular-nums">{activeChannel.quality}</span>
            </div>
            <button
              type="button"
              onClick={() => handleNavigate('live')}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121824] px-3 py-1 text-xs font-medium text-emerald-400 transition-colors hover:bg-[#1B2436] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Return to Live Player</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Section 1: Live Broadcast Stage + Channel Switcher */}
        {activeNav === 'live' && (
          <section id="live" className="pb-14">
            <div
              className={`grid grid-cols-1 gap-6 items-stretch ${
                theaterMode ? 'lg:grid-cols-1' : 'lg:grid-cols-12'
              }`}
            >
              <div className={theaterMode ? 'lg:col-span-12' : 'lg:col-span-8 xl:col-span-9'}>
                <LiveStreamPlayer
                  channel={activeChannel}
                  activeHighlight={activeHighlight}
                  onExitHighlight={() => setActiveHighlight(null)}
                  onPrevChannel={handlePrevChannel}
                  onNextChannel={handleNextChannel}
                  onPrevHighlight={handlePrevHighlight}
                  onNextHighlight={handleNextHighlight}
                  channelIndexLabel={channelIndexLabel}
                  theaterMode={theaterMode}
                  onToggleTheater={() => setTheaterMode((v) => !v)}
                  isFavorite={Boolean(activeChannel && favoriteChannelIds.includes(activeChannel.id))}
                  onToggleFavorite={() => {
                    if (activeChannel) handleToggleFavoriteChannel(activeChannel.id);
                  }}
                />

                {/* Quick Favorites Bar */}
                <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 touchline-scroll">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap shrink-0">
                    <Star className="h-3.5 w-3.5 fill-current" />
                    <span>Favorites</span>
                  </span>

                  {favoriteChannels.length > 0 ? (
                    favoriteChannels.map((fav) => {
                      const isCurrent = !activeHighlight && fav.id === activeChannel?.id;
                      return (
                        <div
                          key={fav.id}
                          className={`inline-flex items-center rounded-lg border transition-colors shrink-0 ${
                            isCurrent
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                              : 'border-white/10 bg-[#121824] text-slate-200 hover:bg-[#1B2436]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectChannel(fav)}
                            className="min-h-[34px] px-3 py-1 text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            {fav.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFavoriteChannel(fav.id)}
                            aria-label={`Remove ${fav.name} from Favorites`}
                            title="Remove from Favorites"
                            className="flex h-[34px] w-7 items-center justify-center border-l border-white/10 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })
                  ) : (
                    activeChannel && (
                      <button
                        type="button"
                        onClick={() => handleToggleFavoriteChannel(activeChannel.id)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121824] px-3 py-1 text-xs text-slate-300 transition-colors hover:bg-[#1B2436] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Pin {activeChannel.name} to Favorites for instant channel switching</span>
                      </button>
                    )
                  )}
                </div>
              </div>

              {!theaterMode && (
                <div className="relative lg:col-span-4 xl:col-span-3">
                  <div className="lg:absolute lg:inset-0">
                    <ChannelRail
                      channels={allChannels}
                      activeChannelId={activeChannel?.id || null}
                      favoriteChannelIds={favoriteChannelIds}
                      isShowingHighlight={Boolean(activeHighlight)}
                      onSelectChannel={(ch) => handleSelectChannel(ch)}
                      onToggleFavoriteChannel={handleToggleFavoriteChannel}
                      onAddCustomChannel={handleAddCustomChannel}
                      onRemoveCustomChannel={handleRemoveCustomChannel}
                      onOpenDirectory={() => handleNavigate('channels')}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Organized 4-Column Section Directory Strip */}
            <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                onClick={() => handleNavigate('channels')}
                className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#121824] p-4 text-left transition-colors hover:border-white/20 hover:bg-[#161E2D] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span>Channel Directory</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-400" />
                </div>
                <div className="mt-2 font-display text-lg font-bold text-white tabular-nums">
                  {allChannels.length} Live Channels
                </div>
                <p className="mt-1 text-xs text-slate-400 tabular-nums">
                  {favoriteChannels.length} Favorites · Grouped by region & club
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleNavigate('matches')}
                className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#121824] p-4 text-left transition-colors hover:border-white/20 hover:bg-[#161E2D] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span>Fixtures & Match Center</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-400" />
                </div>
                <div className="mt-2 font-display text-lg font-bold text-white tabular-nums">
                  {liveMatchCount > 0 ? `${liveMatchCount} Live Now` : `${matches.length} Matches`}
                </div>
                <p className="mt-1 text-xs text-slate-400 tabular-nums">
                  {matches.length} fixtures today · Table & Match Center
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleNavigate('highlights')}
                className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#121824] p-4 text-left transition-colors hover:border-white/20 hover:bg-[#161E2D] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span>Highlights & News</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-400" />
                </div>
                <div className="mt-2 font-display text-lg font-bold text-white tabular-nums">
                  {highlights.length} Video Reels
                </div>
                <p className="mt-1 text-xs text-slate-400 tabular-nums">
                  {articles.length} matchday reports · Goal recaps
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleNavigate('standings')}
                className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#121824] p-4 text-left transition-colors hover:border-white/20 hover:bg-[#161E2D] cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span>League Tables</span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-emerald-400" />
                </div>
                <div className="mt-2 font-display text-lg font-bold text-white truncate">
                  {standingsLeagueName}
                </div>
                <p className="mt-1 text-xs text-slate-400 tabular-nums">
                  {LEAGUES.filter((l) => l.hasStandings).length} competitions · Points & GD
                </p>
              </button>
            </div>
          </section>
        )}

        {/* Section 2: Organized Channel Directory Table & Category Menu */}
        {activeNav === 'channels' && (
          <ChannelDirectorySection
            channels={allChannels}
            activeChannelId={activeChannel?.id || null}
            favoriteChannelIds={favoriteChannelIds}
            isShowingHighlight={Boolean(activeHighlight)}
            onWatchChannel={(ch) => handleSelectChannel(ch, true)}
            onToggleFavoriteChannel={handleToggleFavoriteChannel}
            onAddCustomChannel={handleAddCustomChannel}
            onRemoveCustomChannel={handleRemoveCustomChannel}
          />
        )}

        {/* Section 3: Live Scores & Fixtures + Expandable Match Center */}
        {activeNav === 'matches' && (
          <>
            <MatchListSection
              leagues={LEAGUES}
              selectedLeague={selectedLeague}
              onSelectLeague={(slug) => {
                setSelectedLeague(slug);
                const found = LEAGUES.find((l) => l.slug === slug);
                if (found?.hasStandings) {
                  setStandingsLeague(slug);
                }
              }}
              selectedDateOffset={selectedDateOffset}
              onSelectDateOffset={setSelectedDateOffset}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              matches={matches}
              loading={matchesLoading}
              error={matchesError}
              selectedMatchId={selectedMatch?.id || null}
              favoriteTeamIds={favoriteTeamIds}
              onToggleFavoriteTeam={handleToggleFavoriteTeam}
              onSelectMatch={handleSelectMatch}
              onRefresh={() => fetchMatches(false)}
            />

            <div ref={matchCenterRef} className="pb-12">
              <MatchCenterPanel
                detail={matchDetail}
                loading={matchDetailLoading}
                error={matchDetailError}
                onClose={() => {
                  setSelectedMatch(null);
                  setMatchDetail(null);
                  setMatchDetailError(null);
                }}
                onWatchChannelSuggest={() => {
                  setActiveHighlight(null);
                  handleNavigate('live');
                }}
              />
            </div>
          </>
        )}

        {/* Section 4: Free Video Highlights & Matchday Reports */}
        {activeNav === 'highlights' && (
          <HighlightsSection
            highlights={highlights}
            loading={highlightsLoading}
            error={highlightsError}
            activeHighlightId={activeHighlight?.id || null}
            onSelectHighlight={handleSelectHighlight}
            articles={articles}
            articlesLoading={articlesLoading}
          />
        )}

        {/* Section 5: League Standings Table */}
        {activeNav === 'standings' && (
          <StandingsSection
            leagues={LEAGUES}
            selectedLeague={standingsLeague}
            onSelectLeague={setStandingsLeague}
            leagueName={standingsLeagueName}
            entries={standings}
            loading={standingsLoading}
            error={standingsError}
          />
        )}
      </main>

      <footer className="border-t border-white/[0.08] bg-[#090C13] pb-16 md:pb-0">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            Touchline Live Football · Powered by public football feeds (ESPN, ScoreBat & Free-to-Air FAST HLS channels).
          </p>
          <div className="flex flex-wrap items-center gap-5">
            {(
              [
                { id: 'live', label: 'Live TV' },
                { id: 'channels', label: 'Channels' },
                { id: 'matches', label: 'Matches' },
                { id: 'highlights', label: 'Highlights' },
                { id: 'standings', label: 'Standings' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`transition-colors cursor-pointer ${
                  activeNav === item.id ? 'text-emerald-400 font-medium' : 'hover:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </footer>

      {/* Mobile Thumb-Zone Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/[0.08] bg-[#0B0F17]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid h-14 grid-cols-5 items-center">
          {(
            [
              { id: 'live', label: 'Live TV', Icon: Tv },
              { id: 'channels', label: 'Channels', Icon: ListFilter },
              { id: 'matches', label: 'Matches', Icon: Calendar },
              { id: 'highlights', label: 'Reels', Icon: PlaySquare },
              { id: 'standings', label: 'Tables', Icon: Trophy },
            ] as const
          ).map(({ id, label, Icon }) => {
            const isActive = activeNav === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavigate(id)}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                  isActive ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
