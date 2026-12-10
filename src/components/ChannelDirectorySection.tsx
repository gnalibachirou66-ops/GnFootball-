import React, { useMemo, useState } from 'react';
import { Play, Plus, Search, Star, Trash2 } from 'lucide-react';
import type { LiveChannel } from '../types/football';

interface ChannelDirectorySectionProps {
  channels: LiveChannel[];
  activeChannelId: string | null;
  favoriteChannelIds: string[];
  isShowingHighlight: boolean;
  onWatchChannel: (channel: LiveChannel) => void;
  onToggleFavoriteChannel: (id: string) => void;
  onAddCustomChannel: (name: string, url: string) => void;
  onRemoveCustomChannel: (id: string) => void;
}

type DirectoryGroup =
  | 'all'
  | 'favorites'
  | 'club'
  | 'europe'
  | 'americas'
  | 'mena_asia'
  | 'custom';

const EUROPE_CODES = new Set(['UK', 'ES', 'FR', 'IT', 'DE', 'RO', 'TR', 'AT', 'DK', 'SE', 'KZ', 'IL']);
const AMERICAS_CODES = new Set(['US', 'AR', 'BR', 'MX']);
const MENA_ASIA_CODES = new Set(['JO', 'KW', 'OM', 'BH', 'PH', 'AU', 'UZ', 'TM', 'TH', 'CM', 'MW']);

function matchesGroup(ch: LiveChannel, group: DirectoryGroup, favSet: Set<string>): boolean {
  if (group === 'all') return true;
  if (group === 'favorites') return favSet.has(ch.id);
  if (group === 'club') {
    const cat = ch.category.toLowerCase();
    return cat.includes('club') || ch.id.includes('real-madrid') || ch.id.includes('mutv') || ch.id.includes('inter-tv') || ch.id.includes('fck');
  }
  if (group === 'europe') return EUROPE_CODES.has(ch.country.toUpperCase());
  if (group === 'americas') return AMERICAS_CODES.has(ch.country.toUpperCase());
  if (group === 'mena_asia') return MENA_ASIA_CODES.has(ch.country.toUpperCase());
  if (group === 'custom') return ch.id.startsWith('custom-');
  return true;
}

