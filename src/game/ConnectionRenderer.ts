import * as THREE from 'three';
import { EdgePair, PuzzleDefinition, starToWorldPosition } from './puzzles';
import { makeEdgeKey } from './PuzzleValidator';

interface BeamVisual {
  key: string;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  glowMesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  fullLength: number;
  progress: number;
  isValidEdge: boolean;
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();

export class ConnectionRenderer {
  private readonly scene: THREE.Scene;
  private readonly activeLinesGroup: THREE.Group;
  private readonly solvedLinesGroup: THREE.Group;
  private readonly unitCylinderGeo: THREE.CylinderGeometry;

  private beams = new Map<string, BeamVisual>();
  private previewBeam: {
    group: THREE.Group;
    coreMesh: THREE.Mesh;
  };
  private isSolvedGlow = false;
  private solvedAccent = new THREE.Color('#f6c96e');

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.activeLinesGroup = new THREE.Group();
    this.solvedLinesGroup = new THREE.Group();
    this.scene.add(this.solvedLinesGroup, this.activeLinesGroup);

    // Unit cylinder along Y from -0.5 to +0.5
    this.unitCylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);

    // Hover preview tether
    const previewMat = new THREE.MeshBasicMaterial({
      color: 0x99ccff,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const previewMesh = new THREE.Mesh(this.unitCylinderGeo, previewMat);
    const previewGroup = new THREE.Group();
    previewGroup.visible = false;
    previewGroup.add(previewMesh);
    this.activeLinesGroup.add(previewGroup);
    this.previewBeam = { group: previewGroup, coreMesh: previewMesh };
  }

  private orientBetween(
    mesh: THREE.Object3D,
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    lengthOverride?: number
  ): number {
    _dir.subVectors(b, a);
    const len = _dir.length();
    if (len < 0.0001) return 0;

    const currentLen = lengthOverride !== undefined ? lengthOverride : len;
    _dir.normalize();
    _mid.copy(a).addScaledVector(_dir, currentLen * 0.5);
    _quat.setFromUnitVectors(_up, _dir);

    mesh.position.copy(_mid);
    mesh.quaternion.copy(_quat);
    mesh.scale.set(radius, currentLen, radius);
    return len;
  }

  public syncEdges(
    edges: EdgePair[],
    getStarPos: (id: string) => THREE.Vector3 | null,
    isEdgeValid: (a: string, b: string) => boolean
  ): void {
    const desiredKeys = new Set<string>();

    for (const [a, b] of edges) {
      const key = makeEdgeKey(a, b);
      desiredKeys.add(key);

      if (!this.beams.has(key)) {
        const posA = getStarPos(a);
        const posB = getStarPos(b);
        if (!posA || !posB) continue;

        const valid = isEdgeValid(a, b);
        const group = new THREE.Group();

        const coreMat = new THREE.MeshBasicMaterial({
          color: valid ? 0xe8f3ff : 0xe3a89c,
          transparent: true,
          opacity: valid ? 0.94 : 0.72,
        });
        const glowMat = new THREE.MeshBasicMaterial({
          color: valid ? 0x7cb8ff : 0xc97b74,
          transparent: true,
          opacity: valid ? 0.34 : 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });

        const coreMesh = new THREE.Mesh(this.unitCylinderGeo, coreMat);
        const glowMesh = new THREE.Mesh(this.unitCylinderGeo, glowMat);
        group.add(glowMesh, coreMesh);
        this.activeLinesGroup.add(group);

        this.beams.set(key, {
          key,
          group,
          coreMesh,
          glowMesh,
          start: posA.clone(),
          end: posB.clone(),
          fullLength: posA.distanceTo(posB),
          progress: 0.02,
          isValidEdge: valid,
        });
      }
    }

    // Remove undone or reset edges
    this.beams.forEach((beam, key) => {
      if (!desiredKeys.has(key)) {
        (beam.coreMesh.material as THREE.Material).dispose();
        (beam.glowMesh.material as THREE.Material).dispose();
        this.activeLinesGroup.remove(beam.group);
        this.beams.delete(key);
      }
    });
  }

  public updatePreview(
    fromPos: THREE.Vector3 | null,
    toPos: THREE.Vector3 | null
  ): void {
    if (!fromPos || !toPos || fromPos.distanceToSquared(toPos) < 0.001) {
      this.previewBeam.group.visible = false;
      return;
    }
    this.previewBeam.group.visible = true;
    this.orientBetween(this.previewBeam.coreMesh, fromPos, toPos, 0.026);
  }

  public setSolvedState(solved: boolean, accentHex?: string): void {
    this.isSolvedGlow = solved;
    if (accentHex) {
      this.solvedAccent.set(accentHex);
    }
  }

  public addSolvedBackdropEdges(puzzle: PuzzleDefinition): void {
    const groupName = `solved-lines-${puzzle.id}`;
    if (this.solvedLinesGroup.getObjectByName(groupName)) return;

    const pGroup = new THREE.Group();
    pGroup.name = groupName;
    const accent = new THREE.Color(puzzle.accentColor);

    const posMap = new Map<string, THREE.Vector3>();
    for (const s of puzzle.stars) {
      const [wx, wy, wz] = starToWorldPosition(puzzle, s);
      posMap.set(s.id, new THREE.Vector3(wx, wy, wz));
    }

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfff5db,
      transparent: true,
      opacity: 0.55,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (const [a, b] of puzzle.solutionEdges) {
      const pa = posMap.get(a);
      const pb = posMap.get(b);
      if (!pa || !pb) continue;
      const core = new THREE.Mesh(this.unitCylinderGeo, coreMat);
      const glow = new THREE.Mesh(this.unitCylinderGeo, glowMat);
      this.orientBetween(core, pa, pb, 0.024);
      this.orientBetween(glow, pa, pb, 0.075);
      pGroup.add(glow, core);
    }

    this.solvedLinesGroup.add(pGroup);
  }

  public removeSolvedBackdropEdges(puzzleId: string): void {
    const existing = this.solvedLinesGroup.getObjectByName(`solved-lines-${puzzleId}`);
    if (existing) {
      existing.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          (obj.material as THREE.Material).dispose();
        }
      });
      this.solvedLinesGroup.remove(existing);
    }
  }

  public update(delta: number, elapsed: number): void {
    this.beams.forEach((beam) => {
      if (beam.progress < 1) {
        beam.progress = Math.min(1, beam.progress + delta * 4.5);
      }
      const eased = 1 - Math.pow(1 - beam.progress, 3);
      const currentLen = beam.fullLength * eased;

      const coreRadius = this.isSolvedGlow ? 0.044 : 0.032;
      const glowRadius = this.isSolvedGlow
        ? 0.13 + Math.sin(elapsed * 3.5) * 0.02
        : 0.088 + Math.sin(elapsed * 2.5 + beam.start.x) * 0.012;

      this.orientBetween(beam.coreMesh, beam.start, beam.end, coreRadius, currentLen);
      this.orientBetween(beam.glowMesh, beam.start, beam.end, glowRadius, currentLen);

      const coreMat = beam.coreMesh.material as THREE.MeshBasicMaterial;
      const glowMat = beam.glowMesh.material as THREE.MeshBasicMaterial;

      if (this.isSolvedGlow) {
        coreMat.color.setHex(0xfff8e6);
        glowMat.color.copy(this.solvedAccent);
        glowMat.opacity = 0.45 + 0.15 * Math.sin(elapsed * 3.5);
      } else if (beam.isValidEdge) {
        coreMat.color.setHex(0xe8f3ff);
        glowMat.color.setHex(0x74b5ff);
        glowMat.opacity = 0.34;
      } else {
        coreMat.color.setHex(0xe8aea2);
        glowMat.color.setHex(0xc97b74);
        glowMat.opacity = 0.22;
      }
    });
  }

  public clearActive(): void {
    this.beams.forEach((beam) => {
      (beam.coreMesh.material as THREE.Material).dispose();
      (beam.glowMesh.material as THREE.Material).dispose();
      this.activeLinesGroup.remove(beam.group);
    });
    this.beams.clear();
    this.previewBeam.group.visible = false;
    this.isSolvedGlow = false;
  }

  public dispose(): void {
    this.clearActive();
    (this.previewBeam.coreMesh.material as THREE.Material).dispose();
    this.solvedLinesGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        (obj.material as THREE.Material).dispose();
      }
    });
    this.unitCylinderGeo.dispose();
    this.scene.remove(this.solvedLinesGroup, this.activeLinesGroup);
  }
}
