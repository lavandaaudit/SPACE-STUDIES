import * as THREE from 'three';

// A pure, luminous universe: planets, pale moons, the pearl sphere, portal
// rings and cosmic dust — plus the transparent video holograms of the
// Cosmic Web. No rocks, no ruins, no solid clutter: only light and nebulas.

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function noiseFill(ctx, w, h, base, blobs, alpha = 0.5) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < blobs; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const r = 8 + Math.random() * 70;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const lum = Math.random() > 0.5 ? 255 : 0;
    g.addColorStop(0, `rgba(${lum},${lum},${lum},${alpha * Math.random()})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function planetTexture(hueA, hueB, banded) {
  return canvasTexture(512, 256, (ctx, w, h) => {
    if (banded) {
      for (let y = 0; y < h; y++) {
        const t = y / h;
        const wave = Math.sin(t * 22 + Math.sin(t * 7) * 2) * 0.5 + 0.5;
        ctx.fillStyle = `hsl(${hueA + (hueB - hueA) * wave}, ${38 + wave * 22}%, ${16 + wave * 26}%)`;
        ctx.fillRect(0, y, w, 1);
      }
      noiseFill(ctx, w, h, 'rgba(0,0,0,0)', 60, 0.25);
    } else {
      noiseFill(ctx, w, h, `hsl(${hueA}, 30%, 22%)`, 160, 0.5);
    }
  });
}

function glowTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.28)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Environment {
  constructor(worldGroup, collection) {
    this.group = worldGroup;
    this.anim = [];       // {obj, fn(t, dt)}
    this.zones = collection.zones.map(z => ({
      ...z,
      center: new THREE.Vector3().fromArray(z.center),
    }));
    this.spawn = new THREE.Vector3().fromArray(collection.spawn.position);
    this.rifts = collection.rifts;
    this.glow = glowTex();
    this.buildPlanets(this.zones);
    this.buildZoneProps(this.zones);
    this.buildDust(this.zones);
  }

  /* ---------------- planets (only the large ones remain) ---------------- */
  buildPlanets(zones) {
    const approach = zones.map((z, i) => {
      const from = i === 0 ? this.spawn : zones[i - 1].center;
      return z.center.clone().sub(from).normalize();
    });
    const specs = [
      { zone: 0, r: 104, hueA: 18, hueB: 42, banded: true },
      { zone: 1, r: 74, hueA: 288, hueB: 320, banded: false },
      { zone: 3, r: 88, hueA: 205, hueB: 225, banded: false },
      { zone: 4, r: 66, hueA: 352, hueB: 12, banded: false },
      { zone: 6, r: 92, hueA: 40, hueB: 55, banded: true },
      { zone: 7, r: 70, hueA: 190, hueB: 210, banded: false },
      { zone: 8, r: 76, hueA: 330, hueB: 350, banded: false },
    ];
    const sideCount = {};
    for (const s of specs) {
      const z = zones[s.zone];
      if (!z) continue;
      const geo = new THREE.SphereGeometry(s.r, 64, 48);
      const tex = planetTexture(s.hueA, s.hueB, s.banded);
      const mat = new THREE.MeshStandardMaterial({
        map: tex, roughness: 0.92, metalness: 0.02,
      });
      const planet = new THREE.Mesh(geo, mat);
      sideCount[s.zone] = (sideCount[s.zone] || 0) + 1;
      const side = sideCount[s.zone] % 2 === 1 ? 1 : -1;
      const travel = approach[s.zone];
      const travelAngle = Math.atan2(travel.x, travel.z);
      const a = travelAngle + side * (1.15 + Math.random() * 0.7);
      const d = 260 + Math.random() * 130;
      planet.position.set(
        z.center.x + Math.sin(a) * d,
        z.center.y - 50 - Math.random() * 90,
        z.center.z + Math.cos(a) * d
      );
      this.group.add(planet);
      this.anim.push({ obj: planet, fn: (t, dt) => { planet.rotation.y += dt * 0.02; } });

      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glow,
        color: new THREE.Color().setHSL(s.hueA / 360, 0.5, 0.5),
        transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      }));
      halo.scale.setScalar(s.r * 3.4);
      halo.position.copy(planet.position);
      this.group.add(halo);
    }
  }

  /* ---------------- per-zone props ---------------- */
  buildZoneProps(zones) {
    // WHITE DIMENSION: the pearl sphere — kept, a little grander
    const white = zones[5];
    const pearl = new THREE.Mesh(
      new THREE.SphereGeometry(116, 64, 48),
      new THREE.MeshStandardMaterial({
        color: 0xf5f2ea, emissive: 0xcfd8e6, emissiveIntensity: 0.55,
        roughness: 0.35, metalness: 0.1,
      })
    );
    pearl.position.set(white.center.x - 160, white.center.y + 40, white.center.z - 70);
    this.group.add(pearl);
    const pGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glow, transparent: true, opacity: 0.4,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    pGlow.scale.setScalar(580);
    pGlow.position.copy(pearl.position);
    this.group.add(pGlow);
  }

  /* ---------------- cosmic dust ---------------- */
  buildDust(zones) {
    const N = 1300;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    const all = [];
    for (const z of zones) {
      for (let i = 0; i < N / zones.length; i++) {
        all.push([
          z.center.x + (Math.random() - 0.5) * 480,
          z.center.y + (Math.random() - 0.5) * 260,
          z.center.z + (Math.random() - 0.5) * 480,
        ]);
      }
    }
    for (let i = 0; i < N; i++) {
      pos.set(all[i], i * 3);
      seed[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.dustUniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#ffb35c') },
      uPR: { value: Math.min(window.devicePixelRatio, 2) },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.dustUniforms,
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute float aSeed;
        uniform float uTime; uniform float uPR;
        varying float vA;
        void main(){
          vec3 p = position;
          p.x += sin(uTime * 0.14 + aSeed * 40.0) * 6.0;
          p.y += cos(uTime * 0.11 + aSeed * 60.0) * 6.0;
          p.z += sin(uTime * 0.09 + aSeed * 80.0) * 6.0;
          vA = 0.12 + 0.3 * (0.5 + 0.5 * sin(uTime * (0.5 + aSeed) + aSeed * 30.0));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.2 + aSeed * 2.6) * uPR;
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor;
        varying float vA;
        void main(){
          vec2 c = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.05, length(c)) * vA;
          gl_FragColor = vec4(uColor, a);
        }`,
    });
    this.dust = new THREE.Points(g, m);
    this.dust.frustumCulled = false;
    this.group.add(this.dust);
  }

  update(t, dt, palette) {
    for (const a of this.anim) a.fn(t, dt);
    this.dustUniforms.uTime.value = t;
    this.dustUniforms.uColor.value.lerp(palette.light, 0.03);
  }
}
