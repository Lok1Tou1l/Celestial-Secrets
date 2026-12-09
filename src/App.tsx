import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { RotatePhoneOverlay } from './components/RotatePhoneOverlay';
import { TitleScreen } from './components/TitleScreen';
import {
  DeviceEnvironment,
  detectMobileEnvironment,
  enterMobileFullscreenLandscape,
} from './game/deviceDetection';
import { GameEngine, GameSnapshot } from './game/GameEngine';
import { PUZZLES } from './game/puzzles';

const INITIAL_ENV = detectMobileEnvironment();

const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: 'title',
  puzzleIndex: 0,
  puzzle: PUZZLES[0],
  connectionsCount: 0,
  requiredCount: PUZZLES[0].solutionEdges.length,
  selectedStarLabel: null,
  hoveredStarLabel: null,
  journalHoveredStarId: null,
  journalOpen: true,
  isAimingAtStar: false,
  beamActive: false,
  beamLatched: false,
  pointerLocked: false,
  isMobile: INITIAL_ENV.isMobile,
  shotCounter: 0,
  solvedPuzzleIds: [],
  unlockedIndex: 0,
  canUndo: false,
  canReset: false,
  muted: false,
  feedback: null,
  allCompleted: false,
  contextLost: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [gameState, setGameState] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [deviceEnv, setDeviceEnv] = useState<DeviceEnvironment>(INITIAL_ENV);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, (snapshot) => {
      setGameState(snapshot);
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Live autodetection of mobile/touch device, portrait/landscape orientation, and fullscreen state
  useEffect(() => {
    const syncEnvironment = () => {
      const next = detectMobileEnvironment();
      setDeviceEnv(next);
      engineRef.current?.setMobileMode(next.isMobile);
    };

    syncEnvironment();
    window.addEventListener('resize', syncEnvironment);
    window.addEventListener('orientationchange', syncEnvironment);
    document.addEventListener('fullscreenchange', syncEnvironment);
    document.addEventListener('webkitfullscreenchange', syncEnvironment);

    return () => {
      window.removeEventListener('resize', syncEnvironment);
      window.removeEventListener('orientationchange', syncEnvironment);
      document.removeEventListener('fullscreenchange', syncEnvironment);
      document.removeEventListener('webkitfullscreenchange', syncEnvironment);
    };
  }, []);

  const handleEnterMobileFullscreen = useCallback(() => {
    enterMobileFullscreenLandscape().finally(() => {
      const next = detectMobileEnvironment();
      setDeviceEnv(next);
      engineRef.current?.setMobileMode(next.isMobile);
    });
  }, []);

  const handleStartGame = useCallback(
    (puzzleIdx?: number) => {
      if (deviceEnv.isPhone || deviceEnv.isMobile) {
        void handleEnterMobileFullscreen();
      }
      engineRef.current?.startGame(puzzleIdx);
    },
    [deviceEnv.isMobile, deviceEnv.isPhone, handleEnterMobileFullscreen]
  );

  // Keyboard shortcuts during desktop gameplay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (gameState.phase === 'playing') engine.setPaused(true);
        else if (gameState.phase === 'paused') engine.setPaused(false);
      } else if (key === 'j' && (gameState.phase === 'playing' || gameState.phase === 'completed')) {
        engine.setJournalOpen(!gameState.journalOpen, false);
      } else if (key === 'z' && gameState.phase === 'playing') {
        engine.undo();
      } else if (key === 'r' && (gameState.phase === 'playing' || gameState.phase === 'completed')) {
        engine.resetAttempt();
      } else if (key === 'h' && gameState.phase === 'playing') {
        engine.requestHint();
      } else if (key === 'c' && gameState.phase !== 'title') {
        engine.recenterView();
      } else if (key === 'm') {
        engine.toggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState.phase, gameState.journalOpen]);

  const handleVirtualMove = useCallback((x: number, y: number) => {
    engineRef.current?.setVirtualMove(x, y);
  }, []);

  const handleBeamHold = useCallback((held: boolean) => {
    engineRef.current?.setTouchBeamHeld(held);
  }, []);

  const handleFireCrosshair = useCallback(() => {
    engineRef.current?.fireAtCrosshair();
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#050a18] touch-none">
      {/* Isolated Three.js WebGL Mount Container */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full touch-none"
        aria-label="3D Celestial Sky Viewport"
      />

      {/* WebGL Context Lost Fallback */}
      {gameState.contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050a18]/95 p-6 text-center">
          <div className="parchment-slip max-w-sm rounded-md border-2 border-[#5b432c] p-6">
            <h2 className="font-display text-2xl font-bold text-[#26190f]">Observatory Rendering Paused</h2>
            <p className="mt-2 text-xs text-[#4a3524]">
              The graphics context was interrupted. Attempting to restore the night sky automatically.
            </p>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {gameState.phase === 'title' && (
        <TitleScreen
          unlockedIndex={gameState.unlockedIndex}
          solvedPuzzleIds={gameState.solvedPuzzleIds}
          muted={gameState.muted}
          isMobile={deviceEnv.isMobile}
          onStart={handleStartGame}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {/* Active Gameplay HUD */}
      {gameState.phase !== 'title' && (
        <GameHUD
          state={gameState}
          deviceEnv={deviceEnv}
          onUndo={() => engineRef.current?.undo()}
          onReset={() => engineRef.current?.resetAttempt()}
          onHint={() => engineRef.current?.requestHint()}
          onRecenter={() => engineRef.current?.recenterView()}
          onSelectPuzzle={(idx) => engineRef.current?.loadPuzzle(idx, false)}
          onNextPuzzle={() => engineRef.current?.nextPuzzle()}
          onToggleJournal={(open) => {
            if (!open && deviceEnv.isPhone && deviceEnv.supportsFullscreen && !deviceEnv.isFullscreen) {
              void handleEnterMobileFullscreen();
            }
            engineRef.current?.setJournalOpen(open, false);
          }}
          onHoverJournalStar={(starId) => engineRef.current?.setJournalHoveredStar(starId)}
          onPageTurnSound={() => engineRef.current?.playPageTurnSound()}
          onToggleBeam={() => engineRef.current?.toggleBeam()}
          onMove={handleVirtualMove}
          onBeamHold={handleBeamHold}
          onFireCrosshair={handleFireCrosshair}
          onRequestFullscreen={handleEnterMobileFullscreen}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.setPaused(true)}
          onResume={() => engineRef.current?.setPaused(false)}
          onReturnToTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Phone Portrait-to-Landscape & Fullscreen Guard */}
      {deviceEnv.isPhone && deviceEnv.isPortrait && (
        <RotatePhoneOverlay
          supportsFullscreen={deviceEnv.supportsFullscreen}
          onRotateAndFullscreen={handleEnterMobileFullscreen}
        />
      )}
    </main>
  );
}
