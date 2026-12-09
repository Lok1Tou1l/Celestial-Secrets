import * as THREE from 'three';
import { AudioManager } from './AudioManager';
import { CameraController } from './CameraController';
import { ConnectionRenderer } from './ConnectionRenderer';
import { ConstellationManager } from './ConstellationManager';
import { detectMobileEnvironment } from './deviceDetection';
import { LightBlazer } from './LightBlazer';
import { EdgePair, PUZZLES, PuzzleDefinition } from './puzzles';
import { PuzzleValidator } from './PuzzleValidator';
import { SceneManager } from './SceneManager';
import { StarField } from './StarField';
import { StarInteraction } from './StarInteraction';

export type GamePhase = 'title' | 'playing' | 'paused' | 'completed';

export interface FeedbackBanner {
  id: number;
  text: string;
  tone: 'neutral' | 'warn' | 'hint' | 'success';
}

export interface GameSnapshot {
  phase: GamePhase;
  puzzleIndex: number;
  puzzle: PuzzleDefinition;
  connectionsCount: number;
  requiredCount: number;
  selectedStarLabel: string | null;
  hoveredStarLabel: string | null;
  journalHoveredStarId: string | null;
  journalOpen: boolean;
  isAimingAtStar: boolean;
  beamActive: boolean;
  beamLatched: boolean;
  pointerLocked: boolean;
  isMobile: boolean;
  shotCounter: number;
  solvedPuzzleIds: string[];
  unlockedIndex: number;
  canUndo: boolean;
  canReset: boolean;
  muted: boolean;
  feedback: FeedbackBanner | null;
  allCompleted: boolean;
  contextLost: boolean;
}

export class GameEngine {
  private readonly sceneManager: SceneManager;
  private readonly starField: StarField;
  private readonly cameraController: CameraController;
  private readonly constellationManager: ConstellationManager;
  private readonly connectionRenderer: ConnectionRenderer;
  private readonly lightBlazer: LightBlazer;
  private readonly interaction: StarInteraction;
  private readonly audio: AudioManager;

  private readonly clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  private phase: GamePhase = 'title';
  private puzzleIndex = 0;
  private unlockedIndex = 0;
  private solvedPuzzleIds = new Set<string>();
  private playerEdges: EdgePair[] = [];
  private selectedStarId: string | null = null;
  private hoveredStarId: string | null = null;
  private journalHoveredStarId: string | null = null;
  private journalOpen = true;
  private beamActive = false;
  private hintedStarIds = new Set<string>();
  private pointerLocked = false;
  private isMobile = detectMobileEnvironment().isMobile;
  private shotCounter = 0;
  private feedback: FeedbackBanner | null = null;
  private feedbackCounter = 0;
  private feedbackTimer: number | null = null;
  private contextLost = false;

  private onStateChange: (snapshot: GameSnapshot) => void;
  private resizeHandler: () => void;

  constructor(container: HTMLElement, onStateChange: (snapshot: GameSnapshot) => void) {
    this.onStateChange = onStateChange;

    this.sceneManager = new SceneManager(container, (lost) => {
      this.contextLost = lost;
      this.emitState();
    });

    const maxAnisotropy = this.sceneManager.renderer.capabilities.getMaxAnisotropy();
    this.starField = new StarField(this.sceneManager.scene);
    this.lightBlazer = new LightBlazer(
      this.sceneManager.scene,
      this.sceneManager.camera,
      this.sceneManager.isSoftwareGl,
      maxAnisotropy
    );
    this.lightBlazer.setVisible(false);

    this.cameraController = new CameraController(
      this.sceneManager.camera,
      this.sceneManager.renderer.domElement,
      this.sceneManager.isSoftwareGl,
      {
        onLookDelta: (dx, dy) => this.lightBlazer.addLookSway(dx, dy),
        onPointerLockChange: (locked) => {
          this.pointerLocked = locked;
          this.emitState();
        },
      }
    );

    this.constellationManager = new ConstellationManager(
      this.sceneManager.scene,
      maxAnisotropy
    );
    this.connectionRenderer = new ConnectionRenderer(this.sceneManager.scene);
    this.audio = new AudioManager();

    this.interaction = new StarInteraction(
      this.sceneManager.camera,
      this.sceneManager.renderer.domElement,
      {
        getHitMeshes: () => this.constellationManager.getHitMeshes(),
        isPointerLocked: () => this.cameraController.getPointerLocked(),
        isMobileMode: () => this.isMobile,
        requestPointerLock: () => {
          if (!this.isMobile) {
            this.cameraController.requestPointerLock();
          }
        },
        onAimChange: (starId) => this.handleAimChange(starId),
        onFireBlazer: (hitStarId, hitPoint) => this.handleFireBlazer(hitStarId, hitPoint),
        onSecondaryCancel: () => this.handleSecondaryCancel(),
        onBeamStateChange: (active) => {
          this.beamActive = active;
          this.audio.setBeamActive(active);
          this.emitState();
        },
      }
    );

    this.loadPuzzle(0, true);
    this.cameraController.setTitleMode(true);
    this.interaction.setEnabled(false);

    this.sceneManager.precompile();

    this.resizeHandler = () => this.sceneManager.resize();
    window.addEventListener('resize', this.resizeHandler);

    this.emitState();
    this.startLoop();
  }

