import type {
  FootballMatch,
  MatchCenterDetail,
  MatchCommentaryItem,
  MatchKeyEvent,
  NewsArticle,
  StandingEntry,
  TeamRoster,
  TeamStatItem,
  VideoHighlight,
} from '../types/football';

const clientCache = new Map<string, { expiresAt: number; payload: unknown }>();

function getCached<T>(key: string): T | null {
  const entry = clientCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    clientCache.delete(key);
    return null;
  }
  return entry.payload as T;
}

function setCached(key: string, payload: unknown, ttlMs: number): void {
  if (clientCache.size > 150) {
    const oldestKey = clientCache.keys().next().value;
    if (oldestKey) clientCache.delete(oldestKey);
  }
  clientCache.set(key, { expiresAt: Date.now() + ttlMs, payload });
}

const ALLOWED_LEAGUES = new Set([
  'all',
  'uefa.champions',
  'uefa.europa',
  'uefa.europa.conf',
  'eng.1',
  'esp.1',
  'ita.1',
  'ger.1',
  'fra.1',
  'usa.1',
  'mex.1',
  'por.1',
  'ned.1',
  'fifa.world',
]);

const LEAGUE_LABELS: Record<string, string> = {
  'uefa.champions': 'UEFA Champions League',
  'uefa.europa': 'UEFA Europa League',
  'uefa.europa.conf': 'UEFA Conference League',
  'eng.1': 'Premier League',
  'esp.1': 'La Liga',
  'ita.1': 'Serie A',
  'ger.1': 'Bundesliga',
  'fra.1': 'Ligue 1',
  'usa.1': 'MLS',
  'mex.1': 'Liga MX',
  'por.1': 'Primeira Liga',
  'ned.1': 'Eredivisie',
  'eng.2': 'EFL Championship',
  'eng.fa': 'FA Cup',
  'esp.copa_del_rey': 'Copa del Rey',
  'ita.coppa_italia': 'Coppa Italia',
  'ger.dfb_pokal': 'DFB-Pokal',
  'fra.coupe_de_france': 'Coupe de France',
  'conmebol.libertadores': 'Copa Libertadores',
  'fifa.world': 'FIFA World Cup',
};

