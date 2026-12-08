import * as THREE from 'three';

export class StarField {
  private group: THREE.Group;
  private starMaterial: THREE.ShaderMaterial;
  private dustMaterial: THREE.ShaderMaterial;
  private moonGroup: THREE.Group;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(scene: THREE.Scene, starCount = 3200) {
    this.group = new THREE.Group();

    // 1. Procedural Background Starfield (GPU Twinkling Points)
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);
    const speeds = new Float32Array(starCount);

    const palette = [
      new THREE.Color('#cce4ff'), // Blue-white
      new THREE.Color('#ffffff'), // Pure white
      new THREE.Color('#ffe8c4'), // Warm cream
      new THREE.Color('#ffd394'), // Golden amber
      new THREE.Color('#a4c8ff'), // Sapphire star
    ];

    for (let i = 0; i < starCount; i++) {
      // Distribute across upper & mid spherical sky dome (avoiding straight underfoot)
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const radius = 58 + Math.random() * 52;

      const x = radius * Math.sin(phi) * Math.cos(theta);
      const y = radius * Math.cos(phi);
      const z = radius * Math.sin(phi) * Math.sin(theta);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      const tint = palette[Math.floor(Math.random() * palette.length)];
      colors[i * 3] = tint.r;
      colors[i * 3 + 1] = tint.g;
      colors[i * 3 + 2] = tint.b;

      // Power-law size distribution (many faint stars, few bright stars)
      const mag = Math.pow(Math.random(), 3.2);
      sizes[i] = 1.6 + mag * 5.2;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.8 + Math.random() * 2.4;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    starGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    this.starMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        attribute float aSpeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
          vColor = aColor;
          float tw = 0.68 + 0.32 * sin(uTime * aSpeed + aPhase);
          vTwinkle = tw;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (105.0 / -mvPosition.z) * (0.85 + 0.2 * tw);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;

        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float core = exp(-d * d * 24.0);
          float halo = exp(-d * 6.5) * 0.45;
          float alpha = (core + halo) * vTwinkle;
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
    });

    const starPoints = new THREE.Points(starGeo, this.starMaterial);
    starPoints.frustumCulled = false;
    this.group.add(starPoints);
    this.disposables.push(starGeo, this.starMaterial);

    // 2. Atmospheric Drifting Stardust Motes
    const dustCount = 240;
    const dustPos = new Float32Array(dustCount * 3);
    const dustPhase = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 6 + Math.random() * 20;
      dustPos[i * 3] = Math.cos(a) * r;
      dustPos[i * 3 + 1] = -4 + Math.random() * 16;
      dustPos[i * 3 + 2] = Math.sin(a) * r;
      dustPhase[i] = Math.random() * Math.PI * 2;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhase, 1));

    this.dustMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: `
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;

        void main() {
          vec3 p = position;
          p.y += sin(uTime * 0.35 + aPhase) * 0.45;
          p.x += cos(uTime * 0.25 + aPhase * 1.3) * 0.35;
          vAlpha = 0.28 + 0.22 * sin(uTime * 0.9 + aPhase);
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 3.2 * uPixelRatio * (35.0 / max(1.0, -mvPosition.z));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float glow = exp(-d * d * 16.0);
          gl_FragColor = vec4(0.88, 0.78, 0.56, glow * vAlpha);
        }
      `,
    });

    const dustPoints = new THREE.Points(dustGeo, this.dustMaterial);
    dustPoints.frustumCulled = false;
    this.group.add(dustPoints);
    this.disposables.push(dustGeo, this.dustMaterial);

    // 3. Distant Crescent Moon & Halo
    this.moonGroup = new THREE.Group();
    this.moonGroup.position.set(34, 34, 48);

    const moonGeo = new THREE.SphereGeometry(3.4, 32, 32);
    const moonMat = new THREE.MeshStandardMaterial({
      color: 0xeaf2ff,
      emissive: 0x3b5888,
      emissiveIntensity: 0.45,
      roughness: 0.85,
      metalness: 0.05,
    });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonGroup.add(moonMesh);

    // Subtle atmospheric moon halo
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 256;
    haloCanvas.height = 256;
    const hctx = haloCanvas.getContext('2d')!;
    const hgrad = hctx.createRadialGradient(128, 128, 16, 128, 128, 128);
    hgrad.addColorStop(0, 'rgba(180, 212, 255, 0.35)');
    hgrad.addColorStop(0.45, 'rgba(110, 158, 235, 0.10)');
    hgrad.addColorStop(1, 'rgba(110, 158, 235, 0.0)');
    hctx.fillStyle = hgrad;
    hctx.fillRect(0, 0, 256, 256);

    const haloTex = new THREE.CanvasTexture(haloCanvas);
    haloTex.colorSpace = THREE.SRGBColorSpace;
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(17, 17, 1);
    this.moonGroup.add(haloSprite);

    this.group.add(this.moonGroup);
    this.disposables.push(moonGeo, moonMat, haloTex, haloMat);

    scene.add(this.group);
  }

  public update(elapsed: number): void {
    this.starMaterial.uniforms.uTime.value = elapsed;
    this.dustMaterial.uniforms.uTime.value = elapsed;
    // Ultra-slow celestial drift
    this.group.rotation.y = elapsed * 0.0025;
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
    this.group.parent?.remove(this.group);
  }
}
