import React, { useState } from 'react';

interface TeamCrestProps {
  src?: string;
  name: string;
  abbreviation?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const TeamCrest: React.FC<TeamCrestProps> = ({
  src,
  name,
  abbreviation,
  size = 'md',
}) => {
  const [failed, setFailed] = useState(false);

  const sizeClass =
    size === 'sm'
      ? 'h-5 w-5 text-[10px]'
      : size === 'lg'
        ? 'h-12 w-12 text-sm'
        : 'h-7 w-7 text-[11px]';

  const initials = (abbreviation || name.slice(0, 3)).toUpperCase().slice(0, 3);

  if (!src || failed) {
    return (
      <div
        aria-label={name}
        className={`${sizeClass} shrink-0 rounded-md border border-white/10 bg-[#1A2233] flex items-center justify-center font-mono font-semibold text-slate-300 select-none`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 object-contain`}
      loading="lazy"
    />
  );
};
