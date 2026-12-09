import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, Eye, Sparkles } from 'lucide-react';
import { formatDec, formatRA } from '../game/astronomy';
import { PUZZLES, PuzzleDefinition } from '../game/puzzles';
import { AtlasSketchSVG } from './AtlasSketchSVG';

interface AstronomerJournalProps {
  activePuzzleIndex: number;
  solvedPuzzleIds: string[];
  hoveredStarId: string | null;
  connectionsCount: number;
  onSelectPuzzle: (index: number) => void;
  onPageTurnSound: () => void;
  onHoverStar: (starId: string | null) => void;
  onCloseJournal: () => void;
}

function SectorFinderDiagram({ puzzle }: { puzzle: PuzzleDefinition }) {
  // Compute azimuth angle on terrace from sectorCenter [x, y, z]
  const [sx, , sz] = puzzle.sectorCenter;
  // Angle in compass coordinates: North (-Z) = 0 deg at top, East (+X) = +90 deg right
  const angleDeg = (Math.atan2(sx, -sz) * 180) / Math.PI;
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const tx = 44 + Math.cos(rad) * 26;
  const ty = 44 + Math.sin(rad) * 26;

  return (
    <svg width="88" height="88" viewBox="0 0 88 88" className="shrink-0" aria-hidden="true">
      <circle cx="44" cy="44" r="34" fill="#e6d7b9" fillOpacity="0.55" stroke="#5b432c" strokeWidth="1" />
      <circle cx="44" cy="44" r="24" fill="none" stroke="#5b432c" strokeWidth="0.6" strokeDasharray="2 2" />
      <line x1="44" y1="8" x2="44" y2="80" stroke="#5b432c" strokeOpacity="0.3" strokeWidth="0.8" />
      <line x1="8" y1="44" x2="80" y2="44" stroke="#5b432c" strokeOpacity="0.3" strokeWidth="0.8" />
      <text x="44" y="16" textAnchor="middle" fontSize="8" fill="#2a1d12" fontWeight="700">N</text>
      <text x="74" y="47" textAnchor="middle" fontSize="8" fill="#4d3826">E</text>
      <text x="44" y="77" textAnchor="middle" fontSize="8" fill="#4d3826">S</text>
      <text x="14" y="47" textAnchor="middle" fontSize="8" fill="#4d3826">W</text>
      {/* Sightline to constellation */}
      <line x1="44" y1="44" x2={tx} y2={ty} stroke="#8c2d25" strokeWidth="1.6" />
      <circle cx={tx} cy={ty} r="4.2" fill="#c79a43" stroke="#8c2d25" strokeWidth="1.2" />
      <circle cx="44" cy="44" r="2.2" fill="#2a1d12" />
    </svg>
  );
}

