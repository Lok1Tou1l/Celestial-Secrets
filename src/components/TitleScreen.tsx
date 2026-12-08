import { useEffect } from 'react';
import { BookOpen, Volume2, VolumeX } from 'lucide-react';
import { PUZZLES } from '../game/puzzles';

interface TitleScreenProps {
  unlockedIndex: number;
  solvedPuzzleIds: string[];
  muted: boolean;
  onStart: (puzzleIdx?: number) => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  unlockedIndex,
  solvedPuzzleIds,
  muted,
  onStart,
  onToggleMute,
}: TitleScreenProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart(unlockedIndex);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart, unlockedIndex]);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-5 sm:p-8">
      {/* Top Bar: Audio Toggle */}
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="pointer-events-auto parchment-slip inline-flex items-center gap-2 px-3.5 py-2 rounded-sm border border-[#5b432c]/60 text-xs font-semibold text-[#2a1d12] hover:bg-[#e7d6b4] transition-colors shadow-md cursor-pointer"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-[#8c2d25]" />
          ) : (
            <Volume2 className="w-4 h-4 text-[#5b432c]" />
          )}
          <span className="whitespace-nowrap">{muted ? 'Sound Off' : 'Sound On'}</span>
        </button>
      </div>

      {/* Center Antique Atlas Frontispiece */}
      <div className="pointer-events-auto parchment-slip relative max-w-lg w-full mx-auto my-auto rounded-md border-2 border-[#5b432c] px-7 py-7 sm:px-10 sm:py-8 text-center shadow-[0_26px_72px_rgba(0,0,0,0.78)]">
        {/* Double-line copperplate inner frame */}
        <div className="pointer-events-none absolute inset-2 border border-[#5b432c]/40 rounded-sm" />

        {/* Brass corner ornaments */}
        <div className="pointer-events-none absolute top-1 left-1 w-3.5 h-3.5 border-t-2 border-l-2 border-[#a67c2e]" />
        <div className="pointer-events-none absolute top-1 right-1 w-3.5 h-3.5 border-t-2 border-r-2 border-[#a67c2e]" />
        <div className="pointer-events-none absolute bottom-1 left-1 w-3.5 h-3.5 border-b-2 border-l-2 border-[#a67c2e]" />
        <div className="pointer-events-none absolute bottom-1 right-1 w-3.5 h-3.5 border-b-2 border-r-2 border-[#a67c2e]" />

        <div className="relative z-10 flex flex-col items-center">
          {/* Antique Compass & Astrolabe Engraving */}
          <svg
            width="64"
            height="64"
            viewBox="0 0 80 80"
            fill="none"
            aria-hidden="true"
            className="mb-3"
          >
            <circle cx="40" cy="40" r="33" stroke="#5b432c" strokeWidth="1.2" strokeOpacity="0.65" />
            <circle
              cx="40"
              cy="40"
              r="25"
              stroke="#5b432c"
              strokeWidth="0.9"
              strokeDasharray="2.5 3"
              strokeOpacity="0.7"
            />
            <path d="M40 5V14M40 66V75M5 40H14M66 40H75" stroke="#5b432c" strokeWidth="1.2" />
            <path
              d="M40 15L44.5 35.5L65 40L44.5 44.5L40 65L35.5 44.5L15 40L35.5 35.5L40 15Z"
              stroke="#2a1d12"
              strokeWidth="1.3"
              fill="#c79a43"
              fillOpacity="0.28"
            />
            <circle cx="40" cy="40" r="3" fill="#8c2d25" />
          </svg>

          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.22em] text-[#5b432c]">
            Observatory Field Atlas · Epoch J2000.0
          </p>

          <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-[#26190f] text-balance leading-[1.02] mt-1.5">
            Celestial Secrets
          </h1>

          <p className="font-script text-xl text-[#6b261e] mt-1">
            Of Stars, Mythologies &amp; True Bearings
          </p>

          <p className="mt-3 text-sm text-[#3d2b1c] leading-relaxed max-w-md">
            Consult the astronomer’s illustrated journal, sweep your brass astrolabe projector across the night sky to illuminate faint stars, and chart true constellations.
          </p>

          <div className="mt-6 flex flex-col items-center gap-3.5 w-full">
            <button
              type="button"
              onClick={() => onStart(unlockedIndex)}
              className="inline-flex items-center gap-2 px-7 py-3 rounded-sm bg-[#2d1e12] hover:bg-[#432d1c] active:scale-[0.98] text-[#f5ebd6] font-display font-semibold text-base tracking-wide border border-[#a67c2e]/70 shadow-lg transition-all cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[#e6b85c]" />
              <span>
                {solvedPuzzleIds.length > 0 ? 'Continue Celestial Survey' : 'Open Field Journal'}
              </span>
            </button>

            {/* Chapter quick-jump when player has progress */}
            {solvedPuzzleIds.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                {PUZZLES.map((p, idx) => {
                  const unlocked = idx <= unlockedIndex;
                  const solved = solvedPuzzleIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => onStart(idx)}
                      className={`px-2.5 py-1 rounded-sm border text-xs font-display font-semibold transition-colors whitespace-nowrap ${
                        unlocked
                          ? 'bg-[#e7d6b5] border-[#5b432c]/55 text-[#2a1d12] hover:bg-[#dec79c] cursor-pointer'
                          : 'bg-[#dfd2b6]/50 border-[#5b432c]/20 text-[#7d674d] cursor-not-allowed'
                      }`}
                    >
                      {p.name}
                      {solved ? ' ✦' : ''}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Single flat control-hint line */}
      <div className="text-center">
        <p className="inline-block parchment-slip px-4 py-1.5 rounded-sm border border-[#5b432c]/45 text-xs text-[#2a1d12] tracking-wide shadow">
          WASD Move <span aria-hidden="true">·</span> Mouse Aim{' '}
          <span aria-hidden="true">·</span> E or Hold Space/Click Project Beam{' '}
          <span aria-hidden="true">·</span> Click Star Link{' '}
          <span aria-hidden="true">·</span> J Journal{' '}
          <span aria-hidden="true">·</span> Esc Pause
        </p>
      </div>
    </div>
  );
}
