import * as THREE from 'three';

export interface StarInteractionCallbacks {
  getHitMeshes: () => THREE.Mesh[];
  isPointerLocked: () => boolean;
  isMobileMode: () => boolean;
  requestPointerLock: () => void;
  onAimChange: (starId: string | null) => void;
  onFireBlazer: (hitStarId: string | null, hitPoint: THREE.Vector3) => void;
  onSecondaryCancel: () => void;
  onBeamStateChange?: (active: boolean) => void;
}

const _centerNdc = new THREE.Vector2(0, 0);
const _cursorNdc = new THREE.Vector2();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _starWorld = new THREE.Vector3();

export class StarInteraction {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private readonly callbacks: StarInteractionCallbacks;
  private readonly raycaster: THREE.Raycaster;

  private enabled = false;
  private currentAimedId: string | null = null;
  private trackedPointerId: number | null = null;
  private downX = 0;
  private downY = 0;
  private downButton = -1;
  private pointerDownActive = false;

  private pointerBeamHeld = false;
  private keyBeamHeld = false;
  private touchBeamHeld = false;
  private beamLatched = false;
  private lastReportedBeam = false;

  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    callbacks: StarInteractionCallbacks
  ) {
    this.camera = camera;
    this.domElement = domElement;
    this.callbacks = callbacks;

    this.raycaster = new THREE.Raycaster();
    this.raycaster.layers.set(1);

    this.onPointerMoveBound = this.onPointerMove.bind(this);
    this.onPointerDownBound = this.onPointerDown.bind(this);
    this.onPointerUpBound = this.onPointerUp.bind(this);
    this.onKeyDownBound = this.onKeyDown.bind(this);
    this.onKeyUpBound = this.onKeyUp.bind(this);
    this.onBlurBound = this.onBlur.bind(this);

    this.domElement.addEventListener('pointermove', this.onPointerMoveBound);
    this.domElement.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    window.addEventListener('pointercancel', this.onPointerUpBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  private emitBeamIfChanged(): void {
    const active =
      this.enabled &&
      (this.pointerBeamHeld || this.keyBeamHeld || this.touchBeamHeld || this.beamLatched);
    if (active !== this.lastReportedBeam) {
      this.lastReportedBeam = active;
      this.callbacks.onBeamStateChange?.(active);
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.pointerBeamHeld = false;
      this.keyBeamHeld = false;
      this.touchBeamHeld = false;
      this.pointerDownActive = false;
      this.trackedPointerId = null;
      if (this.currentAimedId !== null) {
        this.currentAimedId = null;
        this.callbacks.onAimChange(null);
      }
    }
    this.emitBeamIfChanged();
  }

  public setTouchBeamHeld(held: boolean): void {
    this.touchBeamHeld = held;
    this.emitBeamIfChanged();
  }

  public setBeamLatched(latched: boolean): void {
    this.beamLatched = latched;
    this.emitBeamIfChanged();
  }

  public isBeamLatched(): boolean {
    return this.beamLatched;
  }

  public isBeamActive(): boolean {
    return this.lastReportedBeam;
  }

  public fireAtCrosshair(): void {
    if (!this.enabled) return;
    const { starId, point } = this.raycastAt(_centerNdc);
    this.callbacks.onFireBlazer(starId, point);
  }

  private raycastAt(ndc: THREE.Vector2): { starId: string | null; point: THREE.Vector3 } {
    this.raycaster.setFromCamera(ndc, this.camera);
    const meshes = this.callbacks.getHitMeshes();
    if (meshes.length > 0) {
      const hits = this.raycaster.intersectObjects(meshes, false);
      if (hits.length > 0) {
        let bestHit = hits[0];
        let bestDistSq = Infinity;
        for (const h of hits) {
          h.object.getWorldPosition(_starWorld);
          const dSq = this.raycaster.ray.distanceSqToPoint(_starWorld);
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestHit = h;
          }
        }
        const starId = (bestHit.object.userData.starId as string) || null;
        return { starId, point: bestHit.point.clone() };
      }
    }
    _rayOrigin.copy(this.raycaster.ray.origin);
    _rayDir.copy(this.raycaster.ray.direction);
    return {
      starId: null,
      point: _rayOrigin.clone().addScaledVector(_rayDir, 85),
    };
  }

  private updateCursorNdc(e: PointerEvent): void {
    const rect = this.domElement.getBoundingClientRect();
    _cursorNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _cursorNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  /**
   * Called each frame when pointer-locked, mobile crosshair mode, or beam is active.
   */
  public updateCrosshairAim(): void {
    if (!this.enabled) return;
    if (
      !this.callbacks.isPointerLocked() &&
      !this.callbacks.isMobileMode() &&
      !this.lastReportedBeam
    ) {
      return;
    }

    const { starId } = this.raycastAt(_centerNdc);
    if (starId !== this.currentAimedId) {
      this.currentAimedId = starId;
      this.callbacks.onAimChange(starId);
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (!this.enabled || this.callbacks.isPointerLocked() || this.callbacks.isMobileMode()) {
      return;
    }
    this.updateCursorNdc(e);
    const { starId } = this.raycastAt(_cursorNdc);
    if (starId !== this.currentAimedId) {
      this.currentAimedId = starId;
      this.domElement.style.cursor = starId ? 'crosshair' : 'grab';
      this.callbacks.onAimChange(starId);
    }
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.enabled) return;

    if (this.callbacks.isPointerLocked()) {
      if (e.button === 0) {
        this.pointerBeamHeld = true;
        this.emitBeamIfChanged();
        const { starId, point } = this.raycastAt(_centerNdc);
        if (starId) {
          this.callbacks.onFireBlazer(starId, point);
        }
      } else if (e.button === 2) {
        this.callbacks.onSecondaryCancel();
      }
      return;
    }

    if (this.trackedPointerId === null) {
      this.trackedPointerId = e.pointerId;
      this.downX = e.clientX;
      this.downY = e.clientY;
      this.downButton = e.button;
      this.pointerDownActive = true;
    } else {
      // Second finger (e.g. pinch zoom): cancel tap tracking
      this.pointerDownActive = false;
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.pointerBeamHeld && e.button === 0) {
      this.pointerBeamHeld = false;
      this.emitBeamIfChanged();
    }

    if (e.pointerId === this.trackedPointerId) {
      this.trackedPointerId = null;
    } else if (!this.callbacks.isPointerLocked()) {
      return;
    }

    if (!this.enabled || !this.pointerDownActive || this.callbacks.isPointerLocked()) {
      this.pointerDownActive = false;
      return;
    }
    this.pointerDownActive = false;

    const dragDist = Math.hypot(e.clientX - this.downX, e.clientY - this.downY);
    const tapThreshold = e.pointerType === 'touch' ? 12 : 6;
    if (dragDist > tapThreshold) return;

    if (this.downButton === 2) {
      this.callbacks.onSecondaryCancel();
      return;
    }

    if (this.downButton === 0 || e.pointerType === 'touch') {
      this.updateCursorNdc(e);
      const { starId, point } = this.raycastAt(_cursorNdc);
      if (!this.callbacks.isMobileMode()) {
        this.callbacks.requestPointerLock();
      }
      if (starId) {
        this.callbacks.onFireBlazer(starId, point);
      }
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.enabled) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

    if (e.code === 'Space' || e.code === 'KeyF') {
      e.preventDefault();
      if (!this.keyBeamHeld) {
        this.keyBeamHeld = true;
        this.emitBeamIfChanged();
      }
      if (!e.repeat) {
        const { starId, point } = this.raycastAt(_centerNdc);
        if (starId) {
          this.callbacks.onFireBlazer(starId, point);
        }
      }
    } else if (!e.repeat && e.code === 'KeyE') {
      e.preventDefault();
      this.beamLatched = !this.beamLatched;
      this.emitBeamIfChanged();
    } else if (!e.repeat && e.code === 'KeyQ') {
      this.callbacks.onSecondaryCancel();
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    if (e.code === 'Space' || e.code === 'KeyF') {
      if (this.keyBeamHeld) {
        this.keyBeamHeld = false;
        this.emitBeamIfChanged();
      }
    }
  }

  private onBlur(): void {
    this.pointerBeamHeld = false;
    this.keyBeamHeld = false;
    this.touchBeamHeld = false;
    this.pointerDownActive = false;
    this.trackedPointerId = null;
    this.emitBeamIfChanged();
  }

  public dispose(): void {
    this.domElement.removeEventListener('pointermove', this.onPointerMoveBound);
    this.domElement.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    window.removeEventListener('pointercancel', this.onPointerUpBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
  }
}
