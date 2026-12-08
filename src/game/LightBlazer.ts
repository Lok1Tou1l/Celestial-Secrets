import * as THREE from 'three';

interface FiredBolt {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  glowMesh: THREE.Mesh;
  age: number;
  duration: number;
}

const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _muzzleWorld = new THREE.Vector3();

/**
 * Handheld Celestial Projector combining an antique brass astrolabe
 * and optical lantern with rotating astronomical rings, a glowing blue
 * central crystal, and a narrow volumetric skyward beam.
 */
export class LightBlazer {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.Camera;
  private readonly rootGroup: THREE.Group;
  private readonly swayGroup: THREE.Group;
  private readonly recoilGroup: THREE.Group;
  private readonly activationLever: THREE.Mesh;

  // Rotating astronomical rings around the crystal
  private readonly outerAstroRing: THREE.Group;
  private readonly middleAstroRing: THREE.Group;
  private readonly innerAstroRing: THREE.Group;

  // Glowing blue crystal & internal lantern glow
  private readonly centerCrystal: THREE.Mesh;
  private readonly innerCrystalCore: THREE.Mesh;
  private readonly crystalMat: THREE.MeshPhysicalMaterial;
  private readonly crystalCoreMat: THREE.MeshStandardMaterial;
  private readonly crystalLight: THREE.PointLight;
  private readonly muzzleAnchor: THREE.Object3D;

  // Narrow continuous skyward projector beam
  private readonly beamGroup: THREE.Group;
  private readonly beamOuterMat: THREE.ShaderMaterial;
  private readonly beamInnerMat: THREE.ShaderMaterial;
  private beamIntensity = 0;

  // Alignment pulse bolts when linking stars
  private readonly boltsGroup: THREE.Group;
  private readonly boltCylinderGeo: THREE.CylinderGeometry;
  private activeBolts: FiredBolt[] = [];

