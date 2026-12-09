import * as THREE from 'three';
import { PuzzleDefinition } from './puzzles';

const EYE_Y = -5.45;
const TERRACE_MAX_RADIUS = 20.4;
const PLINTH_MIN_RADIUS = 3.65;

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();

export class CameraController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private readonly onLookDelta?: (dx: number, dy: number) => void;
  private readonly onPointerLockChange?: (locked: boolean) => void;

  private yaw = 0;
  private pitch = 0.42;
  private targetYaw = 0;
  private targetPitch = 0.42;
  private targetFov = 60;

  private velocity = new THREE.Vector3();
  private heldKeys = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private titleOrbitMode = true;
  private isFocusing = false;

  private isPointerLocked = false;
  private lookPointerId: number | null = null;
  private activeTouchPoints = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private lastDragX = 0;
  private lastDragY = 0;
  private moveSpeedRatio = 0;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onDocPointerMoveBound: (e: PointerEvent) => void;
  private onCanvasPointerDownBound: (e: PointerEvent) => void;
  private onCanvasPointerMoveBound: (e: PointerEvent) => void;
  private onWindowPointerUpBound: (e: PointerEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onPointerLockChangeBound: () => void;
  private onContextMenuBound: (e: MouseEvent) => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    _isSoftwareGl: boolean,
    callbacks?: {
      onLookDelta?: (dx: number, dy: number) => void;
      onPointerLockChange?: (locked: boolean) => void;
    }
  ) {
    this.camera = camera;
    this.domElement = domElement;
    this.domElement.style.touchAction = 'none';
    this.onLookDelta = callbacks?.onLookDelta;
    this.onPointerLockChange = callbacks?.onPointerLockChange;

    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(0, EYE_Y, 4.5);

    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = this.handleBlur.bind(this);
    this.onDocPointerMoveBound = this.handleLockedPointerMove.bind(this);
    this.onCanvasPointerDownBound = this.handlePointerDown.bind(this);
    this.onCanvasPointerMoveBound = this.handleUnlockedPointerMove.bind(this);
    this.onWindowPointerUpBound = this.handlePointerUp.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);
    this.onPointerLockChangeBound = this.handlePointerLockChange.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('pointermove', this.onDocPointerMoveBound);
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.domElement.addEventListener('pointerdown', this.onCanvasPointerDownBound);
    this.domElement.addEventListener('pointermove', this.onCanvasPointerMoveBound);
    window.addEventListener('pointerup', this.onWindowPointerUpBound);
    window.addEventListener('pointercancel', this.onWindowPointerUpBound);
    this.domElement.addEventListener('wheel', this.onWheelBound, { passive: true });
    this.domElement.addEventListener('contextmenu', this.onContextMenuBound);
  }

  public setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.virtualMoveY = THREE.MathUtils.clamp(y, -1, 1);
  }

  public requestPointerLock(): void {
    if (this.titleOrbitMode) return;
    if (document.pointerLockElement === this.domElement) return;
    try {
      const result = this.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
      if (result && typeof result.catch === 'function') {
        result.catch(() => {});
      }
    } catch {
      // Fallback drag-look stays available automatically
    }
  }

  public exitPointerLock(): void {
    if (document.pointerLockElement === this.domElement) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore
      }
    }
  }

  public getPointerLocked(): boolean {
    return this.isPointerLocked;
  }

  public getMoveSpeedRatio(): number {
    return this.moveSpeedRatio;
  }

  public setTitleMode(enabled: boolean): void {
    this.titleOrbitMode = enabled;
    if (enabled) {
      this.exitPointerLock();
      this.heldKeys.clear();
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
      this.lookPointerId = null;
      this.activeTouchPoints.clear();
      this.lastPinchDist = null;
    }
  }

  public focusPuzzle(puzzle: PuzzleDefinition, instant = false): void {
    _desiredPos.set(puzzle.cameraPosition[0], EYE_Y, puzzle.cameraPosition[2]);
    _lookTarget.set(...puzzle.sectorCenter);

    if (instant) {
      this.camera.position.copy(_desiredPos);
    }

    const dx = _lookTarget.x - _desiredPos.x;
    const dy = _lookTarget.y - _desiredPos.y;
    const dz = _lookTarget.z - _desiredPos.z;
    const horiz = Math.hypot(dx, dz) || 1;

    this.targetYaw = Math.atan2(-dx, -dz);
    this.targetPitch = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -0.6, 1.32);

    if (instant) {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
      this.applyRotation();
      this.isFocusing = false;
    } else {
      this.isFocusing = true;
    }
  }

  private handleBlur(): void {
    this.heldKeys.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.lookPointerId = null;
    this.activeTouchPoints.clear();
    this.lastPinchDist = null;
  }

  private handlePointerLockChange(): void {
    this.isPointerLocked = document.pointerLockElement === this.domElement;
    if (!this.isPointerLocked) {
      this.lookPointerId = null;
    }
    this.onPointerLockChange?.(this.isPointerLocked);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.heldKeys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  private handlePointerDown(e: PointerEvent): void {
    if (this.titleOrbitMode || this.isPointerLocked) return;

    if (e.pointerType === 'touch') {
      this.activeTouchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activeTouchPoints.size === 2) {
        const pts = Array.from(this.activeTouchPoints.values());
        this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.lookPointerId = null;
        return;
      }
    }

    if (
      this.lookPointerId === null &&
      (e.pointerType === 'touch' || e.button === 0 || e.button === 2)
    ) {
      this.lookPointerId = e.pointerId;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (e.pointerType === 'touch') {
      this.activeTouchPoints.delete(e.pointerId);
      if (this.activeTouchPoints.size < 2) {
        this.lastPinchDist = null;
      }
    }
    if (this.lookPointerId === e.pointerId) {
      this.lookPointerId = null;
    }
  }

  private handleLockedPointerMove(e: PointerEvent): void {
    if (this.titleOrbitMode || !this.isPointerLocked) return;
    const dx = e.movementX || 0;
    const dy = e.movementY || 0;
    if (dx === 0 && dy === 0) return;

    this.isFocusing = false;
    const sensitivity = 0.0021;
    this.yaw -= dx * sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sensitivity, -0.62, 1.35);
    this.onLookDelta?.(dx, dy);
  }

  private handleUnlockedPointerMove(e: PointerEvent): void {
    if (this.titleOrbitMode || this.isPointerLocked) return;

    if (e.pointerType === 'touch' && this.activeTouchPoints.has(e.pointerId)) {
      this.activeTouchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activeTouchPoints.size === 2 && this.lastPinchDist !== null) {
        const pts = Array.from(this.activeTouchPoints.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const delta = this.lastPinchDist - dist;
        this.lastPinchDist = dist;
        this.targetFov = THREE.MathUtils.clamp(this.targetFov + delta * 0.08, 34, 66);
        return;
      }
    }

    if (this.lookPointerId !== e.pointerId) return;

    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    if (dx === 0 && dy === 0) return;

    this.isFocusing = false;
    const sensitivity = e.pointerType === 'touch' ? 0.0042 : 0.0032;
    this.yaw -= dx * sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sensitivity, -0.62, 1.35);
    this.onLookDelta?.(dx, dy);
  }

  private handleWheel(e: WheelEvent): void {
    if (this.titleOrbitMode) return;
    this.targetFov = THREE.MathUtils.clamp(this.targetFov + e.deltaY * 0.025, 34, 66);
  }

  private applyRotation(): void {
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;
  }

  public update(delta: number, elapsed: number): void {
    if (Math.abs(this.camera.fov - this.targetFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, 10, delta);
      this.camera.updateProjectionMatrix();
    }

    if (this.titleOrbitMode) {
      const angle = elapsed * 0.09;
      this.camera.position.set(
        Math.sin(angle) * 6.5,
        EYE_Y + 0.6 + Math.sin(elapsed * 0.35) * 0.25,
        5.5 + Math.cos(angle) * 2.2
      );
      _lookTarget.set(0, 5.2, -15.5);
      this.camera.lookAt(_lookTarget);
      this.moveSpeedRatio = 0;
      return;
    }

    if (this.isFocusing) {
      let yawDiff = this.targetYaw - this.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;

      const t = 1 - Math.exp(-5.0 * delta);
      this.yaw += yawDiff * t;
      this.pitch = THREE.MathUtils.lerp(this.pitch, this.targetPitch, t);
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, _desiredPos.x, t);
      this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, _desiredPos.z, t);

      if (
        Math.abs(yawDiff) < 0.005 &&
        Math.abs(this.targetPitch - this.pitch) < 0.005 &&
        Math.hypot(this.camera.position.x - _desiredPos.x, this.camera.position.z - _desiredPos.z) < 0.05
      ) {
        this.yaw = this.targetYaw;
        this.pitch = this.targetPitch;
        this.camera.position.x = _desiredPos.x;
        this.camera.position.z = _desiredPos.z;
        this.isFocusing = false;
      }
    }

    this.applyRotation();

    const keyF =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    const keyR =
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0) -
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0);

    const moveF = THREE.MathUtils.clamp(keyF + this.virtualMoveY, -1, 1);
    const moveR = THREE.MathUtils.clamp(keyR + this.virtualMoveX, -1, 1);

    if (Math.abs(moveF) > 0.01 || Math.abs(moveR) > 0.01) {
      this.isFocusing = false;
    }

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    _moveDir.set(0, 0, 0);
    _moveDir.addScaledVector(_forward, moveF);
    _moveDir.addScaledVector(_right, moveR);
    const moveMag = Math.min(1, _moveDir.length());
    if (moveMag > 0.001) {
      _moveDir.normalize().multiplyScalar(moveMag);
    }

    const sprint = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');
    const maxSpeed = sprint ? 6.6 : 4.5;
    const targetVx = _moveDir.x * maxSpeed;
    const targetVz = _moveDir.z * maxSpeed;

    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVx, 11, delta);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVz, 11, delta);

    this.camera.position.x += this.velocity.x * delta;
    this.camera.position.z += this.velocity.z * delta;

    const distFromCenter = Math.hypot(this.camera.position.x, this.camera.position.z);
    if (distFromCenter < PLINTH_MIN_RADIUS && distFromCenter > 0.0001) {
      const push = PLINTH_MIN_RADIUS / distFromCenter;
      this.camera.position.x *= push;
      this.camera.position.z *= push;
    } else if (distFromCenter > TERRACE_MAX_RADIUS) {
      const pull = TERRACE_MAX_RADIUS / distFromCenter;
      this.camera.position.x *= pull;
      this.camera.position.z *= pull;
    }

    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.moveSpeedRatio = THREE.MathUtils.clamp(horizSpeed / 4.5, 0, 1.3);

    const bobOffset = Math.sin(elapsed * 7.5) * 0.032 * Math.min(1, this.moveSpeedRatio);
    this.camera.position.y = EYE_Y + bobOffset;
  }

  public dispose(): void {
    this.exitPointerLock();
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('pointermove', this.onDocPointerMoveBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.domElement.removeEventListener('pointerdown', this.onCanvasPointerDownBound);
    this.domElement.removeEventListener('pointermove', this.onCanvasPointerMoveBound);
    window.removeEventListener('pointerup', this.onWindowPointerUpBound);
    window.removeEventListener('pointercancel', this.onWindowPointerUpBound);
    this.domElement.removeEventListener('wheel', this.onWheelBound);
    this.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
  }
}
