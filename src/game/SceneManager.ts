import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class SceneManager {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly container: HTMLElement;

  private skyMaterial: THREE.ShaderMaterial | null = null;
  private armillaryOuterRing: THREE.Mesh | null = null;
  private armillaryInnerRing: THREE.Mesh | null = null;
  private crystalOrb: THREE.Mesh | null = null;
  private disposables: Array<{ dispose: () => void }> = [];
  private contextLostHandler: (e: Event) => void;
  private contextRestoredHandler: () => void;
  private onContextLostCallback?: (lost: boolean) => void;

  constructor(container: HTMLElement, onContextLost?: (lost: boolean) => void) {
    this.container = container;
    this.onContextLostCallback = onContextLost;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050a18);
    this.scene.fog = new THREE.FogExp2(0x060d1f, 0.0085);

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.05, 260);
    this.camera.position.set(0, -5.5, 4.5);
    this.scene.add(this.camera);

    // Studio environment map for PBR brass & glass reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmremGenerator.dispose();

    this.setupLighting();
    this.buildNebulaSkyDome();
    this.buildObservatoryEnvironment();
    this.buildHorizonMountains();

    this.contextLostHandler = (e: Event) => {
      e.preventDefault();
      this.onContextLostCallback?.(true);
    };
    this.contextRestoredHandler = () => {
      this.onContextLostCallback?.(false);
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.contextRestoredHandler);
  }

  private setupLighting(): void {
    // Cool/warm 3-point observatory lighting rig
    const hemi = new THREE.HemisphereLight(0x3a5c99, 0x0a1020, 0.95);
    this.scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0xbcd6ff, 1.6);
    moonKey.position.set(-18, 28, 16);
    if (!this.isSoftwareGl) {
      moonKey.castShadow = true;
      moonKey.shadow.mapSize.set(1024, 1024);
      moonKey.shadow.camera.near = 2;
      moonKey.shadow.camera.far = 70;
      moonKey.shadow.camera.left = -22;
      moonKey.shadow.camera.right = 22;
      moonKey.shadow.camera.top = 22;
      moonKey.shadow.camera.bottom = -22;
      moonKey.shadow.bias = -0.0005;
      moonKey.shadow.normalBias = 0.02;
    }
    this.scene.add(moonKey);

    const rimLight = new THREE.DirectionalLight(0x5b86d6, 0.9);
    rimLight.position.set(16, 12, -20);
    this.scene.add(rimLight);

    // Warm astrolabe core lantern glow
    const astrolabeGlow = new THREE.PointLight(0xf6be64, 3.2, 22, 1.6);
    astrolabeGlow.position.set(0, -3.9, 0);
    this.scene.add(astrolabeGlow);
  }

  private buildNebulaSkyDome(): void {
    const skyGeo = new THREE.SphereGeometry(135, 48, 32);
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vWorldPos;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float noise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.03 + vec3(1.7, 9.2, 4.3);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

          // Deep navy / twilight atmospheric gradient
          vec3 abyss = vec3(0.015, 0.028, 0.070);
          vec3 horizon = vec3(0.055, 0.105, 0.225);
          vec3 zenith = vec3(0.012, 0.025, 0.068);

          vec3 col = mix(horizon, zenith, smoothstep(0.42, 0.92, h));
          col = mix(abyss, col, smoothstep(0.18, 0.48, h));

          // Subtle diagonal Milky Way / nebula band
          float bandCoord = dir.y * 0.72 + dir.x * 0.48 - dir.z * 0.5;
          float galacticBand = exp(-bandCoord * bandCoord * 5.2);

          vec3 nebulaSample = dir * 2.6 + vec3(uTime * 0.004, 0.0, uTime * 0.003);
          float n1 = fbm(nebulaSample);
          float n2 = fbm(nebulaSample * 1.9 + 5.1);

          vec3 sapphireNebula = vec3(0.06, 0.18, 0.36);
          vec3 tealMist = vec3(0.05, 0.24, 0.32);
          vec3 goldDust = vec3(0.24, 0.17, 0.12);

          float cloudMask = smoothstep(0.36, 0.82, n1) * (0.35 + 0.65 * galacticBand);
          col += sapphireNebula * cloudMask * 0.62;
          col += tealMist * smoothstep(0.45, 0.85, n2) * galacticBand * 0.42;
          col += goldDust * smoothstep(0.62, 0.92, n1 * n2 * 1.8) * galacticBand * 0.35;

          // Subtle horizon glow
          float horizonBand = exp(-pow((dir.y + 0.08) * 6.5, 2.0));
          col += vec3(0.07, 0.13, 0.26) * horizonBand * 0.45;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMaterial);
    skyMesh.frustumCulled = false;
    this.scene.add(skyMesh);
    this.disposables.push(skyGeo, this.skyMaterial);
  }

  private createCompassDialTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#0c1324';
    ctx.fillRect(0, 0, 1024, 1024);

    const cx = 512;
    const cy = 512;

    // Stone radial patina
    const rad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 500);
    rad.addColorStop(0, '#18233e');
    rad.addColorStop(0.55, '#10182d');
    rad.addColorStop(1, '#080e1c');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(cx, cy, 500, 0, Math.PI * 2);
    ctx.fill();

    // Brass inlaid concentric circles
    ctx.strokeStyle = 'rgba(214, 174, 98, 0.45)';
    ctx.lineWidth = 3;
    [130, 230, 340, 445, 475].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Degree tick marks
    for (let deg = 0; deg < 360; deg += 5) {
      const a = (deg * Math.PI) / 180;
      const major = deg % 30 === 0;
      const r0 = major ? 445 : 460;
      const r1 = 475;
      ctx.strokeStyle = major ? 'rgba(235, 195, 114, 0.72)' : 'rgba(180, 150, 92, 0.35)';
      ctx.lineWidth = major ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }

    // 8-point compass rose spokes
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(230, 184, 92, 0.48)' : 'rgba(130, 165, 220, 0.22)';
      ctx.lineWidth = i % 2 === 0 ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90);
      ctx.lineTo(cx + Math.cos(a) * 440, cy + Math.sin(a) * 440);
      ctx.stroke();
    }

    // Cardinal letters aligned with world axes (-Z North, +X East, +Z South, -X West)
    // On plane rotated -PI/2 around X: uv (0.5, 0) is -Z (North = top of canvas!)
    ctx.fillStyle = '#efd08b';
    ctx.font = '600 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, cy - 392);
    ctx.fillText('S', cx, cy + 392);
    ctx.fillText('E', cx + 392, cy);
    ctx.fillText('W', cx - 392, cy);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.disposables.push(tex);
    return tex;
  }

  private createCardinalSignSprite(letter: string): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 128, 128);
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 18, 38, 0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(230, 184, 92, 0.65)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#f5d796';
    ctx.font = '600 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 64, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.3, 1.3, 1);
    this.disposables.push(tex, mat);
    return sprite;
  }

  private buildObservatoryEnvironment(): void {
    const floorY = -7.2;
    const observatoryGroup = new THREE.Group();

    // 1. Stone Terrace Base Disc
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x151e34,
      roughness: 0.86,
      metalness: 0.08,
    });
    const terraceGeo = new THREE.CylinderGeometry(23, 24.5, 1.2, 64);
    const terraceMesh = new THREE.Mesh(terraceGeo, stoneMat);
    terraceMesh.position.y = floorY - 0.6;
    terraceMesh.receiveShadow = !this.isSoftwareGl;
    observatoryGroup.add(terraceMesh);

    // 2. Brass-Inlaid Compass Rose Floor Decal (offset + polygonOffset to avoid Z-fighting)
    const compassTex = this.createCompassDialTexture();
    const compassGeo = new THREE.CircleGeometry(19.5, 64);
    const compassMat = new THREE.MeshStandardMaterial({
      map: compassTex,
      roughness: 0.58,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const compassMesh = new THREE.Mesh(compassGeo, compassMat);
    compassMesh.rotation.x = -Math.PI / 2;
    compassMesh.position.y = floorY + 0.02;
    compassMesh.receiveShadow = !this.isSoftwareGl;
    observatoryGroup.add(compassMesh);

    // 3. Outer Parapet Ring & Instanced Stone Pillars
    const parapetGeo = new THREE.TorusGeometry(22.6, 0.42, 12, 72);
    const parapetMesh = new THREE.Mesh(parapetGeo, stoneMat);
    parapetMesh.rotation.x = Math.PI / 2;
    parapetMesh.position.y = floorY + 0.85;
    observatoryGroup.add(parapetMesh);

    const pillarGeo = new THREE.CylinderGeometry(0.32, 0.4, 1.5, 8);
    const pillarCount = 16;
    const pillarInstanced = new THREE.InstancedMesh(pillarGeo, stoneMat, pillarCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < pillarCount; i++) {
      const a = (i / pillarCount) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 22.6, floorY + 0.55, Math.sin(a) * 22.6);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      pillarInstanced.setMatrixAt(i, dummy.matrix);
    }
    pillarInstanced.instanceMatrix.needsUpdate = true;
    pillarInstanced.computeBoundingSphere();
    observatoryGroup.add(pillarInstanced);

    // 4. Composite Central Brass Astrolabe / Armillary Group (8 distinct parts)
    const armillaryGroup = new THREE.Group();
    armillaryGroup.position.set(0, floorY, 0);

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8a852,
      roughness: 0.24,
      metalness: 0.92,
      anisotropy: 0.65,
      clearcoat: 0.2,
    });
    const darkBronzeMat = new THREE.MeshStandardMaterial({
      color: 0x4b3b28,
      roughness: 0.52,
      metalness: 0.72,
    });

    // Part A: Stepped Stone Plinth
    const plinthGeo = new THREE.CylinderGeometry(2.6, 3.1, 0.65, 8);
    const plinthMesh = new THREE.Mesh(plinthGeo, stoneMat);
    plinthMesh.position.y = 0.325;
    plinthMesh.castShadow = !this.isSoftwareGl;
    plinthMesh.receiveShadow = !this.isSoftwareGl;
    armillaryGroup.add(plinthMesh);

    // Part B: Turned Lathe Bronze Pedestal
    const lathePoints = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(1.45, 0.0),
      new THREE.Vector2(1.25, 0.35),
      new THREE.Vector2(0.55, 0.75),
      new THREE.Vector2(0.45, 1.45),
      new THREE.Vector2(0.85, 1.75),
      new THREE.Vector2(0.65, 1.9),
      new THREE.Vector2(0.01, 1.9),
    ];
    const pedestalGeo = new THREE.LatheGeometry(lathePoints, 24);
    const pedestalMesh = new THREE.Mesh(pedestalGeo, darkBronzeMat);
    pedestalMesh.position.y = 0.65;
    pedestalMesh.castShadow = !this.isSoftwareGl;
    armillaryGroup.add(pedestalMesh);

    // Part C: Meridian Cradle Arc
    const cradleGeo = new THREE.TorusGeometry(1.75, 0.075, 12, 48, Math.PI * 1.25);
    const cradleMesh = new THREE.Mesh(cradleGeo, brassMat);
    cradleMesh.position.y = 3.3;
    cradleMesh.rotation.z = -Math.PI * 0.625;
    armillaryGroup.add(cradleMesh);

    // Part D: Outer Ecliptic Brass Ring
    const outerRingGeo = new THREE.TorusGeometry(1.55, 0.06, 14, 64);
    this.armillaryOuterRing = new THREE.Mesh(outerRingGeo, brassMat);
    this.armillaryOuterRing.position.y = 3.3;
    this.armillaryOuterRing.rotation.set(0.45, 0.2, 0.15);
    armillaryGroup.add(this.armillaryOuterRing);

    // Part E: Inner Equatorial Brass Ring
    const innerRingGeo = new THREE.TorusGeometry(1.18, 0.045, 12, 56);
    this.armillaryInnerRing = new THREE.Mesh(innerRingGeo, brassMat);
    this.armillaryInnerRing.position.y = 3.3;
    this.armillaryInnerRing.rotation.set(-0.6, 0.4, 0.3);
    armillaryGroup.add(this.armillaryInnerRing);

    // Part F: Central Celestial Sapphire Orb
    const orbGeo = new THREE.SphereGeometry(0.42, 32, 32);
    const orbMat = new THREE.MeshPhysicalMaterial({
      color: 0x3f7be0,
      emissive: 0x1e448a,
      emissiveIntensity: 0.85,
      roughness: 0.1,
      metalness: 0.05,
      ior: 1.65,
      clearcoat: 1.0,
      transparent: true,
      opacity: this.isSoftwareGl ? 0.65 : 0.88,
    });
    this.crystalOrb = new THREE.Mesh(orbGeo, orbMat);
    this.crystalOrb.position.y = 3.3;
    armillaryGroup.add(this.crystalOrb);

    // Part G: Brass Meridian Finial Spire
    const finialGeo = new THREE.ConeGeometry(0.11, 0.48, 12);
    const finialMesh = new THREE.Mesh(finialGeo, brassMat);
    finialMesh.position.y = 5.2;
    armillaryGroup.add(finialMesh);

    observatoryGroup.add(armillaryGroup);

    // 5. Delicate Celestial Horizon Meridian Ring (subtle reference in sky)
    const skyRingGeo = new THREE.TorusGeometry(20.5, 0.03, 8, 128);
    const skyRingMat = new THREE.MeshBasicMaterial({
      color: 0xd9b05b,
      transparent: true,
      opacity: 0.22,
    });
    const skyRingMesh = new THREE.Mesh(skyRingGeo, skyRingMat);
    skyRingMesh.rotation.x = Math.PI / 2;
    skyRingMesh.position.y = -2.2;
    observatoryGroup.add(skyRingMesh);

    // Cardinal direction markers on the horizon ring
    const cardinals: Array<[string, number, number]> = [
      ['N', 0, -20.5],
      ['E', 20.5, 0],
      ['S', 0, 20.5],
      ['W', -20.5, 0],
    ];
    cardinals.forEach(([label, x, z]) => {
      const sprite = this.createCardinalSignSprite(label);
      sprite.position.set(x, -1.75, z);
      observatoryGroup.add(sprite);
    });

    this.scene.add(observatoryGroup);
    this.disposables.push(
      stoneMat,
      terraceGeo,
      compassGeo,
      compassMat,
      parapetGeo,
      pillarGeo,
      brassMat,
      darkBronzeMat,
      plinthGeo,
      pedestalGeo,
      cradleGeo,
      outerRingGeo,
      innerRingGeo,
      orbGeo,
      orbMat,
      finialGeo,
      skyRingGeo,
      skyRingMat
    );
  }

  private buildHorizonMountains(): void {
    // Distant silhouetted mountain / sea-stack horizon ring blending into fog
    const segments = 128;
    const radius = 88;
    const baseHeight = -14;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * Math.PI * 2;
      const ridge =
        Math.sin(angle * 5.0) * 3.2 +
        Math.cos(angle * 11.0 + 1.2) * 2.1 +
        Math.sin(angle * 23.0) * 1.1;
      const topY = -5.4 + Math.max(-1.8, ridge);
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;

      positions.push(x, baseHeight, z);
      positions.push(x, topY, z);
    }

    for (let i = 0; i < segments; i++) {
      const b0 = i * 2;
      const t0 = i * 2 + 1;
      const b1 = (i + 1) * 2;
      const t1 = (i + 1) * 2 + 1;
      indices.push(b0, t0, b1);
      indices.push(t0, t1, b1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshBasicMaterial({
      color: 0x060b18,
      side: THREE.DoubleSide,
    });
    const mountains = new THREE.Mesh(geo, mat);
    this.scene.add(mountains);
    this.disposables.push(geo, mat);
  }

  public precompile(): void {
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public update(elapsed: number, delta: number): void {
    if (this.skyMaterial) {
      this.skyMaterial.uniforms.uTime.value = elapsed;
    }
    if (this.armillaryOuterRing) {
      this.armillaryOuterRing.rotation.y += delta * 0.14;
    }
    if (this.armillaryInnerRing) {
      this.armillaryInnerRing.rotation.x += delta * 0.18;
      this.armillaryInnerRing.rotation.z -= delta * 0.08;
    }
    if (this.crystalOrb) {
      this.crystalOrb.position.y = 3.3 + Math.sin(elapsed * 1.6) * 0.08;
    }
  }

  public resize(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.contextRestoredHandler
    );
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