  private getCurrentPuzzle(): PuzzleDefinition {
    return PUZZLES[this.puzzleIndex];
  }

  private showFeedback(text: string, tone: FeedbackBanner['tone'], durationMs = 3000): void {
    if (this.feedbackTimer !== null) {
      window.clearTimeout(this.feedbackTimer);
    }
    this.feedback = { id: ++this.feedbackCounter, text, tone };
    this.emitState();

    this.feedbackTimer = window.setTimeout(() => {
      this.feedback = null;
      this.feedbackTimer = null;
      this.emitState();
    }, durationMs);
  }

  public startGame(puzzleIdx?: number): void {
    this.audio.startAmbient();
    const targetIdx =
      puzzleIdx !== undefined ? Math.min(puzzleIdx, this.unlockedIndex) : this.puzzleIndex;
    this.phase = 'playing';
    this.journalOpen = true;
    this.cameraController.setTitleMode(false);
    this.lightBlazer.setVisible(true);
    this.loadPuzzle(targetIdx, true);
    // Keep shooting disabled until journal is closed to observe sky
    this.interaction.setEnabled(false);
    this.cameraController.exitPointerLock();
    this.audio.playBookToggle(true);
    this.emitState();
  }

  public setJournalOpen(open: boolean, lockPointerOnClose = false): void {
    if (this.phase === 'title' || this.phase === 'paused') return;
    if (this.journalOpen === open) return;
    this.journalOpen = open;
    this.journalHoveredStarId = null;
    this.audio.playBookToggle(open);

    if (open) {
      this.interaction.setEnabled(false);
      this.cameraController.exitPointerLock();
    } else if (this.phase === 'playing') {
      this.interaction.setEnabled(true);
      if (lockPointerOnClose && !this.isMobile) {
        this.cameraController.requestPointerLock();
      }
    }
    this.syncVisuals(this.phase === 'completed');
    this.emitState();
  }

  public playPageTurnSound(): void {
    this.audio.playPageTurn();
  }

  public setJournalHoveredStar(starId: string | null): void {
    if (this.journalHoveredStarId === starId) return;
    this.journalHoveredStarId = starId;
    this.syncVisuals(this.phase === 'completed');
    this.emitState();
  }

  public lockAim(): void {
    if (this.phase === 'playing' && !this.journalOpen && !this.isMobile) {
      this.cameraController.requestPointerLock();
    }
  }

  public setMobileMode(mobile: boolean): void {
    if (this.isMobile === mobile) return;
    this.isMobile = mobile;
    if (mobile) {
      this.cameraController.exitPointerLock();
    }
    this.emitState();
  }

  public setVirtualMove(x: number, y: number): void {
    this.cameraController.setVirtualMove(x, y);
  }

  public setTouchBeamHeld(held: boolean): void {
    this.interaction.setTouchBeamHeld(held);
  }

  public fireAtCrosshair(): void {
    this.interaction.fireAtCrosshair();
  }

  public toggleBeam(): void {
    if (this.phase !== 'playing' || this.journalOpen) return;
    this.interaction.setBeamLatched(!this.interaction.isBeamLatched());
  }

