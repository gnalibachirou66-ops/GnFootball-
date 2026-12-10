export type MatchState = 'pre' | 'in' | 'post';

export interface TeamSide {
  id: string;
  name: string;
  shortName: string;
  abbreviation: string;
  logo: string;
  score: string;
  winner?: boolean;
  form?: string;
  color?: string;
}

export interface BroadcastInfo {
  market: string;
  names: string[];
}

export interface FootballMatch {
  id: string;
  leagueSlug: string;
  leagueName: string;
  date: string;
  name: string;
  shortName: string;
  state: MatchState;
  statusDetail: string;
  shortDetail: string;
  clock: string;
  period: number;
  venue?: string;
  city?: string;
  attendance?: number;
  home: TeamSide;
  away: TeamSide;
  broadcasts: BroadcastInfo[];
  highlightsCount?: number;
}

export interface MatchKeyEvent {
  id: string;
  type: string;
  text: string;
  clock: string;
  period: number;
  scoringPlay: boolean;
  teamId?: string;
  teamName?: string;
  participants: string[];
}

export interface MatchCommentaryItem {
  id: string;
  clock: string;
  text: string;
  playType?: string;
}

export interface TeamStatItem {
  name: string;
  label: string;
  homeValue: string;
  awayValue: string;
}

export interface RosterPlayer {
  id: string;
  name: string;
  jersey: string;
  position: string;
  starter: boolean;
  subbedIn?: boolean;
  subbedOut?: boolean;
}

export interface TeamRoster {
  teamId: string;
  teamName: string;
  formation: string;
  players: RosterPlayer[];
}

export interface MatchCenterDetail {
  id: string;
  leagueSlug: string;
  leagueName: string;
  date: string;
  state: MatchState;
  statusDetail: string;
  clock: string;
  venue?: string;
  attendance?: number;
  home: TeamSide;
  away: TeamSide;
  broadcasts: BroadcastInfo[];
  keyEvents: MatchKeyEvent[];
  commentary: MatchCommentaryItem[];
  stats: TeamStatItem[];
  rosters: TeamRoster[];
}

export interface LiveChannel {
  id: string;
  name: string;
  country: string;
  language: string;
  category: string;
  quality: string;
  description: string;
  streamUrl: string;
  proxyRequired: boolean;
  accentLabel: string;
}

export interface VideoHighlight {
  id: string;
  title: string;
  competition: string;
  date: string;
  thumbnail: string;
  matchviewUrl: string;
  embedUrl: string;
  videoTitle: string;
}

export interface NewsArticle {
  id: string;
  headline: string;
  description: string;
  published: string;
  imageUrl?: string;
  url: string;
  category: string;
}

export interface StandingEntry {
  rank: number;
  teamId: string;
  teamName: string;
  teamShortName: string;
  logo: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  note?: string;
}

export interface LeagueOption {
  slug: string;
  label: string;
  shortLabel: string;
  hasStandings: boolean;
}