function formatSlugName(slug: string): string {
  if (LEAGUE_LABELS[slug]) return LEAGUE_LABELS[slug];
  return slug
    .split('.')
    .map((part) => part.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
    .join(' ');
}

function extractLeagueSlug(event: any, fallbackSlug: string): string {
  const links: any[] = Array.isArray(event?.links) ? event.links : [];
  for (const link of links) {
    const href = typeof link?.href === 'string' ? link.href : '';
    const match = href.match(/\/league\/([a-z0-9._-]+)/i);
    if (match?.[1]) {
      return match[1];
    }
  }
  return fallbackSlug === 'all' ? 'soccer' : fallbackSlug;
}

function normalizeEspnEvent(ev: any, requestedLeague: string): FootballMatch | null {
  const comp = ev?.competitions?.[0];
  if (!comp) return null;
  const competitors: any[] = Array.isArray(comp.competitors) ? comp.competitors : [];
  const homeRaw = competitors.find((c) => c.homeAway === 'home') || competitors[0];
  const awayRaw = competitors.find((c) => c.homeAway === 'away') || competitors[1];
  if (!homeRaw || !awayRaw) return null;

  const leagueSlug = extractLeagueSlug(ev, requestedLeague);
  const statusType = comp.status?.type || {};
  const state = (statusType.state === 'in' || statusType.state === 'post' ? statusType.state : 'pre') as
    | 'pre'
    | 'in'
    | 'post';

  const broadcasts: { market: string; names: string[] }[] = [];
  if (Array.isArray(comp.broadcasts)) {
    for (const b of comp.broadcasts) {
      if (Array.isArray(b.names) && b.names.length > 0) {
        broadcasts.push({
          market: b.market || 'TV',
          names: b.names.filter((n: unknown) => typeof n === 'string'),
        });
      }
    }
  }

  return {
    id: String(ev.id),
    leagueSlug,
    leagueName: formatSlugName(leagueSlug),
    date: String(ev.date || comp.date || ''),
    name: String(ev.name || `${awayRaw.team?.displayName || 'Away'} at ${homeRaw.team?.displayName || 'Home'}`),
    shortName: String(ev.shortName || ''),
    state,
    statusDetail: String(statusType.detail || statusType.description || ''),
    shortDetail: String(statusType.shortDetail || statusType.detail || ''),
    clock: String(comp.status?.displayClock || ''),
    period: Number(comp.status?.period || 0),
    venue: comp.venue?.fullName || undefined,
    city: comp.venue?.address?.city || undefined,
    attendance: typeof comp.attendance === 'number' && comp.attendance > 0 ? comp.attendance : undefined,
    home: {
      id: String(homeRaw.team?.id || homeRaw.id || ''),
      name: String(homeRaw.team?.displayName || homeRaw.team?.name || 'Home'),
      shortName: String(homeRaw.team?.shortDisplayName || homeRaw.team?.name || 'Home'),
      abbreviation: String(homeRaw.team?.abbreviation || 'HOM'),
      logo: String(homeRaw.team?.logo || ''),
      score: String(homeRaw.score ?? '0'),
      winner: Boolean(homeRaw.winner),
      form: typeof homeRaw.form === 'string' ? homeRaw.form : undefined,
      color: homeRaw.team?.color ? `#${homeRaw.team.color}` : undefined,
    },
    away: {
      id: String(awayRaw.team?.id || awayRaw.id || ''),
      name: String(awayRaw.team?.displayName || awayRaw.team?.name || 'Away'),
      shortName: String(awayRaw.team?.shortDisplayName || awayRaw.team?.name || 'Away'),
      abbreviation: String(awayRaw.team?.abbreviation || 'AWY'),
      logo: String(awayRaw.team?.logo || ''),
      score: String(awayRaw.score ?? '0'),
      winner: Boolean(awayRaw.winner),
      form: typeof awayRaw.form === 'string' ? awayRaw.form : undefined,
      color: awayRaw.team?.color ? `#${awayRaw.team.color}` : undefined,
    },
    broadcasts,
  };
}

export async function fetchLiveMatches(
  leagueParam: string,
  datesParam?: string
): Promise<FootballMatch[]> {
  const league = ALLOWED_LEAGUES.has(leagueParam) ? leagueParam : 'all';
  const validDate = datesParam && /^\d{8}$/.test(datesParam) ? datesParam : '';
  const cacheKey = `matches:${league}:${validDate || 'today'}`;
  const cached = getCached<FootballMatch[]>(cacheKey);
  if (cached) return cached;

  const qs = validDate ? `?dates=${validDate}` : '';
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard${qs}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error('Unable to load matches from ESPN public feed.');

  const data = await res.json();
  const events: any[] = Array.isArray(data?.events) ? data.events : [];
  const matches = events
    .map((ev) => normalizeEspnEvent(ev, league))
    .filter((m): m is FootballMatch => m !== null);

  const stateOrder: Record<string, number> = { in: 0, pre: 1, post: 2 };
  matches.sort((a, b) => {
    const diff = stateOrder[a.state] - stateOrder[b.state];
    if (diff !== 0) return diff;
    return new Date(a.date).getTime() - new Date(b.date).getTime();
  });

  setCached(cacheKey, matches, 15_000);
  return matches;
}

export async function fetchMatchCenter(
  eventId: string,
  leagueParam: string
): Promise<MatchCenterDetail> {
  if (!/^\d+$/.test(eventId)) {
    throw new Error('Invalid match ID.');
  }
  const league = ALLOWED_LEAGUES.has(leagueParam) ? leagueParam : 'all';
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/summary?event=${eventId}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error('Match center unavailable.');

  const sum = await res.json();
  const comp = sum?.header?.competitions?.[0];
  const competitors: any[] = Array.isArray(comp?.competitors) ? comp.competitors : [];
  const homeRaw = competitors.find((c) => c.homeAway === 'home') || competitors[0];
  const awayRaw = competitors.find((c) => c.homeAway === 'away') || competitors[1];

  const headerLeague = sum?.header?.league;
  const leagueSlug = headerLeague?.slug || (league === 'all' ? 'soccer' : league);
  const leagueName = headerLeague?.name || formatSlugName(leagueSlug);
  const statusType = comp?.status?.type || {};
  const state = (statusType.state === 'in' || statusType.state === 'post' ? statusType.state : 'pre') as
    | 'pre'
    | 'in'
    | 'post';

  const keyEvents: MatchKeyEvent[] = (Array.isArray(sum?.keyEvents) ? sum.keyEvents : [])
    .filter((k: any) => k?.type?.type !== 'start-of-half' && k?.text)
    .map((k: any) => ({
      id: String(k.id || Math.random()),
      type: String(k.type?.type || k.type?.text || 'event'),
      text: String(k.text || k.shortText || k.type?.text || ''),
      clock: String(k.clock?.displayValue || ''),
      period: Number(k.period?.number || 1),
      scoringPlay: Boolean(k.scoringPlay),
      teamId: k.team?.id ? String(k.team.id) : undefined,
      teamName: k.team?.displayName ? String(k.team.displayName) : undefined,
      participants: Array.isArray(k.participants)
        ? k.participants.map((p: any) => p?.athlete?.displayName).filter(Boolean)
        : [],
    }))
    .reverse();

  const commentary: MatchCommentaryItem[] = (Array.isArray(sum?.commentary) ? sum.commentary : [])
    .map((c: any, idx: number) => ({
      id: String(c.id || idx),
      clock: String(c.time?.displayValue || ''),
      text: String(c.text || ''),
      playType: c.play?.type?.text ? String(c.play.type.text) : undefined,
    }))
    .filter((c: MatchCommentaryItem) => c.text.length > 0)
    .reverse();

  const boxTeams: any[] = Array.isArray(sum?.boxscore?.teams) ? sum.boxscore.teams : [];
  const homeBox = boxTeams.find((t) => String(t.team?.id) === String(homeRaw?.id)) || boxTeams[0];
  const awayBox = boxTeams.find((t) => String(t.team?.id) === String(awayRaw?.id)) || boxTeams[1];
  const stats: TeamStatItem[] = [];
  if (homeBox?.statistics && awayBox?.statistics) {
    const awayMap = new Map<string, string>(
      awayBox.statistics.map((s: any) => [String(s.name), String(s.displayValue ?? '0')])
    );
    for (const s of homeBox.statistics) {
      stats.push({
        name: String(s.name),
        label: String(s.label || s.name),
        homeValue: String(s.displayValue ?? '0'),
        awayValue: awayMap.get(String(s.name)) ?? '0',
      });
    }
  }

  const rosters: TeamRoster[] = (Array.isArray(sum?.rosters) ? sum.rosters : []).map((r: any) => ({
    teamId: String(r.team?.id || ''),
    teamName: String(r.team?.displayName || ''),
    formation: String(r.formation || ''),
    players: (Array.isArray(r.roster) ? r.roster : []).map((p: any) => ({
      id: String(p.athlete?.id || Math.random()),
      name: String(p.athlete?.displayName || p.athlete?.shortName || 'Player'),
      jersey: String(p.jersey || ''),
      position: String(p.position?.abbreviation || ''),
      starter: Boolean(p.starter),
      subbedIn: Boolean(p.subbedIn),
      subbedOut: Boolean(p.subbedOut),
    })),
  }));

  const broadcasts = (Array.isArray(sum?.broadcasts) ? sum.broadcasts : [])
    .filter((b: any) => b?.media?.shortName || (Array.isArray(b?.names) && b.names.length))
    .map((b: any) => ({
      market: String(b.market?.type || b.market || 'TV'),
      names: Array.isArray(b.names) ? b.names : [String(b.media?.shortName || '')].filter(Boolean),
    }));

  return {
    id: eventId,
    leagueSlug,
    leagueName,
    date: String(comp?.date || ''),
    state,
    statusDetail: String(statusType.detail || statusType.description || ''),
    clock: String(comp?.status?.displayClock || ''),
    venue: sum?.gameInfo?.venue?.fullName || undefined,
    attendance: typeof sum?.gameInfo?.attendance === 'number' ? sum.gameInfo.attendance : undefined,
    home: {
      id: String(homeRaw?.id || ''),
      name: String(homeRaw?.team?.displayName || 'Home'),
      shortName: String(homeRaw?.team?.nickname || homeRaw?.team?.displayName || 'Home'),
      abbreviation: String(homeRaw?.team?.abbreviation || 'HOM'),
      logo: String(homeRaw?.team?.logos?.[0]?.href || ''),
      score: String(homeRaw?.score ?? '0'),
      winner: Boolean(homeRaw?.winner),
      color: homeRaw?.team?.color ? `#${homeRaw.team.color}` : undefined,
    },
    away: {
      id: String(awayRaw?.id || ''),
      name: String(awayRaw?.team?.displayName || 'Away'),
      shortName: String(awayRaw?.team?.nickname || awayRaw?.team?.displayName || 'Away'),
      abbreviation: String(awayRaw?.team?.abbreviation || 'AWY'),
      logo: String(awayRaw?.team?.logos?.[0]?.href || ''),
      score: String(awayRaw?.score ?? '0'),
      winner: Boolean(awayRaw?.winner),
      color: awayRaw?.team?.color ? `#${awayRaw.team.color}` : undefined,
    },
    broadcasts,
    keyEvents,
    commentary,
    stats,
    rosters,
  };
}

export async function fetchLeagueStandings(
  leagueParam: string
): Promise<{ leagueName: string; entries: StandingEntry[] }> {
  const league = ALLOWED_LEAGUES.has(leagueParam) && leagueParam !== 'all' ? leagueParam : 'eng.1';
  const cacheKey = `standings:${league}`;
  const cached = getCached<{ leagueName: string; entries: StandingEntry[] }>(cacheKey);
  if (cached) return cached;

  const url = `https://site.api.espn.com/apis/v2/sports/soccer/${league}/standings`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error('Standings unavailable.');

  const data = await res.json();
  const rawEntries: any[] = data?.children?.[0]?.standings?.entries || [];

  const entries: StandingEntry[] = rawEntries.map((entry: any, idx: number) => {
    const statsMap = new Map<string, number>();
    for (const s of Array.isArray(entry.stats) ? entry.stats : []) {
      statsMap.set(String(s.name), Number(s.value ?? 0));
    }
    return {
      rank: statsMap.get('rank') ?? idx + 1,
      teamId: String(entry.team?.id || idx),
      teamName: String(entry.team?.displayName || 'Club'),
      teamShortName: String(entry.team?.shortDisplayName || entry.team?.name || 'Club'),
      logo: String(entry.team?.logos?.[0]?.href || ''),
      played: statsMap.get('gamesPlayed') ?? 0,
      won: statsMap.get('wins') ?? 0,
      drawn: statsMap.get('ties') ?? 0,
      lost: statsMap.get('losses') ?? 0,
      goalsFor: statsMap.get('pointsFor') ?? 0,
      goalsAgainst: statsMap.get('pointsAgainst') ?? 0,
      goalDiff: statsMap.get('pointDifferential') ?? 0,
      points: statsMap.get('points') ?? 0,
      note: entry.note?.description ? String(entry.note.description) : undefined,
    };
  });

  const payload = {
    leagueName: data?.children?.[0]?.name || formatSlugName(league),
    entries,
  };
  setCached(cacheKey, payload, 60_000);
  return payload;
}

export async function fetchVideoHighlights(): Promise<VideoHighlight[]> {
  const cacheKey = 'highlights:v3';
  const cached = getCached<VideoHighlight[]>(cacheKey);
  if (cached) return cached;

  const res = await fetch('https://www.scorebat.com/video-api/v3/', {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error('Highlights unavailable.');

  const data = await res.json();
  const rawItems: any[] = Array.isArray(data?.response) ? data.response : [];
  const highlights: VideoHighlight[] = [];

  for (const item of rawItems) {
    const firstVideo = Array.isArray(item?.videos) ? item.videos[0] : null;
    const embedHtml = typeof firstVideo?.embed === 'string' ? firstVideo.embed : '';
    const srcMatch = embedHtml.match(/src=['"](https:\/\/www\.scorebat\.com\/embed\/[^'"]+)['"]/i);
    const embedUrl = srcMatch?.[1] || (typeof item?.matchviewUrl === 'string' ? item.matchviewUrl : '');
    if (!embedUrl.startsWith('https://www.scorebat.com/embed/')) continue;

    highlights.push({
      id: String(firstVideo?.id || item.title),
      title: String(item.title || ''),
      competition: String(item.competition || ''),
      date: String(item.date || ''),
      thumbnail: String(item.thumbnail || ''),
      matchviewUrl: String(item.matchviewUrl || ''),
      embedUrl,
      videoTitle: String(firstVideo?.title || 'Highlights'),
    });
  }

  const sliced = highlights.slice(0, 24);
  setCached(cacheKey, sliced, 120_000);
  return sliced;
}

export async function fetchFootballNews(): Promise<NewsArticle[]> {
  const cacheKey = 'news:all';
  const cached = getCached<NewsArticle[]>(cacheKey);
  if (cached) return cached;

  const res = await fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/all/news', {
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return [];

  const data = await res.json();
  const rawArticles: any[] = Array.isArray(data?.articles) ? data.articles : [];
  const articles: NewsArticle[] = rawArticles
    .filter((a) => a?.headline && a?.links?.web?.href)
    .slice(0, 8)
    .map((a, idx) => ({
      id: String(a.id || idx),
      headline: String(a.headline),
      description: String(a.description || ''),
      published: String(a.published || ''),
      imageUrl: typeof a.images?.[0]?.url === 'string' ? a.images[0].url : undefined,
      url: String(a.links.web.href),
      category: String(a.type || 'News'),
    }));

  setCached(cacheKey, articles, 120_000);
  return articles;
}