  public setPaused(paused: boolean): void {
    if (this.phase === 'title' || this.phase === 'completed') return;
    this.phase = paused ? 'paused' : 'playing';
    if (paused) {
      this.interaction.setEnabled(false);
      this.cameraController.exitPointerLock();
    } else {
      this.interaction.setEnabled(!this.journalOpen);
      if (!this.journalOpen && !this.isMobile) {
        this.cameraController.requestPointerLock();
      }
    }
    this.emitState();
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.selectedStarId = null;
    this.hoveredStarId = null;
    this.journalHoveredStarId = null;
    this.interaction.setEnabled(false);
    this.lightBlazer.setVisible(false);
    this.cameraController.setTitleMode(true);
    this.emitState();
  }

  public loadPuzzle(index: number, instantCamera = false): void {
    const clamped = Math.max(0, Math.min(PUZZLES.length - 1, index));
    this.puzzleIndex = clamped;
    const puzzle = this.getCurrentPuzzle();

    PUZZLES.forEach((p) => {
      if (p.id === puzzle.id) {
        this.constellationManager.removeSolvedBackdropPuzzle(p.id);
        this.connectionRenderer.removeSolvedBackdropEdges(p.id);
      } else if (this.solvedPuzzleIds.has(p.id)) {
        this.constellationManager.addSolvedBackdropPuzzle(p);
        this.connectionRenderer.addSolvedBackdropEdges(p);
      }
    });

    const alreadySolved = this.solvedPuzzleIds.has(puzzle.id);
    this.playerEdges = alreadySolved ? [...puzzle.solutionEdges] : [];
    this.selectedStarId = null;
    this.hoveredStarId = null;
    this.journalHoveredStarId = null;
    this.hintedStarIds.clear();

    this.constellationManager.loadActivePuzzle(puzzle, alreadySolved);
    this.connectionRenderer.clearActive();
    this.syncVisuals(alreadySolved);

    if (this.phase !== 'title') {
      this.cameraController.focusPuzzle(puzzle, instantCamera);
      this.phase = alreadySolved ? 'completed' : 'playing';
      this.interaction.setEnabled(!alreadySolved && !this.journalOpen);
      if (alreadySolved) {
        this.cameraController.exitPointerLock();
      }
    }

    this.emitState();
  }

  public recenterView(): void {
    const puzzle = this.getCurrentPuzzle();
    this.cameraController.focusPuzzle(puzzle, false);
  }

  private handleAimChange(starId: string | null): void {
    this.hoveredStarId = starId;
    if (starId && this.phase === 'playing' && !this.journalOpen) {
      this.audio.playHover();
    }
    this.syncVisuals(false);
    this.emitState();
  }

  private handleSecondaryCancel(): void {
    if (this.phase !== 'playing' || this.journalOpen) return;
    if (this.selectedStarId !== null) {
      this.selectedStarId = null;
      this.audio.playUndo();
      this.syncVisuals(false);
      this.emitState();
    }
  }

  private handleFireBlazer(hitStarId: string | null, hitPoint: THREE.Vector3): void {
    if (this.phase !== 'playing' || this.journalOpen) return;

    const exactStarPos = hitStarId
      ? this.constellationManager.getStarWorldPosition(hitStarId)
      : null;
    const beamTarget = exactStarPos ?? hitPoint;

    this.shotCounter += 1;
    this.lightBlazer.fireAt(beamTarget, Boolean(hitStarId));
    this.audio.playBlazerFire(Boolean(hitStarId));

    if (!hitStarId) {
      this.emitState();
      return;
    }

    this.handleStarHit(hitStarId);
  }

