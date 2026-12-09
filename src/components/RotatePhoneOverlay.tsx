import { Maximize2, RotateCw } from 'lucide-react';

interface RotatePhoneOverlayProps {
  supportsFullscreen: boolean;
  onRotateAndFullscreen: () => void;
}

export function RotatePhoneOverlay({
  supportsFullscreen,
  onRotateAndFullscreen,
}: RotatePhoneOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050a18]/92 p-6 text-center"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device to landscape"
    >
      <div className="parchment-slip relative max-w-sm w-full rounded-md border-2 border-[#5b432c] px-6 py-7 shadow-[0_24px_64px_rgba(0,0,0,0.8)]">
        <div className="pointer-events-none absolute inset-2 border border-[#5b432c]/35 rounded-sm" />

        <div className="relative z-10 flex flex-col items-center">
          {/* Antique Rotating Phone & Compass Sketch */}
          <svg
            width="76"
            height="64"
            viewBox="0 0 76 64"
            fill="none"
            aria-hidden="true"
            className="mb-3"
          >
            {/* Dashed vertical phone outline */}
            <rect
              x="12"
              y="10"
              width="20"
              height="34"
              rx="3"
              stroke="#5b432c"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeDasharray="3 2"
            />
            {/* Curved rotation arrow */}
            <path
              d="M36 14C46 14 54 20 56 28"
              stroke="#8c2d25"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <path
              d="M52 26L56.5 29.5L59.5 24"
              stroke="#8c2d25"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Solid horizontal landscape phone */}
            <rect
              x="28"
              y="32"
              width="38"
              height="22"
              rx="3"
              fill="#e7d6b5"
              stroke="#2a1d12"
              strokeWidth="1.8"
            />
            <circle cx="61" cy="43" r="1.8" fill="#8c2d25" />
          </svg>

          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-[#5b432c]">
            Observatory Field Alignment
          </p>

          <h2 className="font-display text-2xl font-bold text-[#26190f] mt-1">
            Rotate Phone to Landscape
          </h2>

          <p className="mt-2 text-xs text-[#4a3524] leading-relaxed">
            Turn your phone sideways to open the two-page Astronomer’s Atlas and wield the Celestial Projector across the night sky.
          </p>

          <button
            type="button"
            onClick={onRotateAndFullscreen}
            className="mt-5 inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-3 rounded-sm bg-[#2d1e12] hover:bg-[#432d1c] active:scale-[0.98] text-[#f5ebd6] font-display text-sm font-semibold border border-[#a67c2e]/70 shadow-lg transition-all cursor-pointer"
          >
            {supportsFullscreen ? (
              <Maximize2 className="w-4 h-4 text-[#e6b85c]" />
            ) : (
              <RotateCw className="w-4 h-4 text-[#e6b85c]" />
            )}
            <span>
              {supportsFullscreen ? 'Rotate & Enter Fullscreen' : 'Lock Landscape View'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
