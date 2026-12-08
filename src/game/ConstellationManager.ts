import * as THREE from 'three';
import { PuzzleDefinition, StarNodeDef, starToWorldPosition } from './puzzles';

export interface ActiveStarObject {
  def: StarNodeDef;
  worldPos: THREE.Vector3;
  baseTint: THREE.Color;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  flareSprite: THREE.Sprite;
  ringMesh: THREE.Mesh;
  hintMesh: THREE.Mesh;
  baseScale: number;
  currentScale: number;
  illumination: number;
  revealed: boolean;
  ringOpacity: number;
}

const _camPos = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _toStar = new THREE.Vector3();
const _beamTint = new THREE.Color(0x9ce4ff);
const _discoveredTint = new THREE.Color(0xfff1c7);
const _workColor = new THREE.Color();

export class ConstellationManager {
  private readonly scene: THREE.Scene;
  private readonly activeGroup: THREE.Group;
  private readonly solvedGroup: THREE.Group;
  private readonly burstGroup: THREE.Group;

  private starMap = new Map<string, ActiveStarObject>();
  private hitMeshes: THREE.Mesh[] = [];
  private activePuzzle: PuzzleDefinition | null = null;
  private hoveredId: string | null = null;
  private journalHoveredId: string | null = null;
  private selectedId: string | null = null;
  private connectedIds = new Set<string>();
  private discoveredIds = new Set<string>();
  private hintedIds = new Set<string>();
  private isPuzzleSolved = false;

  private flareTexture: THREE.CanvasTexture;
  private sharedCoreGeo: THREE.SphereGeometry;
  private sharedHitGeo: THREE.SphereGeometry;
  private sharedRingGeo: THREE.RingGeometry;
  private sharedHintGeo: THREE.RingGeometry;

  // Completion particle burst state
  private burstPoints: THREE.Points | null = null;
  private burstVelocities: Float32Array | null = null;
  private burstAge = 0;
  private burstActive = false;