  private swayX = 0;
  private swayY = 0;
  private recoil = 0;
  private flashIntensity = 0;
  private targetLockBlend = 0;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(
    scene: THREE.Scene,
    camera: THREE.Camera,
    isSoftwareGl = false,
    maxAnisotropy = 4
  ) {
    this.scene = scene;
    this.camera = camera;

    this.rootGroup = new THREE.Group();
    // Comfortably framed in lower-right FPS foreground, angled gently toward center crosshair
    this.rootGroup.position.set(0.24, -0.21, -0.44);
    this.rootGroup.rotation.set(0.06, 0.14, -0.04);

    this.swayGroup = new THREE.Group();
    this.recoilGroup = new THREE.Group();
    this.rootGroup.add(this.swayGroup);
    this.swayGroup.add(this.recoilGroup);

    // Calibrated antique brass, dark bronze, leather/walnut, optical glass & sapphire crystal PBR materials
    const dialTex = this.createAstrolabeDialTexture(maxAnisotropy);
    const agedBrassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdda84e,
      roughness: 0.22,
      metalness: 0.94,
      anisotropy: 0.72,
      clearcoat: 0.25,
    });
    const engravedBrassMat = new THREE.MeshPhysicalMaterial({
      map: dialTex,
      roughness: 0.28,
      metalness: 0.88,
      anisotropy: 0.5,
    });
    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: 0x4b3620,
      roughness: 0.52,
      metalness: 0.76,
    });
    const walnutGripMat = new THREE.MeshStandardMaterial({
      color: 0x26160d,
      roughness: 0.86,
      metalness: 0.06,
    });
    const lanternGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff2ff,
      roughness: 0.06,
      metalness: 0.0,
      ior: 1.52,
      thickness: 0.06,
      clearcoat: 1.0,
      transmission: isSoftwareGl ? 0 : 0.88,
      transparent: true,
      opacity: isSoftwareGl ? 0.22 : 1.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const lensGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xa8e1ff,
      emissive: 0x1e66b8,
      emissiveIntensity: 0.45,
      roughness: 0.05,
      metalness: 0.0,
      ior: 1.58,
      clearcoat: 1.0,
      transmission: isSoftwareGl ? 0 : 0.8,
      transparent: true,
      opacity: isSoftwareGl ? 0.45 : 0.92,
      depthWrite: false,
    });

    this.crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x4db8ff,
      emissive: 0x1678ff,
      emissiveIntensity: 1.4,
      roughness: 0.08,
      metalness: 0.05,
      ior: 1.77,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.92,
    });
    this.crystalCoreMat = new THREE.MeshStandardMaterial({
      color: 0xdcf4ff,
      emissive: 0x62cbff,
      emissiveIntensity: 2.2,
      roughness: 0.1,
      metalness: 0.0,
    });

    // 1. Turned Ergonomic Walnut & Brass Handle (LatheGeometry)
    const gripProfile = [
      new THREE.Vector2(0.001, -0.155),
      new THREE.Vector2(0.024, -0.15),
      new THREE.Vector2(0.02, -0.135),
      new THREE.Vector2(0.021, -0.055),
      new THREE.Vector2(0.025, -0.03),
      new THREE.Vector2(0.018, -0.015),
      new THREE.Vector2(0.001, -0.015),
    ];
    const gripGeo = new THREE.LatheGeometry(gripProfile, 16);
    const gripMesh = new THREE.Mesh(gripGeo, walnutGripMat);
    gripMesh.position.set(0, -0.045, 0.035);
    gripMesh.rotation.x = 0.24;
    this.recoilGroup.add(gripMesh);

    // Brass handle pommel ring
    const pommelGeo = new THREE.TorusGeometry(0.019, 0.0045, 8, 18);
    const pommelMesh = new THREE.Mesh(pommelGeo, agedBrassMat);
    pommelMesh.position.set(0, -0.205, 0.072);
    pommelMesh.rotation.y = Math.PI / 2;
    this.recoilGroup.add(pommelMesh);

    // 2. Brass Guard & Thumb Activation Lever
    const guardGeo = new THREE.TorusGeometry(0.032, 0.0045, 8, 20, Math.PI * 1.05);
    const guardMesh = new THREE.Mesh(guardGeo, agedBrassMat);
    guardMesh.position.set(0, -0.078, 0.0);
    guardMesh.rotation.y = Math.PI / 2;
    this.recoilGroup.add(guardMesh);

    const leverGeo = new THREE.BoxGeometry(0.01, 0.042, 0.014);
    this.activationLever = new THREE.Mesh(leverGeo, darkBronzeMat);
    this.activationLever.position.set(0, -0.068, 0.004);
    this.activationLever.rotation.x = 0.25;
    this.recoilGroup.add(this.activationLever);

    // 3. Stepped Brass Lantern Base Housing & Engraved Degree Collar
    const basePlinthGeo = new THREE.CylinderGeometry(0.068, 0.054, 0.028, 12);
    const basePlinth = new THREE.Mesh(basePlinthGeo, darkBronzeMat);
    basePlinth.position.set(0, -0.042, -0.03);
    this.recoilGroup.add(basePlinth);

    const bezelRingGeo = new THREE.CylinderGeometry(0.074, 0.074, 0.012, 24);
    const bezelRing = new THREE.Mesh(bezelRingGeo, engravedBrassMat);
    bezelRing.position.set(0, -0.026, -0.03);
    this.recoilGroup.add(bezelRing);

    // Lantern Chassis centered at (0, 0.045, -0.03) tilted forward slightly toward aim
    const lanternFrame = new THREE.Group();
    lanternFrame.position.set(0, 0.048, -0.03);
    lanternFrame.rotation.x = -0.34; // Angles projector cage & objective forward into sky view
    this.recoilGroup.add(lanternFrame);

    // 4. Four Ornate Brass Lantern Stanchion Pillars
    const pillarGeo = new THREE.CylinderGeometry(0.0045, 0.0055, 0.135, 8);
    const pillarRadius = 0.066;
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const pillar = new THREE.Mesh(pillarGeo, agedBrassMat);
      pillar.position.set(Math.cos(ang) * pillarRadius, 0, Math.sin(ang) * pillarRadius);
      lanternFrame.add(pillar);
    }

    // 5. Outer Engraved Brass Astrolabe Meridian Arch & Horizon Plate
    const meridianGeo = new THREE.TorusGeometry(0.082, 0.0065, 10, 40);
    const meridianMesh = new THREE.Mesh(meridianGeo, engravedBrassMat);
    meridianMesh.rotation.y = Math.PI / 2;
    lanternFrame.add(meridianMesh);

    const horizonCollarGeo = new THREE.TorusGeometry(0.072, 0.0055, 10, 36);
    const lowerCollar = new THREE.Mesh(horizonCollarGeo, agedBrassMat);
    lowerCollar.rotation.x = Math.PI / 2;
    lowerCollar.position.y = -0.066;
    const upperCollar = new THREE.Mesh(horizonCollarGeo, agedBrassMat);
    upperCollar.rotation.x = Math.PI / 2;
    upperCollar.position.y = 0.066;
    lanternFrame.add(lowerCollar, upperCollar);

    // 6. Protective Glass Lantern Cylinder (sorted cleanly outside rings/crystal)
    const glassCylGeo = new THREE.CylinderGeometry(0.061, 0.061, 0.126, 28, 1, true);
    const glassCyl = new THREE.Mesh(glassCylGeo, lanternGlassMat);
    glassCyl.renderOrder = 3;
    lanternFrame.add(glassCyl);

    // 7. Upper Brass Canopy & Tapered Optical Collimator Nozzle
    const canopyGeo = new THREE.CylinderGeometry(0.042, 0.072, 0.032, 16);
    const canopyMesh = new THREE.Mesh(canopyGeo, darkBronzeMat);
    canopyMesh.position.y = 0.082;
    lanternFrame.add(canopyMesh);

    const nozzleGeo = new THREE.CylinderGeometry(0.025, 0.038, 0.056, 16);
    const nozzleMesh = new THREE.Mesh(nozzleGeo, agedBrassMat);
    nozzleMesh.position.y = 0.118;
    lanternFrame.add(nozzleMesh);

    const lensRimGeo = new THREE.TorusGeometry(0.026, 0.0045, 8, 24);
    const lensRim = new THREE.Mesh(lensRimGeo, agedBrassMat);
    lensRim.rotation.x = Math.PI / 2;
    lensRim.position.y = 0.146;
    lanternFrame.add(lensRim);

    const lensDiscGeo = new THREE.CylinderGeometry(0.023, 0.023, 0.008, 20);
    const lensDisc = new THREE.Mesh(lensDiscGeo, lensGlassMat);
    lensDisc.position.y = 0.144;
    lensDisc.renderOrder = 4;
    lanternFrame.add(lensDisc);

    // 8. Three Small Rotating Astronomical Rings Nested Around Crystal Center
    this.outerAstroRing = new THREE.Group();
    const outerRingGeo = new THREE.TorusGeometry(0.054, 0.0036, 8, 36);
    const outerRingMesh = new THREE.Mesh(outerRingGeo, agedBrassMat);
    this.outerAstroRing.add(outerRingMesh);
    this.outerAstroRing.rotation.set(0.35, 0.2, 0);
    lanternFrame.add(this.outerAstroRing);

    this.middleAstroRing = new THREE.Group();
    const midRingGeo = new THREE.TorusGeometry(0.044, 0.0032, 8, 32);
    const midRingMesh = new THREE.Mesh(midRingGeo, engravedBrassMat);
    this.middleAstroRing.add(midRingMesh);
    // Tiny cardinal brass pointer pins on middle ring
    const pinGeo = new THREE.ConeGeometry(0.0035, 0.011, 6);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const pin = new THREE.Mesh(pinGeo, agedBrassMat);
      pin.position.set(Math.cos(a) * 0.044, Math.sin(a) * 0.044, 0);
      pin.rotation.z = a + Math.PI / 2;
      this.middleAstroRing.add(pin);
    }
    this.middleAstroRing.rotation.set(Math.PI / 2.6, 0, 0.4);
    lanternFrame.add(this.middleAstroRing);

    this.innerAstroRing = new THREE.Group();
    const innerRingGeo = new THREE.TorusGeometry(0.034, 0.0026, 8, 28);
    const innerRingMesh = new THREE.Mesh(innerRingGeo, agedBrassMat);
    this.innerAstroRing.add(innerRingMesh);
    this.innerAstroRing.rotation.set(Math.PI / 2, 0.3, 0);
    lanternFrame.add(this.innerAstroRing);

    // 9. Glowing Blue Crystal at the Geometric Center
    const crystalGeo = new THREE.OctahedronGeometry(0.022, 0);
    crystalGeo.scale(0.85, 1.42, 0.85);
    this.centerCrystal = new THREE.Mesh(crystalGeo, this.crystalMat);
    lanternFrame.add(this.centerCrystal);

    const coreCrystalGeo = new THREE.OctahedronGeometry(0.011, 0);
    coreCrystalGeo.scale(0.8, 1.35, 0.8);
    this.innerCrystalCore = new THREE.Mesh(coreCrystalGeo, this.crystalCoreMat);
    lanternFrame.add(this.innerCrystalCore);

    // Internal blue crystal illumination lighting the brass cage & rings
    this.crystalLight = new THREE.PointLight(0x4eb8ff, 1.6, 4.5, 1.8);
    this.crystalLight.position.set(0, 0, 0);
    lanternFrame.add(this.crystalLight);

    // 10. Muzzle Anchor & Narrow Skyward Volumetric Beam
    this.muzzleAnchor = new THREE.Object3D();
    this.muzzleAnchor.position.set(0, 0.148, 0);
    lanternFrame.add(this.muzzleAnchor);

    // Align the narrow beam cleanly from the projector lens straight into the sky crosshair (camera -Z)
    const beamLength = 30;
    this.beamGroup = new THREE.Group();
    // Place beam origin at muzzle anchor in recoilGroup space, oriented toward (0, 0, -26) in camera space
    const muzzleLocal = new THREE.Vector3(0, 0.148, 0);
    lanternFrame.updateMatrix();
    muzzleLocal.applyMatrix4(lanternFrame.matrix);
    this.beamGroup.position.copy(muzzleLocal);

    // Compute local direction from muzzleLocal (inside rootGroup) toward camera crosshair target
    const crosshairCamSpace = new THREE.Vector3(0, 0, -28);
    this.rootGroup.updateMatrix();
    const invRoot = this.rootGroup.matrix.clone().invert();
    const targetLocal = crosshairCamSpace.applyMatrix4(invRoot);
    const beamDir = targetLocal.sub(muzzleLocal).normalize();
    const beamQuat = new THREE.Quaternion().setFromUnitVectors(_up, beamDir);
    this.beamGroup.quaternion.copy(beamQuat);
    this.recoilGroup.add(this.beamGroup);

    const outerConeGeo = new THREE.CylinderGeometry(1.55, 0.024, beamLength, 28, 1, true);
    outerConeGeo.translate(0, beamLength * 0.5, 0);
    const innerConeGeo = new THREE.CylinderGeometry(0.48, 0.012, beamLength, 20, 1, true);
    innerConeGeo.translate(0, beamLength * 0.5, 0);

    const beamVertexShader = `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `;

    this.beamOuterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uColor: { value: new THREE.Color(0x4eb8ff) },
      },
      vertexShader: beamVertexShader,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.75);
          float lengthFade = smoothstep(0.0, 0.04, vUv.y) * pow(1.0 - vUv.y, 0.9);
          float pulse = 0.85 + 0.15 * sin(vUv.y * 24.0 - uTime * 5.2);
          float alpha = fresnel * lengthFade * pulse * uIntensity * 0.42;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.beamInnerMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uColor: { value: new THREE.Color(0xc8f0ff) },
      },
      vertexShader: beamVertexShader,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.2);
          float lengthFade = smoothstep(0.0, 0.03, vUv.y) * pow(1.0 - vUv.y, 1.25);
          float shimmer = 0.9 + 0.1 * sin(vUv.y * 36.0 - uTime * 7.5);
          float alpha = fresnel * lengthFade * shimmer * uIntensity * 0.68;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const outerBeamMesh = new THREE.Mesh(outerConeGeo, this.beamOuterMat);
    const innerBeamMesh = new THREE.Mesh(innerConeGeo, this.beamInnerMat);
    outerBeamMesh.renderOrder = 5;
    innerBeamMesh.renderOrder = 6;
    this.beamGroup.add(outerBeamMesh, innerBeamMesh);
    this.beamGroup.visible = false;

    this.camera.add(this.rootGroup);

    // World-space container for alignment pulse bolts
    this.boltsGroup = new THREE.Group();
    this.scene.add(this.boltsGroup);
    this.boltCylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);

    this.disposables.push(
      dialTex,
      agedBrassMat,
      engravedBrassMat,
      darkBronzeMat,
      walnutGripMat,
      lanternGlassMat,
      lensGlassMat,
      this.crystalMat,
      this.crystalCoreMat,
      gripGeo,
      pommelGeo,
      guardGeo,
      leverGeo,
      basePlinthGeo,
      bezelRingGeo,
      pillarGeo,
      meridianGeo,
      horizonCollarGeo,
      glassCylGeo,
      canopyGeo,
      nozzleGeo,
      lensRimGeo,
      lensDiscGeo,
      outerRingGeo,
      midRingGeo,
      pinGeo,
      innerRingGeo,
      crystalGeo,
      coreCrystalGeo,
      outerConeGeo,
      innerConeGeo,
      this.beamOuterMat,
      this.beamInnerMat,
      this.boltCylinderGeo
    );
  }

  private createAstrolabeDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#c89238';
    ctx.fillRect(0, 0, 512, 128);

    // Subtle brushed brass grain
    for (let y = 0; y < 128; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? 'rgba(255,230,175,0.12)' : 'rgba(65,40,12,0.12)';
      ctx.fillRect(0, y, 512, 1);
    }

    // Engraved astronomical graduation ticks
    ctx.strokeStyle = '#33200a';
    for (let i = 0; i < 64; i++) {
      const x = (i / 64) * 512;
      const major = i % 4 === 0;
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, major ? 42 : 24);
      ctx.moveTo(x, 128);
      ctx.lineTo(x, 128 - (major ? 42 : 24));
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  public setVisible(visible: boolean): void {
    this.rootGroup.visible = visible;
  }

  public addLookSway(dx: number, dy: number): void {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00018, -0.042, 0.042);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00018, -0.032, 0.032);
  }

  public fireAt(targetWorldPos: THREE.Vector3, hitStar: boolean): void {
    this.recoil = 0.85;
    this.flashIntensity = hitStar ? 5.2 : 3.0;

    this.camera.updateMatrixWorld(true);
    this.muzzleAnchor.getWorldPosition(_muzzleWorld);

    _dir.subVectors(targetWorldPos, _muzzleWorld);
    const len = _dir.length();
    if (len < 0.05) return;

    _dir.normalize();
    _mid.copy(_muzzleWorld).addScaledVector(_dir, len * 0.5);
    _quat.setFromUnitVectors(_up, _dir);

    const group = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({
      color: hitStar ? 0xfff5d4 : 0xc0ecff,
      transparent: true,
      opacity: 1.0,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: hitStar ? 0xf6c96e : 0x4eb8ff,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const coreMesh = new THREE.Mesh(this.boltCylinderGeo, coreMat);
    const glowMesh = new THREE.Mesh(this.boltCylinderGeo, glowMat);

    coreMesh.position.copy(_mid);
    coreMesh.quaternion.copy(_quat);
    coreMesh.scale.set(0.028, len, 0.028);

    glowMesh.position.copy(_mid);
    glowMesh.quaternion.copy(_quat);
    glowMesh.scale.set(0.095, len, 0.095);

    group.add(glowMesh, coreMesh);
    this.boltsGroup.add(group);

    this.activeBolts.push({
      group,
      coreMesh,
      glowMesh,
      age: 0,
      duration: hitStar ? 0.34 : 0.22,
    });
  }

  public update(
    delta: number,
    elapsed: number,
    moveSpeedRatio: number,
    isAimingAtStar: boolean,
    hasSelectedStar: boolean,
    isBeamActive = false
  ): void {
    // Smooth handheld sway & terrace walk bob
    this.swayX = THREE.MathUtils.damp(this.swayX, 0, 10, delta);
    this.swayY = THREE.MathUtils.damp(this.swayY, 0, 10, delta);
    const bobX = Math.cos(elapsed * 7.5) * 0.011 * moveSpeedRatio;
    const bobY = Math.abs(Math.sin(elapsed * 7.5)) * 0.013 * moveSpeedRatio;
    const breathY = Math.sin(elapsed * 1.8) * 0.0038;

    this.swayGroup.position.set(this.swayX + bobX, this.swayY - bobY + breathY, 0);

    // Subtle mechanical recoil & thumb lever depression when activated
    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 16, delta);
    this.recoilGroup.position.z = this.recoil * 0.045;
    this.recoilGroup.rotation.x = this.recoil * 0.09;

    const targetLeverAngle = isBeamActive ? 0.56 : 0.25;
    this.activationLever.rotation.x = THREE.MathUtils.damp(
      this.activationLever.rotation.x,
      targetLeverAngle,
      16,
      delta
    );

    // Beam intensity & narrow skyward cone visibility
    const targetBeam = isBeamActive ? 1.0 : 0.0;
    this.beamIntensity = THREE.MathUtils.damp(this.beamIntensity, targetBeam, 12, delta);
    this.beamGroup.visible = this.beamIntensity > 0.01;
    if (this.beamGroup.visible) {
      this.beamOuterMat.uniforms.uTime.value = elapsed;
      this.beamOuterMat.uniforms.uIntensity.value =
        this.beamIntensity * (isAimingAtStar ? 1.25 : 1.0);
      this.beamInnerMat.uniforms.uTime.value = elapsed;
      this.beamInnerMat.uniforms.uIntensity.value =
        this.beamIntensity * (isAimingAtStar ? 1.2 : 1.0);
    }

    // Target lock & rotating brass astronomical rings
    this.targetLockBlend = THREE.MathUtils.damp(
      this.targetLockBlend,
      isAimingAtStar ? 1 : 0,
      12,
      delta
    );

    const activeBoost = this.beamIntensity * 3.8 + this.targetLockBlend * 2.5 + this.recoil * 5.0;
    this.outerAstroRing.rotation.y += delta * (0.45 + activeBoost * 0.32);
    this.outerAstroRing.rotation.x = 0.35 + Math.sin(elapsed * 0.9) * 0.14;

    this.middleAstroRing.rotation.z += delta * (1.1 + activeBoost * 0.78);
    this.middleAstroRing.rotation.y += delta * (0.35 + activeBoost * 0.2);

    this.innerAstroRing.rotation.x -= delta * (1.7 + activeBoost * 1.15);
    this.innerAstroRing.rotation.z += delta * (0.85 + activeBoost * 0.6);

    // Blue central crystal spin & radiance
    this.centerCrystal.rotation.y += delta * (1.2 + activeBoost * 0.9);
    this.innerCrystalCore.rotation.y -= delta * (1.8 + activeBoost * 1.1);
    const pulse = 0.88 + 0.12 * Math.sin(elapsed * 4.2);

    this.crystalMat.emissiveIntensity =
      (1.3 + this.beamIntensity * 1.9 + (hasSelectedStar ? 0.55 : 0) + this.targetLockBlend * 0.7) *
      pulse;
    this.crystalCoreMat.emissiveIntensity =
      (2.0 + this.beamIntensity * 2.6 + this.recoil * 1.8) * pulse;

    this.flashIntensity = THREE.MathUtils.damp(this.flashIntensity, 0, 20, delta);
    this.crystalLight.intensity =
      1.3 + this.beamIntensity * 2.4 + this.targetLockBlend * 0.9 + this.flashIntensity;

    // Update fired alignment pulse bolts
    for (let i = this.activeBolts.length - 1; i >= 0; i--) {
      const bolt = this.activeBolts[i];
      bolt.age += delta;
      const t = Math.min(1, bolt.age / bolt.duration);
      const fade = Math.pow(1 - t, 1.8);

      (bolt.coreMesh.material as THREE.MeshBasicMaterial).opacity = fade;
      (bolt.glowMesh.material as THREE.MeshBasicMaterial).opacity = fade * 0.65;
      bolt.coreMesh.scale.x = 0.028 * (0.4 + 0.6 * fade);
      bolt.coreMesh.scale.z = bolt.coreMesh.scale.x;
      bolt.glowMesh.scale.x = 0.095 * (0.5 + 0.8 * fade);
      bolt.glowMesh.scale.z = bolt.glowMesh.scale.x;

      if (bolt.age >= bolt.duration) {
        (bolt.coreMesh.material as THREE.Material).dispose();
        (bolt.glowMesh.material as THREE.Material).dispose();
        this.boltsGroup.remove(bolt.group);
        this.activeBolts.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    this.activeBolts.forEach((b) => {
      (b.coreMesh.material as THREE.Material).dispose();
      (b.glowMesh.material as THREE.Material).dispose();
      this.boltsGroup.remove(b.group);
    });
    this.activeBolts = [];
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
    this.camera.remove(this.rootGroup);
    this.scene.remove(this.boltsGroup);
  }
}
