import React, { useMemo, useState } from 'react';
import { Plus, Search, Star, Tv, Trash2 } from 'lucide-react';
import type { LiveChannel } from '../types/football';

interface ChannelRailProps {
  channels: LiveChannel[];
  activeChannelId: string | null;
  favoriteChannelIds: string[];
  isShowingHighlight: boolean;
  onSelectChannel: (channel: LiveChannel) => void;
  onToggleFavoriteChannel: (id: string) => void;
  onAddCustomChannel: (name: string, url: string) => void;
  onRemoveCustomChannel: (id: string) => void;
  onOpenDirectory?: () => void;
}

const LANGUAGE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'saved', label: 'Favorites' },
  { id: 'english', label: 'EN' },
  { id: 'french', label: 'FR' },
  { id: 'spanish', label: 'ES' },
  { id: 'italian', label: 'IT' },
  { id: 'global', label: 'Global' },
] as const;

export const ChannelRail: React.FC<ChannelRailProps> = ({
  channels,
  activeChannelId,
  favoriteChannelIds,
  isShowingHighlight,
  onSelectChannel,
  onToggleFavoriteChannel,
  onAddCustomChannel,
  onRemoveCustomChannel,
  onOpenDirectory,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [langFilter, setLangFilter] = useState<(typeof LANGUAGE_FILTERS)[number]['id']>('all');
  const [channelQuery, setChannelQuery] = useState('');
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const favSet = useMemo(() => new Set(favoriteChannelIds), [favoriteChannelIds]);

  const visibleChannels = useMemo(() => {
    const q = channelQuery.trim().toLowerCase();
    const filtered = channels.filter((ch) => {
      if (langFilter === 'saved' && !favSet.has(ch.id)) return false;
      if (langFilter !== 'all' && langFilter !== 'saved') {
        const lang = ch.language.toLowerCase();
        if (langFilter === 'english' && !lang.includes('english')) return false;
        if (langFilter === 'french' && !lang.includes('french')) return false;
        if (langFilter === 'spanish' && !lang.includes('spanish')) return false;
        if (langFilter === 'italian' && !lang.includes('italian')) return false;
        if (langFilter === 'global' && !lang.includes('global') && !lang.includes('custom')) return false;
      }
      if (q) {
        return (
          ch.name.toLowerCase().includes(q) ||
          ch.country.toLowerCase().includes(q) ||
          ch.category.toLowerCase().includes(q)
        );
      }
      return true;
    });

    // Sort favorites first while preserving original order within groups
    return [...filtered].sort((a, b) => {
      const aFav = favSet.has(a.id) ? 0 : 1;
      const bFav = favSet.has(b.id) ? 0 : 1;
      return aFav - bFav;
    });
  }, [channels, langFilter, channelQuery, favSet]);

  const handleSubmit = (e: React.FormEvent) => {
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
    <aside className="flex h-full flex-col rounded-xl border border-white/[0.08] bg-[#121824] overflow-hidden">
      <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] px-4 py-3.5">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Free Live Channels
          </h2>
          <p className="text-xs text-slate-400 tabular-nums">
            {visibleChannels.length} of {channels.length} football feeds
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenDirectory && (
            <button
              type="button"
              onClick={onOpenDirectory}
              className="inline-flex min-h-[36px] items-center rounded-lg border border-white/10 bg-[#182030] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#222C42] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Guide
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setFormError(null);
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#182030] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#222C42] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showAddForm ? 'Close' : 'Add'}</span>
          </button>
        </div>
      </div>

      {/* Language Filter & Search Bar */}
      <div className="border-b border-white/[0.08] bg-[#0F141F] px-3 py-2 space-y-2">
        <div className="flex items-center gap-1 overflow-x-auto touchline-scroll">
          {LANGUAGE_FILTERS.map((f) => {
            const label =
              f.id === 'saved' && favoriteChannelIds.length > 0
                ? `Favorites (${favoriteChannelIds.length})`
                : f.label;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setLangFilter(f.id)}
                className={`min-h-[28px] rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  langFilter === f.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={channelQuery}
            onChange={(e) => setChannelQuery(e.target.value)}
            placeholder={`Search ${channels.length} channels...`}
            className="h-8 w-full rounded-md border border-white/10 bg-[#121824] pr-2.5 pl-8 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="border-b border-white/[0.08] bg-[#0F141F] p-4 space-y-2.5"
        >
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="Channel name (e.g. Club TV)"
            className="w-full rounded-lg border border-white/10 bg-[#121824] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <input
            type="url"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="https://example.com/live/playlist.m3u8"
            className="w-full rounded-lg border border-white/10 bg-[#121824] px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          {formError && <p className="text-xs text-rose-400">{formError}</p>}
          <button
            type="submit"
            className="w-full min-h-[36px] rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
          >
            Load Stream
          </button>
        </form>
      )}

      <div className="touchline-scroll flex-1 overflow-y-auto divide-y divide-white/[0.06] max-h-[380px] sm:max-h-[440px] lg:max-h-none">
        {visibleChannels.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            {langFilter === 'saved'
              ? 'No favorite channels yet. Star any channel or click Favorite on the player.'
              : 'No channels match your filter.'}
          </div>
        ) : (
          visibleChannels.map((ch) => {
            const isActive = !isShowingHighlight && ch.id === activeChannelId;
            const isCustom = ch.id.startsWith('custom-');
            const isFav = favSet.has(ch.id);

            return (
              <div
                key={ch.id}
                className={`group flex items-start justify-between gap-2 px-4 py-3.5 transition-colors ${
                  isActive ? 'bg-emerald-500/10' : 'hover:bg-white/[0.03]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectChannel(ch)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left cursor-pointer focus-visible:outline-none"
                >
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                      isActive
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                        : 'border-white/10 bg-[#182030] text-slate-400 group-hover:text-slate-200'
                    }`}
                  >
                    <Tv className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-sm font-semibold ${
                          isActive ? 'text-emerald-300' : 'text-slate-100'
                        }`}
                      >
                        {ch.name}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
                      <span className="truncate">{ch.language}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums shrink-0">{ch.quality}</span>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0">
                        {isActive ? 'Playing' : ch.accentLabel}
                      </span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteChannel(ch.id)}
                    aria-label={isFav ? `Remove ${ch.name} from Favorites` : `Add ${ch.name} to Favorites`}
                    title={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
                    className={`flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-md transition-colors cursor-pointer ${
                      isFav
                        ? 'text-amber-400 hover:bg-amber-500/10'
                        : 'text-slate-500 hover:bg-white/10 hover:text-slate-200'
                    }`}
                  >
                    <Star className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${isFav ? 'fill-current' : ''}`} />
                  </button>

                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => onRemoveCustomChannel(ch.id)}
                      aria-label={`Remove ${ch.name}`}
                      className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-rose-500/10 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