export function AstronomerJournal({
  activePuzzleIndex,
  solvedPuzzleIds,
  hoveredStarId,
  connectionsCount,
  onSelectPuzzle,
  onPageTurnSound,
  onHoverStar,
  onCloseJournal,
}: AstronomerJournalProps) {
  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null);
  const puzzle = PUZZLES[activePuzzleIndex];
  const isSolved = solvedPuzzleIds.includes(puzzle.id);
  const principalStars = puzzle.stars.filter((s) => s.isTarget);

  useEffect(() => {
    if (!flipDirection) return;
    const id = window.setTimeout(() => setFlipDirection(null), 460);
    return () => window.clearTimeout(id);
  }, [flipDirection]);

  const turnToPuzzle = (targetIdx: number) => {
    if (targetIdx < 0 || targetIdx >= PUZZLES.length || targetIdx === activePuzzleIndex) return;
    setFlipDirection(targetIdx > activePuzzleIndex ? 'next' : 'prev');
    onPageTurnSound();
    onSelectPuzzle(targetIdx);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6 pointer-events-none"
      role="dialog"
      aria-label="Astronomer's Celestial Field Journal"
    >
      {/* Soft edge dim so 3D starry sky remains clearly visible behind & around the book */}
      <div className="absolute inset-0 bg-[#040814]/35 pointer-events-auto" onClick={onCloseJournal} />

      {/* Open Folio Book (~70% desktop, crisp 2-page spread on landscape mobile) */}
      <div className="relative z-10 pointer-events-auto w-[min(1080px,95vw)] h-[min(670px,88vh)] flex flex-col">
        {/* Top Bookmark Tabs along the Upper Rim */}
        <div className="flex items-end gap-1.5 px-4 sm:px-6 -mb-[1px] z-20 overflow-x-auto">
          {PUZZLES.map((p, idx) => {
            const active = idx === activePuzzleIndex;
            const charted = solvedPuzzleIds.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => turnToPuzzle(idx)}
                className={`px-3.5 py-1.5 rounded-t-md border border-b-0 text-xs font-display font-semibold tracking-wide transition-transform cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#efe4cb] border-[#5b432c] text-[#2a1d12] translate-y-0 shadow-sm'
                    : 'bg-[#d5c39f] border-[#5b432c]/60 text-[#4d3826] hover:bg-[#e5d6b8] translate-y-0.5'
                }`}
              >
                <span>{idx + 1}. {p.name}</span>
                {charted ? (
                  <span className="ml-1.5 text-[#8c2d25]" title="Charted">
                    ✦
                  </span>
                ) : active ? (
                  <span className="ml-1.5 text-[#a67c2e]" title="Active Survey">
                    •
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Tooled Leather Cover Frame */}
        <div className="book-stage relative flex-1 min-h-0 rounded-xl bg-[#342113] p-2.5 sm:p-3.5 shadow-[0_28px_70px_rgba(0,0,0,0.8)] border border-[#6e4c2a]/60 flex">
          {/* Brass Corner Clasps */}
          <div className="pointer-events-none absolute top-1.5 left-1.5 w-5 h-5 border-t-2 border-l-2 border-[#c79a43]/70 rounded-tl-md" />
          <div className="pointer-events-none absolute top-1.5 right-1.5 w-5 h-5 border-t-2 border-r-2 border-[#c79a43]/70 rounded-tr-md" />
          <div className="pointer-events-none absolute bottom-1.5 left-1.5 w-5 h-5 border-b-2 border-l-2 border-[#c79a43]/70 rounded-bl-md" />
          <div className="pointer-events-none absolute bottom-1.5 right-1.5 w-5 h-5 border-b-2 border-r-2 border-[#c79a43]/70 rounded-br-md" />

          {/* Stacked Page-Edge Thickness */}
          <div className="relative flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 rounded-md overflow-hidden border border-[#5a3e24] shadow-inner">
            {/* LEFT PAGE: Astronomical Sketch */}
            <section className="parchment-page-left parchment-scroll overflow-y-auto px-4 sm:px-5 lg:px-7 py-3.5 sm:py-4 lg:py-5 flex flex-col justify-between border-b sm:border-b-0 sm:border-r border-[#8a6a44]/45">
              <div>
                {/* Folio Header */}
                <div className="flex items-baseline justify-between border-b border-[#5b432c]/35 pb-1.5 sm:pb-2">
                  <span className="font-mono-tabular text-[10px] sm:text-[11px] uppercase tracking-wider text-[#5b432c]">
                    {puzzle.folioNumber} · {puzzle.hemisphere}
                  </span>
                  <span className="font-script text-sm sm:text-base text-[#6e553e]">
                    {puzzle.difficulty}
                  </span>
                </div>

                {/* Constellation Title */}
                <div className="mt-2 sm:mt-2.5 flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#26190f] leading-none">
                    {puzzle.name}
                  </h2>
                  <span className="font-display italic text-xs sm:text-sm text-[#5b432c]">
                    {puzzle.latinName}
                  </span>
                </div>

                {/* Hand-drawn Copperplate Atlas Plate */}
                <div className="mt-3 rounded-sm border border-[#5b432c]/30 bg-[#f6ecd7]/60 p-1.5 shadow-sm">
                  <AtlasSketchSVG
                    puzzle={puzzle}
                    hoveredStarId={hoveredStarId}
                    onHoverStar={onHoverStar}
                  />
                </div>

                {/* Mythological & Historical Notes */}
                <div className="mt-3 space-y-2 text-[13px] leading-snug text-[#352417]">
                  <p>
                    <span className="font-semibold text-[#26190f]">Mythology: </span>
                    {puzzle.mythology}
                  </p>
                  <p className="text-[#4a3524]">
                    <span className="font-semibold text-[#26190f]">Atlas Record: </span>
                    {puzzle.historicalNotes}
                  </p>
                </div>
              </div>

              {/* Left Footer: IAU Boundary Note & Page Prev */}
              <div className="mt-4 pt-2.5 border-t border-[#5b432c]/25 flex items-center justify-between gap-3">
                <p className="text-[11px] italic text-[#5e4630] leading-tight">
                  {puzzle.iauBoundaryNote}
                </p>
                <button
                  type="button"
                  disabled={activePuzzleIndex === 0}
                  onClick={() => turnToPuzzle(activePuzzleIndex - 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#5b432c]/45 text-xs font-semibold text-[#2a1d12] hover:bg-[#decba4] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Prev</span>
                </button>
              </div>
            </section>

            {/* RIGHT PAGE: Observation Notes & Star Catalog */}
            <section className="parchment-page-right parchment-scroll overflow-y-auto px-4 sm:px-5 lg:px-7 py-3.5 sm:py-4 lg:py-5 flex flex-col justify-between relative">
              <div>
                {/* Header + Discovery Wax Stamp */}
                <div className="flex items-start justify-between gap-3 border-b border-[#5b432c]/35 pb-2">
                  <div>
                    <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#5b432c]">
                      Observation Log · {puzzle.subtitle}
                    </span>
                    <h3 className="font-display text-2xl font-semibold text-[#26190f] leading-tight mt-0.5">
                      {puzzle.clueTitle}
                    </h3>
                  </div>

                  {isSolved ? (
                    <div
                      className="shrink-0 px-2.5 py-1 rounded-sm border-2 border-[#8c2d25] text-[#8c2d25] font-display font-bold text-[11px] tracking-widest uppercase -rotate-3 bg-[#8c2d25]/10"
                      title="Constellation Discovered & Verified"
                    >
                      Charted ✦
                    </div>
                  ) : (
                    <div className="shrink-0 text-right">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8c2d25] border-b border-[#8c2d25]/50 pb-0.5">
                        Active Survey
                      </span>
                      <div className="font-mono-tabular text-[11px] text-[#4d3826] mt-0.5">
                        {connectionsCount} / {puzzle.solutionEdges.length} links
                      </div>
                    </div>
                  )}
                </div>

                {/* Description & Field Clue */}
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#2f2014]">
                  {puzzle.description}
                </p>

                <div className="mt-2.5 px-3.5 py-2.5 rounded-sm bg-[#e7d6b5]/70 border border-[#6e5233]/35">
                  <div className="font-script text-lg font-semibold text-[#6b261e] leading-none">
                    Astronomer’s Field Clue:
                  </div>
                  <p className="mt-1 font-display italic text-[14px] leading-snug text-[#26190f]">
                    “{puzzle.clueText}”
                  </p>
                </div>

                {/* Star Catalog Table (hovering highlights star in BOTH sketch & 3D sky!) */}
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs text-[#4d3826] mb-1.5">
                    <span className="font-semibold text-[#26190f]">
                      Principal Stars ({principalStars.length})
                    </span>
                    <span className="font-script text-sm text-[#6e553e]">
                      Hover a star name to locate it in the sky
                    </span>
                  </div>

                  <div className="max-h-36 overflow-y-auto parchment-scroll border border-[#5b432c]/30 rounded-sm bg-[#f7eedc]/55">
                    <table className="w-full text-left border-collapse text-[11.5px]">
                      <thead>
                        <tr className="border-b border-[#5b432c]/25 text-[#5b432c] font-mono-tabular text-[10px]">
                          <th className="py-1 px-2 font-medium">Star</th>
                          <th className="py-1 px-1.5 font-medium">Bayer</th>
                          <th className="py-1 px-1.5 font-medium">Mag</th>
                          <th className="py-1 px-2 font-medium text-right">J2000 RA / Dec</th>
                        </tr>
                      </thead>
                      <tbody>
                        {principalStars.map((star) => {
                          const isHovered = hoveredStarId === star.id;
                          return (
                            <tr
                              key={star.id}
                              onMouseEnter={() => onHoverStar(star.id)}
                              onMouseLeave={() => onHoverStar(null)}
                              className={`border-b border-[#5b432c]/15 last:border-b-0 transition-colors cursor-pointer ${
                                isHovered
                                  ? 'bg-[#c79a43]/28 text-[#7a1f18]'
                                  : 'hover:bg-[#d9c49e]/45 text-[#2a1d12]'
                              }`}
                            >
                              <td className="py-1 px-2 font-semibold">{star.label}</td>
                              <td className="py-1 px-1.5 font-display italic text-[#4d3826]">
                                {star.bayer}
                              </td>
                              <td className="py-1 px-1.5 font-mono-tabular">
                                {star.apparentMag.toFixed(2)}
                              </td>
                              <td className="py-1 px-2 font-mono-tabular text-right text-[10.5px] text-[#4d3826]">
                                {formatRA(star.raHours)} · {formatDec(star.decDeg)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Observation Sector Diagram & Marginalia */}
                <div className="mt-3 flex items-center gap-3.5 pt-2 border-t border-[#5b432c]/20">
                  <SectorFinderDiagram puzzle={puzzle} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#5b432c] flex items-center gap-1">
                      <Compass className="w-3 h-3" />
                      <span>Marginalia &amp; Bearing</span>
                    </div>
                    <ul className="mt-1 space-y-0.5 font-script text-[15px] leading-tight text-[#3d2919]">
                      {puzzle.marginaliaNotes.map((note, idx) => (
                        <li key={idx}>• {note}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Right Footer: Close Book to Observe Sky + Next Folio */}
              <div className="mt-4 pt-2.5 border-t border-[#5b432c]/25 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onCloseJournal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-sm bg-[#2d1e12] hover:bg-[#432d1c] text-[#f5ebd6] font-display font-semibold text-sm tracking-wide transition-colors shadow cursor-pointer whitespace-nowrap"
                >
                  {isSolved ? <Sparkles className="w-4 h-4 text-[#e6b85c]" /> : <Eye className="w-4 h-4 text-[#e6b85c]" />}
                  <span>{isSolved ? 'Admire Night Sky' : 'Close Journal & Aim Sky'}</span>
                </button>

                <button
                  type="button"
                  disabled={activePuzzleIndex >= PUZZLES.length - 1}
                  onClick={() => turnToPuzzle(activePuzzleIndex + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#5b432c]/45 text-xs font-semibold text-[#2a1d12] hover:bg-[#decba4] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </section>

            {/* Center Spine Gutter Shadow */}
            <div
              className="hidden sm:block pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-10"
              style={{
                background:
                  'linear-gradient(90deg, rgba(35,20,8,0) 0%, rgba(35,20,8,0.28) 50%, rgba(35,20,8,0) 100%)',
              }}
            />

            {/* CSS 3D Page-Turning Overlay */}
            {flipDirection === 'next' && (
              <div className="hidden sm:block pointer-events-none absolute top-0 bottom-0 left-1/2 w-1/2 parchment-page-right border-l border-[#5b432c]/40 shadow-2xl page-turn-sheet animate-flip-next" />
            )}
            {flipDirection === 'prev' && (
              <div className="hidden sm:block pointer-events-none absolute top-0 bottom-0 left-0 w-1/2 parchment-page-left border-r border-[#5b432c]/40 shadow-2xl page-turn-sheet animate-flip-prev" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
