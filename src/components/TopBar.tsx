import React from 'react';

export type NavSection = 'live' | 'channels' | 'matches' | 'highlights' | 'standings';

interface TopBarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onWatchLive: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activeSection, onNavigate, onWatchLive }) => {
  const navItems: { id: NavSection; label: string }[] = [
    { id: 'live', label: 'Live TV' },
    { id: 'channels', label: 'Channels' },
    { id: 'matches', label: 'Matches' },
    { id: 'highlights', label: 'Highlights' },
    { id: 'standings', label: 'Standings' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#0B0F17]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 md:h-16 max-w-[1440px] items-center justify-between gap-4 sm:gap-8 px-4 sm:px-8">
        <a
          href="#live"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('live');
          }}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-sm"
        >
          Touchline
        </a>

        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-5 lg:gap-7">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.id);
                }}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-sm ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-emerald-500" />
                )}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onWatchLive}
            className="min-h-[40px] rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 active:bg-emerald-700 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            Watch Live
          </button>
        </div>
      </div>
    </header>
  );
};