  private handleStarHit(starId: string): void {
    const puzzle = this.getCurrentPuzzle();
    this.constellationManager.illuminateStarImmediately(starId);

    if (this.selectedStarId === starId) {
      this.selectedStarId = null;
      this.syncVisuals(false);
      this.emitState();
      return;
    }

    if (this.selectedStarId === null) {
      this.selectedStarId = starId;
      this.audio.playSelect();
      this.syncVisuals(false);
      this.emitState();
      return;
    }

    const fromId = this.selectedStarId;
    const toId = starId;

    if (PuzzleValidator.hasEdge(this.playerEdges, fromId, toId)) {
      this.selectedStarId = toId;
      this.audio.playSelect();
      this.showFeedback('Stars already linked — focus shifted for branching.', 'neutral', 2000);
      this.syncVisuals(false);
      this.emitState();
      return;
    }

    this.playerEdges.push([fromId, toId]);
    this.selectedStarId = toId;
    this.hintedStarIds.delete(fromId);
    this.hintedStarIds.delete(toId);

    const isValidEdge = PuzzleValidator.isSolutionEdge(puzzle, fromId, toId);
    const validation = PuzzleValidator.validate(puzzle, this.playerEdges);

    if (validation.isSolved) {
      this.completeActivePuzzle();
      return;
    }

    this.audio.playConnect(this.playerEdges.length, isValidEdge);

    if (!isValidEdge) {
      this.showFeedback(
        'An uncertain alignment — press Z to undo or consult the Atlas.',
        'warn',
        2600
      );
    } else if (
      this.playerEdges.length >= puzzle.solutionEdges.length &&
      !validation.isSolved
    ) {
      this.showFeedback(
        'The pattern remains incomplete. Check for misaligned links.',
        'warn',
        3000
      );
    }

    this.syncVisuals(false);
    this.emitState();
  }

  private completeActivePuzzle(): void {
    const puzzle = this.getCurrentPuzzle();
    this.solvedPuzzleIds.add(puzzle.id);
    if (puzzle.index + 1 > this.unlockedIndex && puzzle.index + 1 < PUZZLES.length) {
      this.unlockedIndex = puzzle.index + 1;
    }

    this.selectedStarId = null;
    this.hoveredStarId = null;
    this.journalHoveredStarId = null;
    this.hintedStarIds.clear();
    this.phase = 'completed';
    this.interaction.setEnabled(false);
    this.cameraController.exitPointerLock();

    this.syncVisuals(true);
    this.constellationManager.triggerCompletionBurst();
    this.audio.playComplete();
    this.cameraController.focusPuzzle(puzzle, false);
    this.emitState();
  }

  public undo(): void {
    if (this.phase !== 'playing' || this.playerEdges.length === 0) return;
    const removed = this.playerEdges.pop();
    this.selectedStarId = removed ? removed[0] : null;
    this.audio.playUndo();
    this.syncVisuals(false);
    this.emitState();
  }

  public resetAttempt(): void {
    if (this.phase === 'title') return;
    const puzzle = this.getCurrentPuzzle();
    if (this.phase === 'completed') {
      this.solvedPuzzleIds.delete(puzzle.id);
      this.phase = 'playing';
      this.interaction.setEnabled(!this.journalOpen);
    }
    this.playerEdges = [];
    this.selectedStarId = null;
    this.hintedStarIds.clear();
    this.constellationManager.loadActivePuzzle(puzzle, false);
    this.connectionRenderer.clearActive();
    this.audio.playUndo();
    this.syncVisuals(false);
    this.showFeedback('Sky chart cleared.', 'neutral', 1800);
    this.emitState();
  }

  public requestHint(): void {
    if (this.phase !== 'playing') return;
    const puzzle = this.getCurrentPuzzle();
    const hint = PuzzleValidator.getHint(puzzle, this.playerEdges, this.selectedStarId);

    this.hintedStarIds.clear();
    hint.highlightStarIds.forEach((id) => this.hintedStarIds.add(id));

    this.audio.playSelect();
    this.showFeedback(hint.message, hint.hasWrongEdge ? 'warn' : 'hint', 4200);
    this.syncVisuals(false);
    this.emitState();
  }

  public nextPuzzle(): void {
    if (this.puzzleIndex + 1 < PUZZLES.length) {
      this.journalOpen = true;
      this.loadPuzzle(this.puzzleIndex + 1, false);
      this.audio.playPageTurn();
      this.emitState();
    }
  }

  public toggleMute(): void {
    this.audio.setMuted(!this.audio.isMuted());
    this.emitState();
  }

