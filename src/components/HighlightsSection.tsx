import React, { useMemo, useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import type { NewsArticle, VideoHighlight } from '../types/football';

interface HighlightsSectionProps {
  highlights: VideoHighlight[];
  loading: boolean;
  error: string | null;
  activeHighlightId: string | null;
  onSelectHighlight: (highlight: VideoHighlight) => void;
  articles: NewsArticle[];
  articlesLoading: boolean;
}

const HighlightThumb: React.FC<{ src: string; alt: string }> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);

  return (
    <img
      src={failed || !src ? '/src/assets/images/pitch_tactical_aerial_1796856217116.jpg' : src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      loading="lazy"
    />
  );
};

export const HighlightsSection: React.FC<HighlightsSectionProps> = ({
  highlights,
  loading,
  error,
  activeHighlightId,
  onSelectHighlight,
  articles,
  articlesLoading,
}) => {
  const [compFilter, setCompFilter] = useState<string>('all');
  const [showAll, setShowAll] = useState(false);

  const competitions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const h of highlights) {
      if (!h.competition) continue;
      counts.set(h.competition, (counts.get(h.competition) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name]) => name);
  }, [highlights]);

  const filteredHighlights = useMemo(() => {
    if (compFilter === 'all') return highlights;
    return highlights.filter((h) => h.competition === compFilter);
  }, [highlights, compFilter]);

  const visibleHighlights = showAll ? filteredHighlights : filteredHighlights.slice(0, 8);

  return (
    <section id="highlights" className="pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Match Highlights & Recaps
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Free match goal reels and today&apos;s football headlines
          </p>
        </div>

        {filteredHighlights.length > 8 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="min-h-[36px] rounded-lg border border-white/10 bg-[#121824] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1B2436] cursor-pointer"
          >
            {showAll ? 'Show Fewer' : `Show All (${filteredHighlights.length})`}
          </button>
        )}
      </div>

      {competitions.length > 0 && (
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1 touchline-scroll">
          <button
            type="button"
            onClick={() => setCompFilter('all')}
            className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              compFilter === 'all'
                ? 'bg-white text-[#0B0F17] font-semibold'
                : 'border border-white/[0.08] bg-[#121824] text-slate-300 hover:bg-[#182030] hover:text-white'
            }`}
          >
            All Competitions
          </button>
          {competitions.map((comp) => (
            <button
              key={comp}
              type="button"
              onClick={() => setCompFilter(comp)}
              className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                compFilter === comp
                  ? 'bg-white text-[#0B0F17] font-semibold'
                  : 'border border-white/[0.08] bg-[#121824] text-slate-300 hover:bg-[#182030] hover:text-white'
              }`}
            >
              {comp}
            </button>
          ))}
        </div>
      )}

      {loading && highlights.length === 0 ? (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="aspect-[16/11] animate-pulse rounded-xl border border-white/[0.08] bg-[#121824]"
            />
          ))}
        </div>
      ) : error ? (
        <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#121824] p-8 text-center">
          <p className="text-sm text-slate-400">{error}</p>
        </div>
      ) : visibleHighlights.length === 0 ? (
        <div className="mt-5 rounded-xl border border-white/[0.08] bg-[#121824] p-8 text-center">
          <p className="text-sm text-slate-400">No video highlights available for this filter.</p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {visibleHighlights.map((item) => {
            const isActive = item.id === activeHighlightId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectHighlight(item)}
                className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  isActive
                    ? 'border-emerald-500/60 bg-emerald-500/[0.07]'
                    : 'border-white/[0.08] bg-[#121824] hover:border-white/20 hover:bg-[#161E2D]'
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  <HighlightThumb src={item.thumbnail} alt={item.title} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute bottom-2.5 left-2.5 flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600/95 text-white transition-transform group-hover:scale-105">
                    <Play className="h-4 w-4 fill-current" />
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <h3 className="font-display text-sm font-semibold text-white line-clamp-1">
                    {item.title}
                  </h3>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400 truncate">
                    <span className="truncate">{item.competition}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0 tabular-nums">
                      {new Date(item.date).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Latest Football Headlines & Match Recaps */}
      {!articlesLoading && articles.length > 0 && (
        <div className="mt-10 border-t border-white/[0.08] pt-8">
          <h3 className="font-display text-lg font-bold text-white">
            Latest Matchday Reports
          </h3>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {articles.slice(0, 4).map((art) => (
              <a
                key={art.id}
                href={art.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#121824] p-4 transition-colors hover:border-white/20 hover:bg-[#161E2D]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span>{art.category}</span>
                    <span className="tabular-nums">
                      {art.published
                        ? new Date(art.published).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })
                        : ''}
                    </span>
                  </div>
                  <h4 className="mt-2 font-display text-sm font-semibold text-slate-100 group-hover:text-emerald-300 transition-colors line-clamp-2">
                    {art.headline}
                  </h4>
                  {art.description && (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400 line-clamp-2">
                      {art.description}
                    </p>
                  )}
                </div>
                <div className="mt-3 flex items-center gap-1 text-xs font-medium text-emerald-400">
                  <span>Read Report</span>
                  <ExternalLink className="h-3 w-3" />
                </div>
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
