import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import type {
  FootballMatch,
  LiveChannel,
  MatchCenterDetail,
  MatchKeyEvent,
  MatchCommentaryItem,
  NewsArticle,
  StandingEntry,
  TeamStatItem,
  TeamRoster,
  VideoHighlight,
} from './src/types/football.ts';

const PORT = 3000;

// Lightweight in-memory TTL cache to keep public sports API responses fast and resilient
const apiCache = new Map<string, { expiresAt: number; payload: unknown }>();
function getCached<T>(key: string): T | null {
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    apiCache.delete(key);
    return null;
  }
  return entry.payload as T;
}
function setCached(key: string, payload: unknown, ttlMs: number): void {
  if (apiCache.size > 200) {
    const oldestKey = apiCache.keys().next().value;
    if (oldestKey) apiCache.delete(oldestKey);
  }
  apiCache.set(key, { expiresAt: Date.now() + ttlMs, payload });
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

const LIVE_CHANNELS: LiveChannel[] = [
  {
    id: 'cbs-golazo',
    name: 'CBS Sports Golazo Network',
    country: 'US',
    language: 'English',
    category: 'Live Studio & Matchday',
    quality: '720p HD',
    description: '24/7 football coverage, Champions League shows, Serie A & NWSL live feeds.',
    streamUrl: 'https://dai.google.com/linear/hls/event/7f3Wv6f7QEKfQna22jHqLQ/master.m3u8',
    proxyRequired: true,
    accentLabel: '24/7 Live',
  },
  {
    id: 'mutv-uk',
    name: 'MUTV (Manchester United)',
    country: 'UK',
    language: 'English',
    category: 'Official Club TV',
    quality: '1080p Full HD',
    description: 'Official Manchester United 24/7 club channel: live matchday build-up, Academy games & classic matches.',
    streamUrl: 'https://fastly.live.brightcove.com/6374054671112/eu-west-1/6058004203001/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJob3N0IjoiYXplMnp5LmVncmVzcy55ODN1ZWIiLCJhY2NvdW50X2lkIjoiNjA1ODAwNDIwMzAwMSIsImVobiI6ImZhc3RseS5saXZlLmJyaWdodGNvdmUuY29tIiwiaXNzIjoiYmxpdmUtcGxheWJhY2stc291cmNlLWFwaSIsInN1YiI6InBhdGhtYXB0b2tlbiIsImF1ZCI6WyI2MDU4MDA0MjAzMDAxIl0sImp0aSI6IjYzNzQwNTQ2NzExMTIifQ.3FmuTna3DAmY7xlhK5fk6LMrosrtrR5VsU2QOgYO5y4/playlist-hls.m3u8',
    proxyRequired: false,
    accentLabel: 'Club 1080p',
  },
  {
    id: 'real-madrid-en',
    name: 'Real Madrid TV English',
    country: 'ES',
    language: 'English',
    category: 'Club Broadcast',
    quality: '720p HD',
    description: 'Official Real Madrid CF English broadcast: training, youth matches, and classic games.',
    streamUrl: 'https://rmtv.akamaized.net/hls/live/2043154/rmtv-en-web/bitrate_3.m3u8',
    proxyRequired: false,
    accentLabel: 'Official Club',
  },
  {
    id: 'bein-xtra',
    name: 'beIN SPORTS XTRA',
    country: 'US',
    language: 'English',
    category: 'Live Football & Leagues',
    quality: '1080p Full HD',
    description: 'Free-to-air live international football, Ligue 1, Süper Lig, and match highlights.',
    streamUrl: 'https://bein-xtra-bein.amagi.tv/playlist.m3u8',
    proxyRequired: true,
    accentLabel: '1080p Feed',
  },
  {
    id: 'fifa-plus',
    name: 'FIFA+ Live',
    country: 'UK',
    language: 'English',
    category: 'Global Football',
    quality: '720p HD',
    description: 'FIFA live tournaments, qualifiers, archival World Cup finals, and documentaries.',
    streamUrl: 'https://a62dad94.wurl.com/master/f36d25e7e52f1ba8d7e56eb859c636563214f541/UmFrdXRlblRWLWV1X0ZJRkFQbHVzRW5nbGlzaF9ITFM/playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'FIFA Official',
  },
  {
    id: 'lequipe-fr',
    name: "L'Équipe Live",
    country: 'FR',
    language: 'French',
    category: 'Live Football & Sports',
    quality: '1080p Full HD',
    description: 'French national sports television featuring live football matches, analysis, and studio debates.',
    streamUrl: 'https://dq37unyetkpcz.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-m04j89j7k5gtp/LEquipe_FR.m3u8',
    proxyRequired: true,
    accentLabel: 'FR 1080p',
  },
  {
    id: 'crtv-sports',
    name: 'CRTV Sports & Entertainment',
    country: 'CM',
    language: 'French / English',
    category: 'African & Global Football',
    quality: '720p HD',
    description: 'Cameroon national sports broadcast covering CAF competitions, Indomitable Lions & global football.',
    streamUrl: 'https://live1.acangroup.org:1929/publiclive/crtv_sport/playlist.m3u8',
    proxyRequired: false,
    accentLabel: 'AFCON / Global',
  },
  {
    id: 'mpira-tv',
    name: 'Mpira TV',
    country: 'MW',
    language: 'English',
    category: 'Live Football',
    quality: '720p HD',
    description: 'Dedicated football channel with live matches, African club football, and studio coverage.',
    streamUrl: 'https://dm5q5evajzvnz.cloudfront.net/v1/manifest/3722c60a815c199d9c0ef36c5b73da68a62b09d1/pb-svz5xbnmxjdsz/93a2b497-526d-4838-8e13-a059766eecb5/0.m3u8',
    proxyRequired: true,
    accentLabel: 'Football TV',
  },
  {
    id: 'qazsport',
    name: 'QazSport',
    country: 'KZ',
    language: 'Global (KZ / RU)',
    category: 'European & World Football',
    quality: '1080p Full HD',
    description: 'Free-to-air national sports broadcaster airing UEFA Champions League, Europa League & qualifiers.',
    streamUrl: 'https://qazsporttv-stream.qazcdn.com/qazsporttv/qazsporttv/playlist.m3u8',
    proxyRequired: false,
    accentLabel: 'UCL / Free',
  },
  {
    id: 'bein-xtra-es',
    name: 'beIN SPORTS XTRA en Español',
    country: 'US',
    language: 'Spanish',
    category: 'Live Football & Leagues',
    quality: '1080p Full HD',
    description: 'Spanish-language live football matches, Copa Libertadores, and studio analysis.',
    streamUrl: 'https://dc1644a9jazgj.cloudfront.net/beIN_Sports_Xtra_Espanol.m3u8',
    proxyRequired: true,
    accentLabel: '1080p ES',
  },
  {
    id: 'real-madrid-es',
    name: 'Real Madrid TV Español',
    country: 'ES',
    language: 'Spanish',
    category: 'Club Broadcast',
    quality: '720p HD',
    description: 'Official Real Madrid CF Spanish broadcast with live Valdebebas coverage.',
    streamUrl: 'https://rmtv.akamaized.net/hls/live/2043153/rmtv-es-web/master.m3u8',
    proxyRequired: false,
    accentLabel: 'Official Club',
  },
  {
    id: 'fifa-plus-women',
    name: 'FIFA+ Women',
    country: 'UK',
    language: 'English',
    category: "Women's Football",
    quality: '720p HD',
    description: "Dedicated 24/7 stream for women's international fixtures and FIFA competitions.",
    streamUrl: 'https://cffda8ff.wurl.com/master/f36d25e7e52f1ba8d7e56eb859c636563214f541/U2Ftc3VuZy1nYl9GSUZBUGx1c3dvbWVuX0hMUw/playlist.m3u8',
    proxyRequired: true,
    accentLabel: "Women's Live",
  },
  {
    id: 'inter-tv',
    name: 'Inter TV',
    country: 'IT',
    language: 'Italian / English',
    category: 'Club Broadcast',
    quality: '720p HD',
    description: 'FC Internazionale Milano official channel featuring Primavera live games and recaps.',
    streamUrl: 'https://d3k8wzt41aflvx.cloudfront.net/INTERTV/Live.m3u8',
    proxyRequired: true,
    accentLabel: 'Serie A Club',
  },
  {
    id: 'radio-tv-serie-a',
    name: 'Radio TV Serie A',
    country: 'IT',
    language: 'Italian',
    category: 'League Official',
    quality: 'HD Live',
    description: 'Official Lega Serie A live studio broadcast with matchday coverage and commentary.',
    streamUrl: 'https://tinyurl.com/RadioTVSerieA',
    proxyRequired: true,
    accentLabel: 'Serie A Live',
  },
  {
    id: 'tyc-sports',
    name: 'TyC Sports Internacional',
    country: 'AR',
    language: 'Spanish',
    category: 'South American Football',
    quality: '1080p Full HD',
    description: 'Argentine Primera División coverage, Copa Argentina highlights, and CONMEBOL qualifiers talk.',
    streamUrl: 'https://amg26268-amg26268c14-freelivesports-emea-10267.playouts.now.amagi.tv/ts-us-e2-n2/playlist/amg26268-sportsstudio-tycsports-freelivesportsemea/playlist.m3u8',
    proxyRequired: false,
    accentLabel: 'ARG Live',
  },
  {
    id: 'fox-deportes',
    name: 'FOX Deportes',
    country: 'US',
    language: 'Spanish',
    category: 'Live Football & Leagues',
    quality: '720p HD',
    description: 'Spanish-language Liga MX, MLS, and international football broadcasts and studio shows.',
    streamUrl: 'https://live-manifest.production-public.tubi.io/live/d906efca-1302-4e29-b0d9-9a1d7a305d69/playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'ES HD',
  },
  {
    id: 'nbc-sports-now',
    name: 'NBC Sports NOW',
    country: 'US',
    language: 'English',
    category: 'Premier League Studio',
    quality: '1080p Full HD',
    description: 'Live Premier League analysis, matchday wrap-ups, and football studio coverage.',
    streamUrl: 'https://d4whmvwm0rdvi.cloudfront.net/10007/99993008/hls/master.m3u8?ads.xumo_channelId=99993008',
    proxyRequired: true,
    accentLabel: 'EPL Studio',
  },
  {
    id: 'ftf-sports',
    name: 'FTF Sports',
    country: 'US',
    language: 'English',
    category: 'Live Football & Highlights',
    quality: '720p HD',
    description: 'For The Fans live soccer matches, club features, and international football reels.',
    streamUrl: 'https://1593604785.rsc.cdn77.org/FTF/FTF_SCTE.m3u8',
    proxyRequired: false,
    accentLabel: 'Free Live',
  },
  {
    id: 'premier-sports',
    name: 'Premier Sports',
    country: 'PH',
    language: 'English',
    category: 'Live Football & Leagues',
    quality: '1080p Full HD',
    description: 'International club football, cup competitions, and daily sports programming.',
    streamUrl: 'https://amg19223-amg19223c3-amgplt0351.playout.now3.amagi.tv/playlist/amg19223-amg19223c3-amgplt0351/playlist.m3u8',
    proxyRequired: false,
    accentLabel: '1080p HD',
  },
  {
    id: 'htspor-tv',
    name: 'HTSpor TV',
    country: 'TR',
    language: 'Global (Turkish)',
    category: 'Turkish & Euro Football',
    quality: '1080p Full HD',
    description: 'Turkish Süper Lig analysis, live football programs, and European matchday coverage.',
    streamUrl: 'https://ciner.daioncdn.net/ht-spor/ht-spor.m3u8?app=web',
    proxyRequired: true,
    accentLabel: 'Süper Lig',
  },
  {
    id: 'tvr-sport',
    name: 'TVR Sport',
    country: 'RO',
    language: 'Global (Romanian)',
    category: 'European Sports & Football',
    quality: '1080p Full HD',
    description: 'Romanian public sports channel featuring live football, international tournaments, and studio shows.',
    streamUrl: 'https://tvr-sport.lg.mncdn.com/tvrsport/smil:tvrsport.smil/playlist.m3u8',
    proxyRequired: false,
    accentLabel: 'EU Free',
  },
  {
    id: 'jordan-sport',
    name: 'Jordan Sport',
    country: 'JO',
    language: 'Global (Arabic)',
    category: 'Arab & Asian Football',
    quality: '1080p Full HD',
    description: 'Live Jordanian Pro League, AFC tournaments, and international Arab football coverage.',
    streamUrl: 'https://jrtv-live.ercdn.net/jordansporthd/jordansporthd.m3u8',
    proxyRequired: false,
    accentLabel: 'MENA Free',
  },
  {
    id: 'ktv-sport',
    name: 'KTV Sport',
    country: 'KW',
    language: 'Global (Arabic)',
    category: 'Gulf & Asian Football',
    quality: '1080p Full HD',
    description: 'Kuwait Television Sport channel airing live Gulf football leagues and cup competitions.',
    streamUrl: 'https://kwtspta.cdn.mangomolo.com/sp/smil:sp.stream.smil/chunklist.m3u8',
    proxyRequired: false,
    accentLabel: 'Gulf Live',
  },
  {
    id: 'oman-sports',
    name: 'Oman Sports TV',
    country: 'OM',
    language: 'Global (Arabic)',
    category: 'Gulf & Asian Football',
    quality: '720p HD',
    description: 'Oman Professional League live matches, national team qualifiers, and AFC highlights.',
    streamUrl: 'https://partneta.cdn.mgmlcdn.com/omsport/smil:omsport.stream.smil/chunklist.m3u8',
    proxyRequired: false,
    accentLabel: 'AFC Live',
  },
  {
    id: 'dazn-heldinnen',
    name: 'DAZN Heldinnen',
    country: 'DE',
    language: 'Global (German)',
    category: "Women's Football",
    quality: '720p HD',
    description: "UEFA Women's Champions League replays, highlights, and European women's club football.",
    streamUrl: 'https://jmp2.uk/plu-64afe50c5dc16600087f3227.m3u8',
    proxyRequired: true,
    accentLabel: 'UWCL Live',
  },
  {
    id: 'pluto-deportes',
    name: 'Pluto TV Deportes',
    country: 'US',
    language: 'Spanish',
    category: 'Live Football & Leagues',
    quality: '720p HD',
    description: 'Free 24/7 Spanish sports and football programming across Latin America and the US.',
    streamUrl: 'https://jmp2.uk/plu-5dcde07af1c85b0009b18651.m3u8',
    proxyRequired: true,
    accentLabel: 'Free TV',
  },
  {
    id: 'pluto-esportes',
    name: 'Pluto TV Esportes',
    country: 'BR',
    language: 'Global (Portuguese)',
    category: 'Brazilian Football',
    quality: '720p HD',
    description: '24/7 Brazilian sports and football highlights, match replays, and studio coverage.',
    streamUrl: 'https://jmp2.uk/plu-5f32d2db0af67400077f29c4.m3u8',
    proxyRequired: true,
    accentLabel: 'BR Live',
  },
  {
    id: 'eurosport-1',
    name: 'Eurosport 1',
    country: 'FR',
    language: 'French / Global',
    category: 'European Football & Sports',
    quality: '1080p Full HD',
    description: 'Pan-European live sports broadcaster covering cup football, international tournaments, and highlights.',
    streamUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/eurosport_1/live.livx/playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'EU 1080p',
  },
  {
    id: 'eurosport-2',
    name: 'Eurosport 2',
    country: 'FR',
    language: 'French / Global',
    category: 'European Football & Sports',
    quality: '1080p Full HD',
    description: 'Second pan-European live feed featuring football cups, youth internationals, and daily sports.',
    streamUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/eurosport_2/live.livx/playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'EU 1080p',
  },
  {
    id: 'sport1-de',
    name: 'Sport1 Germany',
    country: 'DE',
    language: 'Global (German)',
    category: 'German Football & Cups',
    quality: '1080p Full HD',
    description: 'German free-to-air sports channel featuring Bundesliga talk, 2. Bundesliga, and DFB-Pokal coverage.',
    streamUrl: 'https://r.eu.cdn-redge.media/livehls/oeu/mt/live/sport1/live.livx/playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'DE Live',
  },
  {
    id: 'fck-lovinderne',
    name: 'FCK Løvinderne TV',
    country: 'DK',
    language: 'Global (Danish)',
    category: 'Official Club TV',
    quality: '720p HD',
    description: "FC København women's football channel featuring match replays, training, and club exclusives.",
    streamUrl: 'https://jmp2.uk/plu-68ac5403de4a734954b5ab75.m3u8',
    proxyRequired: true,
    accentLabel: 'FCK Club',
  },
  {
    id: 'orf-sport-plus',
    name: 'ORF Sport+',
    country: 'AT',
    language: 'Global (German)',
    category: 'Austrian & Euro Football',
    quality: '720p HD',
    description: 'Austrian national public sports channel airing ÖFB Cup football, youth internationals & live sports.',
    streamUrl: 'https://test02.mdn.ors.at/orf/orfs/qxa/manifest.m3u8',
    proxyRequired: true,
    accentLabel: 'AT Free',
  },
  {
    id: 'bahrain-sports-1',
    name: 'Bahrain Sports 1',
    country: 'BH',
    language: 'Global (Arabic)',
    category: 'Gulf & Asian Football',
    quality: '1080p Full HD',
    description: 'Free-to-air Bahraini Premier League live matches, Gulf Cup, and AFC Asian competitions.',
    streamUrl: 'https://5c7b683162943.streamlock.net/live/ngrp:sportsone_all/playlist.m3u8',
    proxyRequired: false,
    accentLabel: 'MENA 1080p',
  },
  {
    id: 'bahrain-sports-2',
    name: 'Bahrain Sports 2',
    country: 'BH',
    language: 'Global (Arabic)',
    category: 'Gulf & Asian Football',
    quality: '1080p Full HD',
    description: 'Secondary live sports broadcast from Bahrain TV covering regional football & club tournaments.',
    streamUrl: 'https://5c7b683162943.streamlock.net/live/ngrp:bahrainsportstwo_all/playlist.m3u8',
    proxyRequired: false,
    accentLabel: 'MENA Live',
  },
  {
    id: 'ktv-sport-plus',
    name: 'KTV Sport Plus',
    country: 'KW',
    language: 'Global (Arabic)',
    category: 'Gulf & Asian Football',
    quality: '1080p Full HD',
    description: 'Kuwait Sport Plus second live feed for simultaneous football fixtures and Asian qualifiers.',
    streamUrl: 'https://kwtsplta.cdn.mangomolo.com/spl/smil:spl.stream.smil/chunklist.m3u8',
    proxyRequired: false,
    accentLabel: 'Gulf HD',
  },
  {
    id: 'five-gold',
    name: '5Gold Classic Football',
    country: 'IL',
    language: 'Global (Hebrew)',
    category: 'Classic & Euro Football',
    quality: '1080p Full HD',
    description: 'Classic UEFA Champions League, World Cup matches, and historic football broadcasts 24/7.',
    streamUrl: 'https://r.il.cdn-redge.media/livehls/oil/freetv/live/sport_5_gold/live.livx/playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'Classic 1080p',
  },
  {
    id: 'one-2',
    name: 'ONE 2 Football',
    country: 'IL',
    language: 'Global (Hebrew)',
    category: 'Live European Leagues',
    quality: '1080p Full HD',
    description: 'European domestic leagues, La Liga & Serie A magazine shows, and live football coverage.',
    streamUrl: 'https://r.il.cdn-redge.media/livehls/oil/freetv/live/one_2/live.livx/playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'Euro Leagues',
  },
  {
    id: 'premier-sports-2',
    name: 'Premier Sports 2',
    country: 'PH',
    language: 'English',
    category: 'Live Football & Leagues',
    quality: '1080p Full HD',
    description: 'Secondary Premier Sports live feed for simultaneous international football and sports.',
    streamUrl: 'https://amg19223-amg19223c4-amgplt0351.playout.now3.amagi.tv/playlist/amg19223-amg19223c4-amgplt0351/playlist.m3u8',
    proxyRequired: false,
    accentLabel: '1080p HD',
  },
  {
    id: 'pluto-tv-sport-eu',
    name: 'Pluto TV Sport Europe',
    country: 'DE',
    language: 'Global (European)',
    category: 'European Sports & Football',
    quality: '720p HD',
    description: 'Free 24/7 European sports broadcast with football highlights, matchday shows, and documentaries.',
    streamUrl: 'https://jmp2.uk/plu-608030eff4b6f70007e1684c.m3u8',
    proxyRequired: true,
    accentLabel: 'EU Free',
  },
  {
    id: 'stadium-us',
    name: 'Stadium Live Sports',
    country: 'US',
    language: 'English',
    category: 'Live Sports & Soccer',
    quality: '720p HD',
    description: '24/7 live collegiate soccer, sports news desk, and North American matchday coverage.',
    streamUrl: 'https://wurl120sports.global.transmit.live/hls/679a907dce42a042c23ace37/v1/stadium_gracenote/samsung_us/latest/main/hls/playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'US Free',
  },
  {
    id: 'realitatea-sportiva',
    name: 'Realitatea Sportivă',
    country: 'RO',
    language: 'Global (Romanian)',
    category: 'Romanian & Euro Football',
    quality: '720p HD',
    description: '24/7 Romanian Liga I football debate, European club news, and live studio coverage.',
    streamUrl: 'https://stream.realitatea.net/realitatea/sportiva_md/ts:playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'RO Live',
  },
  {
    id: 'itv-deportes',
    name: 'ITV Deportes México',
    country: 'MX',
    language: 'Spanish',
    category: 'Mexican & Latin Football',
    quality: '720p HD',
    description: 'Mexican football talk, Liga MX coverage, and Latin American sports programming.',
    streamUrl: 'https://thm-it-roku.otteravision.com/thm/it/it.m3u8',
    proxyRequired: true,
    accentLabel: 'MX Live',
  },
  {
    id: 'talksport-uk',
    name: 'talkSPORT Live',
    country: 'UK',
    language: 'English',
    category: 'Premier League & Talk',
    quality: '1080p Full HD',
    description: 'UK live football radio-television broadcast with Premier League commentary, debates, and matchday build-up.',
    streamUrl: 'https://af7a8b4e.wurl.com/master/f36d25e7e52f1ba8d7e56eb859c636563214f541/TEctZ2JfdGFsa1NQT1JUX0hMUw/playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'UK Football',
  },
  {
    id: 'tivibu-spor',
    name: 'Tivibu Spor HD',
    country: 'TR',
    language: 'Global (Turkish)',
    category: 'European & Turkish Football',
    quality: '1080p Full HD',
    description: 'Turkish sports broadcaster featuring European club highlights, football studio shows, and live fixtures.',
    streamUrl: 'https://raw.githubusercontent.com/yaskar661-lgtm/stream/refs/heads/main/filbox/tivibusporhd.m3u8',
    proxyRequired: true,
    accentLabel: 'TR 1080p',
  },
  {
    id: 'fox-sports-news',
    name: 'Fox Sports News',
    country: 'AU',
    language: 'English',
    category: '24/7 Sports & Football Desk',
    quality: '1080p Full HD',
    description: '24/7 live sports breaking news desk covering Premier League, A-League, Champions League & world football.',
    streamUrl: 'https://skynewsau-live-premium.akamaized.net/hls/live/2105307/foxsportsnews/live_1080p.m3u8',
    proxyRequired: false,
    accentLabel: 'AU 1080p',
  },
  {
    id: 'tap-sports',
    name: 'TAP Sports',
    country: 'PH',
    language: 'English',
    category: 'Live Football & Sports',
    quality: '1080p Full HD',
    description: 'Asian & international live sports channel airing football competitions, studio analysis, and highlights.',
    streamUrl: 'https://amg19223-amg19223c2-amgplt0351.playout.now3.amagi.tv/playlist/amg19223-amg19223c2-amgplt0351/playlist.m3u8',
    proxyRequired: false,
    accentLabel: 'Asia 1080p',
  },
  {
    id: 'tr-sport-it',
    name: 'TR Sport Italia',
    country: 'IT',
    language: 'Italian',
    category: 'Italian Football & Regional Sport',
    quality: '720p HD',
    description: 'Italian regional sports TV covering Serie C, Serie D, youth football, and local stadium debates.',
    streamUrl: 'https://livetr.teleromagna.it/mia/live/playlist.m3u8',
    proxyRequired: false,
    accentLabel: 'IT Live',
  },
  {
    id: 'trace-sport-stars',
    name: 'Trace Sport Stars',
    country: 'FR',
    language: 'English / French',
    category: 'Football Stars & Docs',
    quality: '1080p Full HD',
    description: 'Global sports lifestyle & football documentary network profiling international players and tournaments.',
    streamUrl: 'https://lightning-tracesport-samsungau.amagi.tv/playlist.m3u8',
    proxyRequired: true,
    accentLabel: 'Global TV',
  },
  {
    id: 'pluto-sport-nordic',
    name: 'Pluto TV Sport Nordic',
    country: 'SE',
    language: 'Global (Nordic)',
    category: 'European Sports & Football',
    quality: '720p HD',
    description: '24/7 Nordic sports and football broadcast with highlights, matchday features, and documentaries.',
    streamUrl: 'https://jmp2.uk/plu-6357f3de3643ba0007bc0b50.m3u8',
    proxyRequired: true,
    accentLabel: 'Nordic Free',
  },
  {
    id: 'sport-uz',
    name: 'Sport TV Uzbekistan',
    country: 'UZ',
    language: 'Global (Uzbek / RU)',
    category: 'Asian & World Football',
    quality: '720p HD',
    description: 'National sports television covering AFC Champions League, Uzbekistan Super League & FIFA qualifiers.',
    streamUrl: 'https://stream8.cinerama.uz/1004/tracks-v1a1/mono.m3u8',
    proxyRequired: false,
    accentLabel: 'AFC Live',
  },
  {
    id: 'turkmenistan-sport',
    name: 'Turkmenistan Sport',
    country: 'TM',
    language: 'Global (Turkmen)',
    category: 'European & Asian Football',
    quality: '720p HD',
    description: 'Free-to-air national sports channel airing top European leagues, AFC matches, and world sports.',
    streamUrl: 'https://alpha.tv.online.tm/hls/ch004.m3u8',
    proxyRequired: true,
    accentLabel: 'Global Free',
  },
  {
    id: 'swerve-sports',
    name: 'Swerve Sports',
    country: 'US',
    language: 'English',
    category: "Women's Football & Sports",
    quality: '720p HD',
    description: "24/7 free women's sports network featuring live matches, soccer recaps, and athlete spotlights.",
    streamUrl: 'https://a-cdn.klowdtv.com/live3/swervewomenssports_720p/playlist.m3u8',
    proxyRequired: false,
    accentLabel: "Women's TV",
  },
  {
    id: 'red-bull-tv',
    name: 'Red Bull TV',
    country: 'AT',
    language: 'English',
    category: 'Global Sports & Events',
    quality: '1080p Full HD',
    description: 'International live sports events, freestyle football, and world-class sports documentaries.',
    streamUrl: 'https://db34cc6127ac459db55cab5f97cd66b9.mediatailor.us-west-2.amazonaws.com/v1/master/ba62fe743df0fe93366eba3a257d792884136c7f/LINEAR-680-WORBAUENFAST-WHALETVPLUS/680/whaletvplus/hls/master/playlist.m3u8',
    proxyRequired: true,
    accentLabel: '1080p Global',
  },
  {
    id: 't-sports-7',
    name: 'T Sports 7',
    country: 'TH',
    language: 'Global (Thai)',
    category: 'Asian Football & Live Sport',
    quality: '720p HD',
    description: 'Thai national sports television covering ASEAN football, AFC fixtures, and regional tournaments.',
    streamUrl: 'https://live-us1.thaimomo.com/live-as/chtsport-1/playlist.m3u8',
    proxyRequired: false,
    accentLabel: 'ASEAN Live',
  },
];

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    ) {
      return true;
    }
  }
  return false;
}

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

