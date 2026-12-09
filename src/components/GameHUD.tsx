import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Compass,
  Lightbulb,
  Maximize2,
  Orbit,
  Pause,
  RotateCcw,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DeviceEnvironment } from '../game/deviceDetection';
import { GameSnapshot } from '../game/GameEngine';
import { PUZZLES } from '../game/puzzles';
import { AstronomerJournal } from './AstronomerJournal';
import { MobileControls } from './MobileControls';

interface GameHUDProps {
  state: GameSnapshot;
  deviceEnv: DeviceEnvironment;
  onUndo: () => void;
  onReset: () => void;
  onHint: () => void;
  onRecenter: () => void;
  onSelectPuzzle: (index: number) => void;
  onNextPuzzle: () => void;
  onToggleJournal: (open: boolean) => void;
  onHoverJournalStar: (starId: string | null) => void;
  onPageTurnSound: () => void;
  onToggleBeam: () => void;
  onMove: (x: number, y: number) => void;
  onBeamHold: (held: boolean) => void;
  onFireCrosshair: () => void;
  onRequestFullscreen: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onResume: () => void;
  onReturnToTitle: () => void;
}

export function GameHUD({
  state,
  deviceEnv,
  onUndo,
  onReset,
  onHint,
  onRecenter,
  onSelectPuzzle,
  onNextPuzzle,
  onToggleJournal,
  onHoverJournalStar,
  onPageTurnSound,
  onToggleBeam,
  onMove,
  onBeamHold,
  onFireCrosshair,
  onRequestFullscreen,
  onToggleMute,
  onPause,
  onResume,
  onReturnToTitle,
}: GameHUDProps) {
  const [admiringSky, setAdmiringSky] = useState(false);
  const [recoilKick, setRecoilKick] = useState(false);

  useEffect(() => {
    if (state.shotCounter === 0) return;
    setRecoilKick(true);
    const id = window.setTimeout(() => setRecoilKick(false), 120);
    return () => window.clearTimeout(id);
  }, [state.shotCounter]);

  const { puzzle, phase } = state;
  const progressRatio =
    state.requiredCount > 0
      ? Math.min(1, state.connectionsCount / state.requiredCount)
      : 0;
  const isSolved = state.solvedPuzzleIds.includes(puzzle.id);
  const isMobile = state.isMobile;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none flex flex-col justify-between p-2.5 sm:p-4 md:p-5">
      {/* Interactive 2-Page Astronomer's Field Journal */}
      {state.journalOpen && phase !== 'paused' && (
        <AstronomerJournal
          activePuzzleIndex={state.puzzleIndex}
          solvedPuzzleIds={state.solvedPuzzleIds}
          hoveredStarId={state.journalHoveredStarId}
          connectionsCount={state.connectionsCount}
          onSelectPuzzle={(idx) => {
            setAdmiringSky(false);
            onSelectPuzzle(idx);
          }}
          onPageTurnSound={onPageTurnSound}
          onHoverStar={onHoverJournalStar}
          onCloseJournal={() => onToggleJournal(false)}
        />
      )}

      {/* Antique Brass Astrolabe FPS Crosshair */}
      {phase === 'playing' && !state.journalOpen && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            <svg
              width="42"
              height="42"
              viewBox="0 0 42 42"
              fill="none"
              aria-hidden="true"
              className="transition-transform duration-100"
              style={{
                transform: recoilKick
                  ? 'scale(1.36)'
                  : state.isAimingAtStar
                    ? 'scale(1.16) rotate(45deg)'
                    : 'scale(1)',
              }}
            >
              <circle
                cx="21"
                cy="21"
                r="11"
                stroke={
                  state.isAimingAtStar
                    ? '#e6b85c'
                    : state.beamActive
                      ? '#7cd8ff'
                      : '#e8dcc2'
                }
                strokeWidth={state.beamActive ? '1.5' : '1.2'}
                strokeOpacity={state.isAimingAtStar || state.beamActive ? '0.95' : '0.5'}
              />
              {state.beamActive && (
                <circle
                  cx="21"
                  cy="21"
                  r="16.5"
                  stroke="#5bc4ff"
                  strokeWidth="0.85"
                  strokeDasharray="2 3"
                  strokeOpacity="0.65"
                />
              )}
              <path
                d="M21 3V9M21 33V39M3 21H9M33 21H39"
                stroke={
                  state.isAimingAtStar
                    ? '#e6b85c'
                    : state.beamActive
                      ? '#9be3ff'
                      : '#f2e8d2'
                }
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeOpacity={state.isAimingAtStar || state.beamActive ? '1' : '0.72'}
              />
              <circle
                cx="21"
                cy="21"
                r={state.isAimingAtStar ? '2.4' : '1.7'}
                fill={
                  state.isAimingAtStar
                    ? '#ffe6a3'
                    : state.beamActive
                      ? '#c8f0ff'
                      : '#fff7e2'
                }
              />
            </svg>

            {state.isAimingAtStar && (
              <div className="mt-2 px-2.5 py-0.5 rounded-sm bg-[#24180e]/85 border border-[#c79a43]/60 text-[11px] font-display font-semibold tracking-wide text-[#f6de9c] whitespace-nowrap">
                {state.hoveredStarLabel ? `${state.hoveredStarLabel} · ` : ''}
                {isMobile
                  ? state.selectedStarLabel
                    ? 'Tap Link'
                    : 'Tap Ignite'
                  : state.selectedStarLabel
                    ? 'Click to Link'
                    : 'Click to Select'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dual-Thumb Mobile Touch Controls */}
      {isMobile && phase === 'playing' && !state.journalOpen && (
        <MobileControls
          isAimingAtStar={state.isAimingAtStar}
          beamActive={state.beamActive}
          hasSelectedStar={Boolean(state.selectedStarLabel)}
          onMove={onMove}
          onBeamHold={onBeamHold}
          onFireCrosshair={onFireCrosshair}
        />
      )}

      {/* Top Perimeter Bar (Minimal Parchment Slips leaving sky unobstructed) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Active Folio Slip */}
        <div className="pointer-events-auto parchment-slip max-w-[220px] sm:max-w-sm rounded-sm border border-[#5b432c]/70 px-3 sm:px-4 py-1.5 sm:py-2.5 shadow-lg">
          <div className="flex items-center gap-1.5 font-mono-tabular text-[9px] sm:text-[10px] uppercase tracking-wider text-[#5b432c]">
            <span>{puzzle.folioNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{puzzle.difficulty}</span>
          </div>
          <div className="flex items-baseline gap-2 mt-0.5">
            <h2 className="font-display text-lg sm:text-2xl font-bold text-[#26190f] leading-tight truncate">
              {puzzle.name}
            </h2>
            <span className="hidden sm:inline font-display italic text-xs text-[#5b432c]">
              {puzzle.latinName}
            </span>
          </div>
          <p className="hidden md:block text-xs text-[#4a3524] mt-0.5 leading-snug">
            {puzzle.shortObjective}
          </p>
        </div>

        {/* Top-Center: Desktop FPS Aim Guidance OR Phone Fullscreen Prompt */}
        {phase === 'playing' && !state.journalOpen && (
          <>
            {deviceEnv.isPhone && deviceEnv.supportsFullscreen && !deviceEnv.isFullscreen ? (
              <button
                type="button"
                onClick={onRequestFullscreen}
                className="pointer-events-auto parchment-slip inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-sm border border-[#5b432c]/75 text-xs font-semibold text-[#2a1d12] hover:bg-[#e7d6b4] shadow cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#8c2d25]" />
                <span>Enter Fullscreen</span>
              </button>
            ) : !isMobile && !state.pointerLocked ? (
              <div className="hidden lg:flex items-center parchment-slip px-3.5 py-1.5 rounded-sm border border-[#5b432c]/60 text-xs text-[#2a1d12] shadow whitespace-nowrap">
                Click sky to aim <span className="mx-1.5" aria-hidden="true">·</span> Hold Space or Press E to Project Beam{' '}
                <span className="mx-1.5" aria-hidden="true">·</span> Click Star to Link
              </div>
            ) : null}
          </>
        )}

        {/* Top-Right: Celestial Link Ledger + Audio & Pause */}
        <div className="pointer-events-auto flex items-start gap-1.5 sm:gap-2">
          <div className="parchment-slip rounded-sm border border-[#5b432c]/70 px-2.5 sm:px-3.5 py-1.5 sm:py-2 shadow-lg">
            <div className="flex items-center justify-between gap-3 sm:gap-4 text-[11px] sm:text-xs text-[#4d3826]">
              <span className="font-semibold text-[#2a1d12]">Links</span>
              <span className="font-mono-tabular text-[11px] sm:text-xs font-medium text-[#26190f]">
                {state.connectionsCount} / {state.requiredCount}
              </span>
            </div>
            <div className="mt-1 sm:mt-1.5 w-24 sm:w-32 h-1.5 rounded-sm bg-[#d2c09d] border border-[#5b432c]/30 overflow-hidden">
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${progressRatio * 100}%`,
                  backgroundColor: isSolved ? '#8c2d25' : '#a67c2e',
                }}
              />
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] text-[#5b432c] tabular-nums">
              <span>Charted {state.solvedPuzzleIds.length}/{PUZZLES.length}</span>
              {state.selectedStarLabel && (
                <span className="text-[#8c2d25] font-semibold truncate max-w-[76px] sm:max-w-[100px]">
                  {state.selectedStarLabel}
                </span>
              )}
            </div>
          </div>

          <div className="flex sm:flex-col gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              title={state.muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              aria-label={state.muted ? 'Unmute audio' : 'Mute audio'}
              className="parchment-slip min-w-[40px] min-h-[40px] p-2 rounded-sm border border-[#5b432c]/70 text-[#2a1d12] hover:bg-[#e7d6b4] transition-colors shadow cursor-pointer flex items-center justify-center"
            >
              {state.muted ? (
                <VolumeX className="w-4 h-4 text-[#8c2d25]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#5b432c]" />
              )}
            </button>
            <button
              type="button"
              onClick={onPause}
              title="Pause (Esc)"
              aria-label="Pause game"
              className="parchment-slip min-w-[40px] min-h-[40px] p-2 rounded-sm border border-[#5b432c]/70 text-[#2a1d12] hover:bg-[#e7d6b4] transition-colors shadow cursor-pointer flex items-center justify-center"
            >
              <Pause className="w-4 h-4 text-[#5b432c]" />
            </button>
          </div>
        </div>
      </div>

      {/* Center Feedback Whispers, Completion Dispatch, & Pause Folio */}
      <div className="pointer-events-none flex flex-col items-center justify-center my-auto">
        {state.feedback && phase === 'playing' && !state.journalOpen && (
          <div
            className={`mt-24 sm:mt-28 parchment-slip px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-sm border text-xs sm:text-sm font-medium shadow-lg transition-opacity duration-200 ${
              state.feedback.tone === 'warn'
                ? 'border-[#8c2d25] text-[#7a2018]'
                : state.feedback.tone === 'hint'
                  ? 'border-[#46617d] text-[#223952]'
                  : 'border-[#5b432c]/75 text-[#2a1d12]'
            }`}
          >
            {state.feedback.text}
          </div>
        )}

        {/* Constellation Charted Dispatch */}
        {phase === 'completed' && !admiringSky && !state.journalOpen && (
          <div className="pointer-events-auto parchment-page-right parchment-scroll relative max-w-md w-full max-h-[75vh] overflow-y-auto mx-4 rounded-md border-2 border-[#5b432c] p-4 sm:p-6 text-center shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
            <div className="pointer-events-none absolute inset-2 border border-[#5b432c]/35 rounded-sm" />

            <div className="relative z-10">
              <div className="inline-block px-3 py-1 rounded-sm border-2 border-[#8c2d25] text-[#8c2d25] font-display font-bold text-xs tracking-[0.18em] uppercase -rotate-2 bg-[#8c2d25]/10 mb-2 sm:mb-3">
                Constellation Charted ✦
              </div>

              <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-[#5b432c]">
                {puzzle.folioNumber} · {puzzle.latinName}
              </p>
              <h3 className="font-display text-2xl sm:text-4xl font-bold text-[#26190f] mt-0.5">
                {puzzle.name}
              </h3>
              <p className="mt-2 sm:mt-3 text-xs sm:text-sm text-[#352417] leading-relaxed">
                {puzzle.completionLore}
              </p>

              <div className="mt-4 sm:mt-6 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setAdmiringSky(true)}
                  className="min-h-[40px] px-3.5 py-2 rounded-sm bg-[#e6d5b2] border border-[#5b432c]/55 text-xs font-display font-semibold text-[#2a1d12] hover:bg-[#dac59b] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Admire Sky
                </button>

                <button
                  type="button"
                  onClick={() => onToggleJournal(true)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-sm bg-[#e6d5b2] border border-[#5b432c]/55 text-xs font-display font-semibold text-[#2a1d12] hover:bg-[#dac59b] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#8c2d25]" />
                  <span>Open Journal</span>
                </button>

                {state.puzzleIndex + 1 < PUZZLES.length ? (
                  <button
                    type="button"
                    onClick={() => {
                      setAdmiringSky(false);
                      onNextPuzzle();
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-sm bg-[#2d1e12] hover:bg-[#432d1c] text-[#f5ebd6] text-xs font-display font-semibold border border-[#a67c2e]/70 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Next Folio</span>
                    <ChevronRight className="w-4 h-4 text-[#e6b85c]" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onReturnToTitle}
                    className="min-h-[40px] px-4 py-2 rounded-sm bg-[#2d1e12] hover:bg-[#432d1c] text-[#f5ebd6] text-xs font-display font-semibold border border-[#a67c2e]/70 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    All Constellations Charted
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Pause Folio */}
        {phase === 'paused' && (
          <div className="pointer-events-auto parchment-slip parchment-scroll relative max-w-sm w-full max-h-[78vh] overflow-y-auto mx-4 rounded-md border-2 border-[#5b432c] p-5 sm:p-6 text-center shadow-2xl">
            <div className="pointer-events-none absolute inset-2 border border-[#5b432c]/35 rounded-sm" />
            <div className="relative z-10">
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#26190f]">
                Observation Paused
              </h3>
              <p className="mt-1.5 text-xs text-[#4d3826]">
                {puzzle.name} · {state.connectionsCount} of {state.requiredCount} celestial links
              </p>
              <div className="mt-4 sm:mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onResume}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-sm bg-[#2d1e12] hover:bg-[#432d1c] text-[#f5ebd6] font-display text-sm font-semibold border border-[#a67c2e]/70 transition-colors cursor-pointer"
                >
                  Resume Survey
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdmiringSky(false);
                    onReset();
                    onResume();
                  }}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-sm bg-[#e6d5b2] border border-[#5b432c]/55 hover:bg-[#dac59b] text-[#2a1d12] font-display text-sm font-semibold transition-colors cursor-pointer"
                >
                  Reset Constellation
                </button>
                <button
                  type="button"
                  onClick={onReturnToTitle}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-sm bg-transparent border border-[#5b432c]/40 hover:bg-[#e6d5b2]/50 text-[#4d3826] font-display text-sm font-medium transition-colors cursor-pointer"
                >
                  Return to Cover
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Center Navigator Strip */}
      <div className="flex items-center justify-center">
        <div className="pointer-events-auto parchment-slip flex flex-wrap items-center justify-center gap-1 rounded-sm border border-[#5b432c]/70 p-1 sm:p-1.5 shadow-xl">
          <button
            type="button"
            disabled={!state.canUndo}
            onClick={onUndo}
            title="Undo last connection (Z)"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-sm text-xs font-semibold text-[#2a1d12] hover:bg-[#e2cfa8] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
          >
            <Undo2 className="w-3.5 h-3.5 text-[#5b432c]" />
            <span>{isMobile ? 'Undo' : 'Undo (Z)'}</span>
          </button>

          <button
            type="button"
            disabled={!state.canReset}
            onClick={() => {
              setAdmiringSky(false);
              onReset();
            }}
            title="Reset attempt (R)"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-sm text-xs font-semibold text-[#2a1d12] hover:bg-[#e2cfa8] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#5b432c]" />
            <span>{isMobile ? 'Reset' : 'Reset (R)'}</span>
          </button>

          <button
            type="button"
            disabled={phase !== 'playing'}
            onClick={onHint}
            title="Reveal a guiding hint (H)"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-sm text-xs font-semibold text-[#2a1d12] hover:bg-[#e2cfa8] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer whitespace-nowrap"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#46617d]" />
            <span>{isMobile ? 'Hint' : 'Hint (H)'}</span>
          </button>

          <button
            type="button"
            onClick={onRecenter}
            title="Aim at constellation sector (C)"
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-sm text-xs font-semibold text-[#2a1d12] hover:bg-[#e2cfa8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5 text-[#5b432c]" />
            <span>{isMobile ? 'Aim' : 'Aim (C)'}</span>
          </button>

          <button
            type="button"
            disabled={phase !== 'playing'}
            onClick={onToggleBeam}
            title="Toggle Celestial Projector beam (E)"
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:pointer-events-none ${
              state.beamActive
                ? 'bg-[#214569] text-[#e6f5ff] border border-[#62cbff]/70'
                : 'text-[#2a1d12] hover:bg-[#e2cfa8]'
            }`}
          >
            <Orbit
              className={`w-3.5 h-3.5 ${state.beamActive ? 'text-[#7cd8ff]' : 'text-[#46617d]'}`}
            />
            <span>
              {isMobile
                ? state.beamActive
                  ? 'Beam On'
                  : 'Beam'
                : state.beamActive
                  ? 'Beam On (E)'
                  : 'Projector (E)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onToggleJournal(!state.journalOpen)}
            title="Open or close Astronomer's Journal (J)"
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-sm text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              state.journalOpen
                ? 'bg-[#2d1e12] text-[#f5ebd6]'
                : 'bg-[#dfc99e] border border-[#5b432c]/45 text-[#26190f] hover:bg-[#d5bc89]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-[#a67c2e]" />
            <span>
              {isMobile
                ? state.journalOpen
                  ? 'Close Atlas'
                  : 'Atlas'
                : state.journalOpen
                  ? 'Close Journal (J)'
                  : 'Open Journal (J)'}
            </span>
          </button>

          {phase === 'completed' && admiringSky && (
            <button
              type="button"
              onClick={() => setAdmiringSky(false)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-sm text-xs font-semibold bg-[#2d1e12] text-[#f5ebd6] hover:bg-[#432d1c] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#e6b85c]" />
              <span>View Dispatch</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