  private disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene, maxAnisotropy: number) {
    this.scene = scene;
    this.activeGroup = new THREE.Group();
    this.solvedGroup = new THREE.Group();
    this.burstGroup = new THREE.Group();
    this.scene.add(this.solvedGroup, this.activeGroup, this.burstGroup);

    this.flareTexture = this.createStarFlareTexture(maxAnisotropy);
    this.sharedCoreGeo = new THREE.SphereGeometry(0.14, 18, 18);
    this.sharedHitGeo = new THREE.SphereGeometry(0.68, 12, 12);
    this.sharedRingGeo = new THREE.RingGeometry(0.28, 0.35, 36);
    this.sharedHintGeo = new THREE.RingGeometry(0.42, 0.5, 36);

    this.disposables.push(
      this.flareTexture,
      this.sharedCoreGeo,
      this.sharedHitGeo,
      this.sharedRingGeo,
      this.sharedHintGeo
    );
  }

  private createStarFlareTexture(maxAnisotropy: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const c = 128;

    // Soft radial glow
    const grad = ctx.createRadialGradient(c, c, 2, c, c, 120);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    grad.addColorStop(0.14, 'rgba(235, 245, 255, 0.85)');
    grad.addColorStop(0.38, 'rgba(140, 195, 255, 0.28)');
    grad.addColorStop(1, 'rgba(80, 140, 255, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // 4-point diffraction spikes
    ctx.save();
    ctx.translate(c, c);
    for (let i = 0; i < 2; i++) {
      ctx.rotate(Math.PI / 2);
      const spike = ctx.createLinearGradient(-115, 0, 115, 0);
      spike.addColorStop(0, 'rgba(255,255,255,0)');
      spike.addColorStop(0.42, 'rgba(220,238,255,0.28)');
      spike.addColorStop(0.5, 'rgba(255,255,255,0.92)');
      spike.addColorStop(0.58, 'rgba(220,238,255,0.28)');
      spike.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = spike;
      ctx.beginPath();
      ctx.ellipse(0, 0, 115, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  public loadActivePuzzle(puzzle: PuzzleDefinition, alreadySolved = false): void {
    this.clearActivePuzzle();
    this.activePuzzle = puzzle;
    this.isPuzzleSolved = alreadySolved;

    for (const starDef of puzzle.stars) {
      const [wx, wy, wz] = starToWorldPosition(puzzle, starDef);
      const worldPos = new THREE.Vector3(wx, wy, wz);

      const group = new THREE.Group();
      group.position.copy(worldPos);

      const baseTint = new THREE.Color(starDef.color || '#e2eeff');

      // Core 3D star sphere
      const coreMat = new THREE.MeshBasicMaterial({ color: baseTint });
      const coreMesh = new THREE.Mesh(this.sharedCoreGeo, coreMat);
      const baseScale = starDef.magnitude;
      const initialIllum = alreadySolved ? 1.0 : 0.18;
      coreMesh.scale.setScalar(baseScale * (alreadySolved ? 1.45 : 0.6));
      group.add(coreMesh);

      // Additive diffraction flare sprite
      const spriteMat = new THREE.SpriteMaterial({
        map: this.flareTexture,
        color: baseTint,
        transparent: true,
        opacity: alreadySolved ? 1.0 : 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flareSprite = new THREE.Sprite(spriteMat);
      flareSprite.scale.setScalar(1.55 * baseScale);
      group.add(flareSprite);

      // Selection / Hover Reticle Ring
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf6c96e,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(this.sharedRingGeo, ringMat);
      group.add(ringMesh);

      // Hint pulse ring
      const hintMat = new THREE.MeshBasicMaterial({
        color: 0x7ae2ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const hintMesh = new THREE.Mesh(this.sharedHintGeo, hintMat);
      group.add(hintMesh);

      // Invisible raycast sphere on Layer 1
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      const hitMesh = new THREE.Mesh(this.sharedHitGeo, hitMat);
      hitMesh.layers.set(1);
      hitMesh.userData.starId = starDef.id;
      group.add(hitMesh);

      this.activeGroup.add(group);
      this.hitMeshes.push(hitMesh);

      this.starMap.set(starDef.id, {
        def: starDef,
        worldPos,
        baseTint,
        group,
        hitMesh,
        coreMesh,
        flareSprite,
        ringMesh,
        hintMesh,
        baseScale,
        currentScale: baseScale * (alreadySolved ? 1.45 : 0.6),
        illumination: initialIllum,
        revealed: alreadySolved,
        ringOpacity: 0,
      });
    }
  }

  public addSolvedBackdropPuzzle(puzzle: PuzzleDefinition): void {
    const existing = this.solvedGroup.getObjectByName(`solved-${puzzle.id}`);
    if (existing) return;

    const pGroup = new THREE.Group();
    pGroup.name = `solved-${puzzle.id}`;
    const accent = new THREE.Color(puzzle.accentColor);

    for (const starDef of puzzle.stars) {
      if (!starDef.isTarget) continue;
      const [wx, wy, wz] = starToWorldPosition(puzzle, starDef);
      const spriteMat = new THREE.SpriteMaterial({
        map: this.flareTexture,
        color: accent,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.position.set(wx, wy, wz);
      sprite.scale.setScalar(1.45 * starDef.magnitude);
      pGroup.add(sprite);
    }

    this.solvedGroup.add(pGroup);
  }

  public removeSolvedBackdropPuzzle(puzzleId: string): void {
    const existing = this.solvedGroup.getObjectByName(`solved-${puzzleId}`);
    if (existing) {
      existing.traverse((obj) => {
        if (obj instanceof THREE.Sprite) {
          obj.material.dispose();
        }
      });
      this.solvedGroup.remove(existing);
    }
  }

  public setInteractionState(
    hoveredId: string | null,
    journalHoveredId: string | null,
    selectedId: string | null,
    connectedIds: Set<string>,
    discoveredIds: Set<string>,
    hintedIds: Set<string>,
    isSolved: boolean
  ): void {
    this.hoveredId = hoveredId;
    this.journalHoveredId = journalHoveredId;
    this.selectedId = selectedId;
    this.connectedIds = connectedIds;
    this.discoveredIds = discoveredIds;
    this.hintedIds = hintedIds;
    this.isPuzzleSolved = isSolved;
  }

  public illuminateStarImmediately(starId: string): void {
    const star = this.starMap.get(starId);
    if (!star) return;
    star.illumination = 1.0;
    star.revealed = true;
  }

  public getHitMeshes(): THREE.Mesh[] {
    return this.hitMeshes;
  }

  public getStarWorldPosition(starId: string): THREE.Vector3 | null {
    return this.starMap.get(starId)?.worldPos ?? null;
  }

  public getActivePuzzle(): PuzzleDefinition | null {
    return this.activePuzzle;
  }

  public triggerCompletionBurst(): void {
    if (!this.activePuzzle) return;

    if (this.burstPoints) {
      this.burstPoints.geometry.dispose();
      (this.burstPoints.material as THREE.Material).dispose();
      this.burstGroup.remove(this.burstPoints);
    }

    const targetStars = this.activePuzzle.stars.filter((s) => s.isTarget);
    const particlesPerStar = 16;
    const total = targetStars.length * particlesPerStar;

    const positions = new Float32Array(total * 3);
    const velocities = new Float32Array(total * 3);
    const colors = new Float32Array(total * 3);

    const accent = new THREE.Color(this.activePuzzle.accentColor);
    const white = new THREE.Color('#ffffff');

    let idx = 0;
    for (const s of targetStars) {
      const node = this.starMap.get(s.id);
      if (!node) continue;
      for (let i = 0; i < particlesPerStar; i++) {
        positions[idx * 3] = node.worldPos.x;
        positions[idx * 3 + 1] = node.worldPos.y;
        positions[idx * 3 + 2] = node.worldPos.z;

        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 1.2 + Math.random() * 2.8;
        velocities[idx * 3] = Math.sin(phi) * Math.cos(theta) * speed;
        velocities[idx * 3 + 1] = Math.cos(phi) * speed;
        velocities[idx * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

        const mixCol = i % 3 === 0 ? white : accent;
        colors[idx * 3] = mixCol.r;
        colors[idx * 3 + 1] = mixCol.g;
        colors[idx * 3 + 2] = mixCol.b;
        idx++;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.34,
      map: this.flareTexture,
      vertexColors: true,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.burstPoints = new THREE.Points(geo, mat);
    this.burstPoints.frustumCulled = false;
    this.burstVelocities = velocities;
    this.burstAge = 0;
    this.burstActive = true;
    this.burstGroup.add(this.burstPoints);
  }

  public update(
    delta: number,
    elapsed: number,
    camera: THREE.Camera,
    beamActive = false,
    onStarRevealed?: () => void
  ): void {
    camera.getWorldPosition(_camPos);
    _camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

    const innerBeamRad = 0.085; // ~4.9° crisp optical beam core
    const outerBeamRad = 0.15; // ~8.6° narrow field-of-view falloff

    this.starMap.forEach((star, id) => {
      const isHovered = id === this.hoveredId;
      const isJournalHovered = id === this.journalHoveredId;
      const isSelected = id === this.selectedId;
      const isConnected = this.connectedIds.has(id);
      const isDiscovered =
        star.def.isTarget && (this.discoveredIds.has(id) || this.isPuzzleSolved);
      const isHinted = this.hintedIds.has(id) || isJournalHovered;
      const isDimmedDecoy = this.isPuzzleSolved && !star.def.isTarget;

      // Narrow projector beam FOV gradual star illumination
      _toStar.subVectors(star.worldPos, _camPos).normalize();
      const angle = Math.acos(THREE.MathUtils.clamp(_camForward.dot(_toStar), -1, 1));
      const inBeam = beamActive && angle < outerBeamRad;

      if (inBeam) {
        const coneFalloff = 1 - THREE.MathUtils.smoothstep(angle, innerBeamRad, outerBeamRad);
        star.illumination = Math.min(
          1.0,
          star.illumination + delta * (0.45 + 1.4 * coneFalloff)
        );
        if (!star.revealed && star.illumination >= 0.7) {
          star.revealed = true;
          onStarRevealed?.();
        }
      } else {
        const restingIllum =
          this.isPuzzleSolved || isDiscovered
            ? 1.0
            : star.revealed || isConnected || isSelected
              ? 0.76
              : isHovered || isJournalHovered
                ? 0.85
                : 0.18;
        star.illumination = THREE.MathUtils.damp(star.illumination, restingIllum, 2.8, delta);
      }

      // Scale target: dim un-swept stars gently, bloom stars in beam, brighten discovered constellation stars
      let targetScale = star.baseScale * THREE.MathUtils.lerp(0.54, 1.14, star.illumination);
      if (isDimmedDecoy) targetScale = star.baseScale * 0.42;
      else if (isSelected || isJournalHovered) targetScale = star.baseScale * 1.56;
      else if (isDiscovered) {
        targetScale = star.baseScale * (this.isPuzzleSolved ? 1.54 : 1.42);
      } else if (isHovered) {
        targetScale = star.baseScale * Math.max(1.24, 0.9 + 0.38 * star.illumination);
      } else if (isConnected) {
        targetScale = star.baseScale * 1.15;
      }

      star.currentScale = THREE.MathUtils.damp(star.currentScale, targetScale, 12, delta);
      const pulse = 1 + Math.sin(elapsed * 2.4 + star.worldPos.x) * 0.05;

      star.coreMesh.scale.setScalar(star.currentScale * pulse);
      const flareSpread = isDiscovered ? 2.08 : 1.72;
      star.flareSprite.scale.setScalar(star.currentScale * flareSpread * pulse);

      // Color tint blends blue crystal beam glow while swept, or radiant gold-white when discovered
      _workColor.copy(star.baseTint);
      if (inBeam) {
        _workColor.lerp(_beamTint, 0.42 * star.illumination);
      }
      if (isDiscovered) {
        _workColor.lerp(_discoveredTint, this.isPuzzleSolved ? 0.55 : 0.38);
      }
      (star.coreMesh.material as THREE.MeshBasicMaterial).color.copy(_workColor);
      const spriteMat = star.flareSprite.material as THREE.SpriteMaterial;
      spriteMat.color.copy(_workColor);

      spriteMat.opacity = isDimmedDecoy
        ? 0.26
        : isDiscovered || isSelected || isJournalHovered
          ? 1.0
          : THREE.MathUtils.clamp(0.28 + 0.72 * star.illumination, 0.28, 1.0);

      // Scale raycast hit-sphere smoothly with camera distance
      const dist = _camPos.distanceTo(star.worldPos);
      const hitFactor = THREE.MathUtils.clamp(dist / 20, 0.85, 1.55);
      star.hitMesh.scale.setScalar(hitFactor);

      // Billboard reticle rings toward camera
      star.ringMesh.quaternion.copy(camera.quaternion);
      star.hintMesh.quaternion.copy(camera.quaternion);

      const targetRingOpacity =
        isSelected || isJournalHovered ? 0.95 : isHovered ? 0.65 : 0;
      star.ringOpacity = THREE.MathUtils.damp(star.ringOpacity, targetRingOpacity, 14, delta);
      const ringMat = star.ringMesh.material as THREE.MeshBasicMaterial;
      ringMat.opacity = star.ringOpacity;
      ringMat.color.setHex(isSelected || isJournalHovered ? 0xf6c96e : 0x7fd4ff);
      star.ringMesh.scale.setScalar(
        isSelected || isJournalHovered ? 1.25 + Math.sin(elapsed * 4) * 0.1 : 1.05
      );

      const hintMat = star.hintMesh.material as THREE.MeshBasicMaterial;
      if (isHinted && (!this.isPuzzleSolved || isJournalHovered)) {
        hintMat.opacity = 0.5 + 0.4 * Math.sin(elapsed * 4.5);
        hintMat.color.setHex(isJournalHovered ? 0xf6c96e : 0x7ae2ff);
        star.hintMesh.scale.setScalar(1.08 + 0.16 * Math.sin(elapsed * 4.5));
      } else {
        hintMat.opacity = THREE.MathUtils.damp(hintMat.opacity, 0, 10, delta);
      }
    });

    // Update completion burst particles
    if (this.burstActive && this.burstPoints && this.burstVelocities) {
      this.burstAge += delta;
      const posAttr = this.burstPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const vel = this.burstVelocities;
      const damping = Math.exp(-1.7 * delta);

      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += vel[i] * delta;
        arr[i + 1] += vel[i + 1] * delta;
        arr[i + 2] += vel[i + 2] * delta;
        vel[i] *= damping;
        vel[i + 1] *= damping;
        vel[i + 2] *= damping;
      }
      posAttr.needsUpdate = true;

      const mat = this.burstPoints.material as THREE.PointsMaterial;
      mat.opacity = Math.max(0, 1 - this.burstAge / 2.2);
      if (this.burstAge >= 2.2) {
        this.burstActive = false;
        this.burstPoints.visible = false;
      }
    }
  }

  private clearActivePuzzle(): void {
    this.starMap.forEach((star) => {
      star.coreMesh.material instanceof THREE.Material && star.coreMesh.material.dispose();
      star.flareSprite.material.dispose();
      (star.ringMesh.material as THREE.Material).dispose();
      (star.hintMesh.material as THREE.Material).dispose();
      (star.hitMesh.material as THREE.Material).dispose();
      this.activeGroup.remove(star.group);
    });
    this.starMap.clear();
    this.hitMeshes = [];
    this.hoveredId = null;
    this.selectedId = null;
    this.connectedIds.clear();
    this.discoveredIds.clear();
    this.hintedIds.clear();
  }

  public dispose(): void {
    this.clearActivePuzzle();
    this.solvedGroup.traverse((obj) => {
      if (obj instanceof THREE.Sprite) obj.material.dispose();
    });
    if (this.burstPoints) {
      this.burstPoints.geometry.dispose();
      (this.burstPoints.material as THREE.Material).dispose();
    }
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
    this.scene.remove(this.solvedGroup, this.activeGroup, this.burstGroup);
  }
}