export const ChannelDirectorySection: React.FC<ChannelDirectorySectionProps> = ({
  channels,
  activeChannelId,
  favoriteChannelIds,
  isShowingHighlight,
  onWatchChannel,
  onToggleFavoriteChannel,
  onAddCustomChannel,
  onRemoveCustomChannel,
}) => {
  const [selectedGroup, setSelectedGroup] = useState<DirectoryGroup>('all');
  const [languageFilter, setLanguageFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const favSet = useMemo(() => new Set(favoriteChannelIds), [favoriteChannelIds]);

  const channelIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    channels.forEach((c, idx) => map.set(c.id, idx + 1));
    return map;
  }, [channels]);

  const groupItems = useMemo(
    () =>
      (
        [
          { id: 'all', label: 'All Channels' },
          { id: 'favorites', label: 'Favorites' },
          { id: 'club', label: 'Official Club TV' },
          { id: 'europe', label: 'Europe & UK' },
          { id: 'americas', label: 'Americas' },
          { id: 'mena_asia', label: 'MENA, Africa & Asia' },
          { id: 'custom', label: 'Custom Streams' },
        ] as const
      ).map((item) => ({
        ...item,
        count: channels.filter((c) => matchesGroup(c, item.id, favSet)).length,
      })),
    [channels, favSet]
  );

  const filteredChannels = useMemo(() => {
    const q = query.trim().toLowerCase();
    return channels.filter((ch) => {
      if (!matchesGroup(ch, selectedGroup, favSet)) return false;
      if (languageFilter !== 'all') {
        const lang = ch.language.toLowerCase();
        if (languageFilter === 'english' && !lang.includes('english')) return false;
        if (languageFilter === 'french' && !lang.includes('french')) return false;
        if (languageFilter === 'spanish' && !lang.includes('spanish')) return false;
        if (languageFilter === 'italian' && !lang.includes('italian')) return false;
        if (languageFilter === 'global' && !lang.includes('global') && !lang.includes('custom')) return false;
      }
      if (q) {
        return (
          ch.name.toLowerCase().includes(q) ||
          ch.category.toLowerCase().includes(q) ||
          ch.country.toLowerCase().includes(q) ||
          ch.language.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [channels, selectedGroup, languageFilter, query, favSet]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customName.trim();
    const url = customUrl.trim();
    if (!name || !url) {
      setFormError('Enter both a channel name and HTTPS .m3u8 URL.');
      return;
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:') {
        setFormError('Only HTTPS stream URLs are supported.');
        return;
      }
    } catch {
      setFormError('Please enter a valid stream URL.');
      return;
    }
    onAddCustomChannel(name, url);
    setCustomName('');
    setCustomUrl('');
    setFormError(null);
    setShowAddForm(false);
  };

  return (
    <section id="channels" className="pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Channel Guide & Directory
          </h1>
          <p className="mt-1 text-sm text-slate-400 tabular-nums">
            {filteredChannels.length} of {channels.length} free-to-air channels · Organized by region, club, and broadcast language
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search channel, league, or country..."
              className="h-10 w-full rounded-lg border border-white/10 bg-[#121824] pr-3 pl-9 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            aria-label="Filter by broadcast language"
            className="h-10 rounded-lg border border-white/10 bg-[#121824] px-3 text-xs font-medium text-slate-200 focus:border-emerald-500 focus:outline-none cursor-pointer"
          >
            <option value="all">All Languages</option>
            <option value="english">English</option>
            <option value="french">French</option>
            <option value="spanish">Spanish</option>
            <option value="italian">Italian</option>
            <option value="global">Global / Other</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setFormError(null);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showAddForm ? 'Close Form' : 'Add Stream'}</span>
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="mt-4 grid grid-cols-1 gap-3 rounded-xl border border-white/[0.08] bg-[#121824] p-4 sm:grid-cols-12"
        >
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Channel name (e.g. Club TV)"
            className="h-10 rounded-lg border border-white/10 bg-[#0B0F17] px-3 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none sm:col-span-4"
          />
          <input
            type="url"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="https://example.com/live/playlist.m3u8"
            className="h-10 rounded-lg border border-white/10 bg-[#0B0F17] px-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none sm:col-span-6"
          />
          <button
            type="submit"
            className="h-10 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 sm:col-span-2 cursor-pointer"
          >
            Add & Watch
          </button>
          {formError && <p className="text-xs text-rose-400 sm:col-span-12">{formError}</p>}
        </form>
      )}

      {/* Separated Category Menu + Channel Directory Table */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Category Menu Sidebar */}
        <nav
          aria-label="Channel categories"
          className="lg:col-span-3 rounded-xl border border-white/[0.08] bg-[#121824] p-2"
        >
          <div className="px-3 py-2 text-xs font-semibold text-slate-400">
            Channel Categories
          </div>
          <div className="flex flex-row gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0 touchline-scroll">
            {groupItems.map((g) => {
              const isActive = selectedGroup === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGroup(g.id)}
                  className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-300 hover:bg-white/[0.05] hover:text-white'
                  }`}
                >
                  <span>{g.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isActive ? 'text-emerald-100' : 'text-slate-500'
                    }`}
                  >
                    {g.count}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Channel List (Phone) & Channel Table (Tablet / PC) */}
        <div className="lg:col-span-9 overflow-hidden rounded-xl border border-white/[0.08] bg-[#121824]">
          {filteredChannels.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-300">
                No channels found in this category.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Try switching categories, clearing search, or adding your own HTTPS .m3u8 stream.
              </p>
              {selectedGroup !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGroup('all');
                    setLanguageFilter('all');
                    setQuery('');
                  }}
                  className="mt-4 min-h-[40px] rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Show All Channels
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Phone Touch Cards (< md) */}
              <div className="divide-y divide-white/[0.06] md:hidden">
                {filteredChannels.map((ch) => {
                  const isActive = !isShowingHighlight && ch.id === activeChannelId;
                  const isFav = favSet.has(ch.id);
                  const isCustom = ch.id.startsWith('custom-');
                  const chNum = channelIndexMap.get(ch.id) ?? 0;

                  return (
                    <div
                      key={ch.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors ${
                        isActive ? 'bg-emerald-500/[0.09]' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onWatchChannel(ch)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                            {chNum}.
                          </span>
                          <span
                            className={`truncate text-sm font-semibold ${
                              isActive ? 'text-emerald-300' : 'text-slate-100'
                            }`}
                          >
                            {ch.name}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-400">
                          <span>{ch.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{ch.country}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ch.language}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{ch.quality}</span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteChannel(ch.id)}
                          aria-label={isFav ? `Remove ${ch.name} from Favorites` : `Add ${ch.name} to Favorites`}
                          className={`flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 transition-colors cursor-pointer ${
                            isFav
                              ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                              : 'bg-[#182030] text-slate-400'
                          }`}
                        >
                          <Star className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>

                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => onRemoveCustomChannel(ch.id)}
                            aria-label={`Remove ${ch.name}`}
                            className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-[#182030] text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onWatchChannel(ch)}
                          className={`inline-flex h-11 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>{isActive ? 'Live' : 'Watch'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tablet & PC Data Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/[0.08] bg-[#0F141F] text-xs font-medium text-slate-400">
                      <th className="w-12 px-4 py-3 text-center">Ch</th>
                      <th className="px-4 py-3">Channel</th>
                      <th className="px-3 py-3">Category</th>
                      <th className="w-20 px-3 py-3">Region</th>
                      <th className="px-3 py-3">Language</th>
                      <th className="w-28 px-3 py-3">Quality</th>
                      <th className="hidden xl:table-cell w-24 px-3 py-3">Delivery</th>
                      <th className="w-36 px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredChannels.map((ch) => {
                      const isActive = !isShowingHighlight && ch.id === activeChannelId;
                      const isFav = favSet.has(ch.id);
                      const isCustom = ch.id.startsWith('custom-');
                      const chNum = channelIndexMap.get(ch.id) ?? 0;

                      return (
                        <tr
                          key={ch.id}
                          className={`transition-colors ${
                            isActive ? 'bg-emerald-500/[0.09]' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="px-4 py-3 text-center font-mono text-xs text-slate-400 tabular-nums">
                            {chNum}
                          </td>
                          <td className="px-4 py-3 max-w-[260px]">
                            <button
                              type="button"
                              onClick={() => onWatchChannel(ch)}
                              className="block w-full text-left cursor-pointer group"
                            >
                              <div
                                className={`font-semibold truncate transition-colors ${
                                  isActive
                                    ? 'text-emerald-300'
                                    : 'text-slate-100 group-hover:text-emerald-300'
                                }`}
                              >
                                {ch.name}
                              </div>
                              <div className="mt-0.5 text-xs text-slate-500 truncate">
                                {ch.description}
                              </div>
                            </button>
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">
                            {ch.category}
                          </td>
                          <td className="px-3 py-3 font-mono text-xs text-slate-400 whitespace-nowrap">
                            {ch.country}
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-300 whitespace-nowrap">
                            {ch.language}
                          </td>
                          <td className="px-3 py-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                            {ch.quality}
                          </td>
                          <td className="hidden xl:table-cell px-3 py-3 text-xs text-slate-400 whitespace-nowrap">
                            {ch.proxyRequired ? 'Region Relay' : 'Direct HLS'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => onToggleFavoriteChannel(ch.id)}
                                aria-label={isFav ? `Remove ${ch.name} from Favorites` : `Add ${ch.name} to Favorites`}
                                title={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
                                className={`flex h-9 w-9 items-center justify-center rounded-md border border-white/10 transition-colors cursor-pointer ${
                                  isFav
                                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                                    : 'bg-[#182030] text-slate-400 hover:text-white'
                                }`}
                              >
                                <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                              </button>

                              {isCustom && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveCustomChannel(ch.id)}
                                  aria-label={`Remove ${ch.name}`}
                                  className="flex h-9 w-9 items-center justify-center rounded-md border border-white/10 bg-[#182030] text-slate-400 hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => onWatchChannel(ch)}
                                className={`inline-flex h-9 items-center gap-1 rounded-md px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                  isActive
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : 'bg-emerald-600 text-white hover:bg-emerald-500'
                                }`}
                              >
                                <Play className="h-3 w-3 fill-current" />
                                <span>{isActive ? 'Live' : 'Watch'}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