  private syncVisuals(isSolved: boolean): void {
    const puzzle = this.getCurrentPuzzle();
    const connectedIds = new Set<string>();
    const discoveredIds = new Set<string>();
    this.playerEdges.forEach(([a, b]) => {
      connectedIds.add(a);
      connectedIds.add(b);
      if (PuzzleValidator.isSolutionEdge(puzzle, a, b)) {
        discoveredIds.add(a);
        discoveredIds.add(b);
      }
    });

    this.constellationManager.setInteractionState(
      this.hoveredStarId,
      this.journalHoveredStarId,
      this.selectedStarId,
      connectedIds,
      discoveredIds,
      this.hintedStarIds,
      isSolved
    );

    this.connectionRenderer.syncEdges(
      this.playerEdges,
      (id) => this.constellationManager.getStarWorldPosition(id),
      (a, b) => PuzzleValidator.isSolutionEdge(puzzle, a, b)
    );
    this.connectionRenderer.setSolvedState(isSolved, puzzle.accentColor);

    const fromPos = this.selectedStarId
      ? this.constellationManager.getStarWorldPosition(this.selectedStarId)
      : null;
    const toPos =
      this.selectedStarId &&
      this.hoveredStarId &&
      this.hoveredStarId !== this.selectedStarId &&
      !PuzzleValidator.hasEdge(this.playerEdges, this.selectedStarId, this.hoveredStarId)
        ? this.constellationManager.getStarWorldPosition(this.hoveredStarId)
        : null;
    this.connectionRenderer.updatePreview(isSolved ? null : fromPos, isSolved ? null : toPos);
  }

  private emitState(): void {
    const puzzle = this.getCurrentPuzzle();
    const selectedStar = this.selectedStarId
      ? puzzle.stars.find((s) => s.id === this.selectedStarId)?.label ?? null
      : null;
    const hoveredStar = this.hoveredStarId
      ? puzzle.stars.find((s) => s.id === this.hoveredStarId)?.label ?? null
      : null;

    this.onStateChange({
      phase: this.phase,
      puzzleIndex: this.puzzleIndex,
      puzzle,
      connectionsCount: this.playerEdges.length,
      requiredCount: puzzle.solutionEdges.length,
      selectedStarLabel: selectedStar,
      hoveredStarLabel: hoveredStar,
      journalHoveredStarId: this.journalHoveredStarId,
      journalOpen: this.journalOpen,
      isAimingAtStar: Boolean(this.hoveredStarId),
      beamActive: this.beamActive,
      beamLatched: this.interaction.isBeamLatched(),
      pointerLocked: this.pointerLocked,
      isMobile: this.isMobile,
      shotCounter: this.shotCounter,
      solvedPuzzleIds: Array.from(this.solvedPuzzleIds),
      unlockedIndex: this.unlockedIndex,
      canUndo: this.phase === 'playing' && this.playerEdges.length > 0,
      canReset:
        this.phase !== 'title' &&
        (this.playerEdges.length > 0 || this.phase === 'completed'),
      muted: this.audio.isMuted(),
      feedback: this.feedback,
      allCompleted: this.solvedPuzzleIds.size === PUZZLES.length,
      contextLost: this.contextLost,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.sceneManager.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const rawDt = this.clock.getDelta();
      const delta = Math.min(rawDt, 0.05);
      const elapsed = this.clock.elapsedTime;

      this.sceneManager.update(elapsed, delta);
      this.starField.update(elapsed);
      this.cameraController.update(delta, elapsed);
      this.interaction.updateCrosshairAim();
      this.lightBlazer.update(
        delta,
        elapsed,
        this.cameraController.getMoveSpeedRatio(),
        Boolean(this.hoveredStarId),
        Boolean(this.selectedStarId),
        this.beamActive
      );
      this.constellationManager.update(
        delta,
        elapsed,
        this.sceneManager.camera,
        this.beamActive,
        () => this.audio.playStarRevealed()
      );
      this.connectionRenderer.update(delta, elapsed);
      this.sceneManager.render();

      if (this.sceneManager.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.sceneManager.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    if (this.feedbackTimer !== null) {
      window.clearTimeout(this.feedbackTimer);
    }
    window.removeEventListener('resize', this.resizeHandler);
    this.interaction.dispose();
    this.lightBlazer.dispose();
    this.connectionRenderer.dispose();
    this.constellationManager.dispose();
    this.cameraController.dispose();
    this.starField.dispose();
    this.sceneManager.dispose();
    this.audio.dispose();
  }
}