function rewriteM3u8Playlist(playlistText: string, finalUpstreamUrl: string): string {
  const baseUrl = new URL(finalUpstreamUrl);
  const proxyFor = (rawRef: string): string => {
    const resolved = new URL(rawRef, baseUrl).toString();
    return `/api/hls-proxy?url=${encodeURIComponent(resolved)}`;
  };

  return playlistText
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        // Rewrite URI="..." inside tags like #EXT-X-KEY, #EXT-X-MEDIA, #EXT-X-MAP
        return line.replace(/URI="([^"]+)"/g, (_match, uriVal) => {
          try {
            return `URI="${proxyFor(uriVal)}"`;
          } catch {
            return `URI="${uriVal}"`;
          }
        });
      }
      try {
        return proxyFor(trimmed);
      } catch {
        return line;
      }
    })
    .join('\n');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());

  // 1. Live free-to-air football channels
  app.get('/api/channels', (_req: Request, res: Response) => {
    res.json({ channels: LIVE_CHANNELS });
  });

  // 2. Secure HLS proxy for channels without CORS headers
  app.get('/api/hls-proxy', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ error: 'Invalid stream URL parameter.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Malformed stream URL.' });
      return;
    }

    if (parsed.protocol !== 'https:' || isPrivateOrBlockedHost(parsed.hostname)) {
      res.status(403).json({ error: 'Blocked upstream stream host.' });
      return;
    }

    try {
      const upstream = await fetch(parsed.toString(), {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; TouchlineStream/1.0)',
          Accept: '*/*',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(10000),
      });

      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `Upstream returned ${upstream.status}` });
        return;
      }

      const finalUrl = upstream.url || parsed.toString();
      const finalParsed = new URL(finalUrl);
      if (finalParsed.protocol !== 'https:' || isPrivateOrBlockedHost(finalParsed.hostname)) {
        res.status(403).json({ error: 'Redirect to blocked host.' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
      const isPlaylist =
        contentType.toLowerCase().includes('mpegurl') ||
        finalParsed.pathname.toLowerCase().endsWith('.m3u8') ||
        parsed.pathname.toLowerCase().endsWith('.m3u8');

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', isPlaylist ? 'no-cache, no-store' : 'public, max-age=30');

      if (isPlaylist) {
        const text = await upstream.text();
        if (text.trimStart().startsWith('#EXTM3U')) {
          const rewritten = rewriteM3u8Playlist(text, finalUrl);
          res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
          res.send(rewritten);
          return;
        }
        res.setHeader('Content-Type', contentType);
        res.send(text);
        return;
      }

      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.setHeader('Content-Type', contentType);
      res.send(buffer);
    } catch (err: any) {
      res.status(502).json({ error: 'Unable to reach live stream feed.' });
    }
  });

  // 3. Live & scheduled matches from ESPN Public Soccer API
  app.get('/api/matches', async (req: Request, res: Response) => {
    const leagueParam = typeof req.query.league === 'string' ? req.query.league : 'all';
    const league = ALLOWED_LEAGUES.has(leagueParam) ? leagueParam : 'all';
    const datesParam = typeof req.query.dates === 'string' && /^\d{8}$/.test(req.query.dates) ? req.query.dates : '';
    const cacheKey = `matches:${league}:${datesParam || 'today'}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const qs = datesParam ? `?dates=${datesParam}` : '';
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard${qs}`;
      const upstream = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Failed to fetch match schedule.' });
        return;
      }
      const data = await upstream.json();
      const events: any[] = Array.isArray(data?.events) ? data.events : [];
      const matches = events
        .map((ev) => normalizeEspnEvent(ev, league))
        .filter((m): m is FootballMatch => m !== null);

      // Sort: live ('in') first, then upcoming ('pre') chronologically, then finished ('post')
      const stateOrder: Record<string, number> = { in: 0, pre: 1, post: 2 };
      matches.sort((a, b) => {
        const diff = stateOrder[a.state] - stateOrder[b.state];
        if (diff !== 0) return diff;
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      });

      const payload = {
        league,
        day: data?.day?.date || null,
        matches,
      };
      setCached(cacheKey, payload, 15_000);
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Unable to load matches from public sports feed.' });
    }
  });

  // 4. Full Match Center Summary (commentary, events, stats, lineups)
  app.get('/api/match/:eventId', async (req: Request, res: Response) => {
    const eventId = req.params.eventId;
    if (!/^\d+$/.test(eventId)) {
      res.status(400).json({ error: 'Invalid match ID.' });
      return;
    }

    const leagueParam = typeof req.query.league === 'string' ? req.query.league : 'all';
    const league = ALLOWED_LEAGUES.has(leagueParam) ? leagueParam : 'all';

    try {
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/summary?event=${eventId}`;
      const upstream = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Match details unavailable.' });
        return;
      }
      const sum = await upstream.json();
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

      const detail: MatchCenterDetail = {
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

      res.json(detail);
    } catch {
      res.status(502).json({ error: 'Unable to fetch match center data.' });
    }
  });

  // 5. League Standings from ESPN Public API
  app.get('/api/standings/:league', async (req: Request, res: Response) => {
    const leagueParam = req.params.league;
    const league = ALLOWED_LEAGUES.has(leagueParam) && leagueParam !== 'all' ? leagueParam : 'eng.1';
    const cacheKey = `standings:${league}`;
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const url = `https://site.api.espn.com/apis/v2/sports/soccer/${league}/standings`;
      const upstream = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Standings unavailable for this competition.' });
        return;
      }
      const data = await upstream.json();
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
        league,
        leagueName: data?.children?.[0]?.name || formatSlugName(league),
        entries,
      };
      setCached(cacheKey, payload, 60_000);
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Unable to fetch league standings.' });
    }
  });

  // 6. Free Match Video Highlights from ScoreBat Public Video Feed
  app.get('/api/highlights', async (_req: Request, res: Response) => {
    const cacheKey = 'highlights:v3';
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const upstream = await fetch('https://www.scorebat.com/video-api/v3/', {
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Highlights feed unavailable.' });
        return;
      }
      const data = await upstream.json();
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

      const payload = { highlights: highlights.slice(0, 24) };
      setCached(cacheKey, payload, 120_000);
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Unable to load highlights feed.' });
    }
  });

  // 7. Live Football Headlines & Recaps from ESPN Public Soccer News API
  app.get('/api/news', async (_req: Request, res: Response) => {
    const cacheKey = 'news:all';
    const cached = getCached<unknown>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const upstream = await fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/all/news', {
        signal: AbortSignal.timeout(8000),
      });
      if (!upstream.ok) {
        res.status(502).json({ error: 'Football news feed unavailable.' });
        return;
      }
      const data = await upstream.json();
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

      const payload = { articles };
      setCached(cacheKey, payload, 120_000);
      res.json(payload);
    } catch {
      res.status(502).json({ error: 'Unable to load football headlines.' });
    }
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Touchline Live server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
