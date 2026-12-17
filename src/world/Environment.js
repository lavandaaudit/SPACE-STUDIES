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

function ringTexture() {
  return canvasTexture(256, 32, (ctx, w, h) => {
    for (let x = 0; x < w; x++) {
      const a = (Math.sin(x * 0.35) * 0.5 + 0.5) * (Math.sin(x * 0.13) * 0.5 + 0.5);
      ctx.fillStyle = `rgba(226, 210, 180, ${0.25 + a * 0.55})`;
      ctx.fillRect(x, 0, 1, h);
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
    this.buildGates(collection);
    this.buildDust(this.zones);
  }

  /* ---------------- planets ---------------- */
  buildPlanets(zones) {
    const approach = zones.map((z, i) => {
      const from = i === 0 ? this.spawn : zones[i - 1].center;
      return z.center.clone().sub(from).normalize();
    });
    const specs = [
      { zone: 0, r: 88, hueA: 18, hueB: 42, banded: true, ring: true },
      { zone: 0, r: 26, hueA: 30, hueB: 34, banded: false, ring: false },
      { zone: 1, r: 62, hueA: 288, hueB: 320, banded: false, ring: false },
      { zone: 2, r: 48, hueA: 150, hueB: 175, banded: true, ring: false },
      { zone: 3, r: 74, hueA: 205, hueB: 225, banded: false, ring: true },
      { zone: 3, r: 22, hueA: 210, hueB: 215, banded: false, ring: false },
      { zone: 4, r: 56, hueA: 352, hueB: 12, banded: false, ring: false },
      { zone: 5, r: 40, hueA: 220, hueB: 230, banded: true, ring: false },
    ];
    const sideCount = {};
    for (const s of specs) {
      const z = zones[s.zone];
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
      const d = 210 + Math.random() * 120;
      planet.position.set(
        z.center.x + Math.sin(a) * d,
        z.center.y - 40 - Math.random() * 90,
        z.center.z + Math.cos(a) * d
      );
      this.group.add(planet);
      this.anim.push({ obj: planet, fn: (t, dt) => { planet.rotation.y += dt * 0.02; } });

      if (s.ring) {
        const rg = new THREE.RingGeometry(s.r * 1.45, s.r * 2.3, 96);
        const rm = new THREE.MeshBasicMaterial({
          map: ringTexture(), transparent: true, opacity: 0.5,
          side: THREE.DoubleSide, depthWrite: false,
        });
        const ring = new THREE.Mesh(rg, rm);
        ring.rotation.x = Math.PI / 2 + (Math.random() - 0.5) * 0.5;
        ring.rotation.y = (Math.random() - 0.5) * 0.6;
        ring.position.copy(planet.position);
        this.group.add(ring);
      }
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
    // ICE: pale moons + ring gate
    const ice = zones[3];
    const moonMat = new THREE.MeshStandardMaterial({ color: 0xdfe8f2, roughness: 0.96, metalness: 0 });
    for (let i = 0; i < 3; i++) {
      const r = 12 + Math.random() * 22;
      const moon = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 36), moonMat);
      const a = (i / 3) * Math.PI * 2 + 1;
      moon.position.set(ice.center.x + Math.cos(a) * 95, ice.center.y - 24 + i * 14, ice.center.z + Math.sin(a) * 95);
      this.group.add(moon);
      this.anim.push({ obj: moon, fn: (t, dt) => { moon.rotation.y += dt * 0.03; } });
    }
    const gate = new THREE.Mesh(
      new THREE.TorusGeometry(66, 1.7, 24, 96),
      new THREE.MeshPhongMaterial({ color: 0xcfe2ff, emissive: 0x9fc6ff, emissiveIntensity: 0.5, shininess: 60 })
    );
    gate.position.set(ice.center.x, ice.center.y + 10, ice.center.z - 105);
    this.group.add(gate);
    this.anim.push({ obj: gate, fn: (t) => { gate.rotation.z = t * 0.05; } });

    // WHITE DIMENSION: the pearl sphere
    const white = zones[5];
    const pearl = new THREE.Mesh(
      new THREE.SphereGeometry(96, 64, 48),
      new THREE.MeshStandardMaterial({
        color: 0xf5f2ea, emissive: 0xcfd8e6, emissiveIntensity: 0.55,
        roughness: 0.35, metalness: 0.1,
      })
    );
    pearl.position.set(white.center.x - 130, white.center.y + 30, white.center.z - 60);
    this.group.add(pearl);
    const pGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glow, transparent: true, opacity: 0.4,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    pGlow.scale.setScalar(500);
    pGlow.position.copy(pearl.position);
    this.group.add(pGlow);
  }

  /* ---------------- portal gates ---------------- */
  buildGates(collection) {
    for (const z of collection.zones) {
      const gate = new THREE.Mesh(
        new THREE.TorusGeometry(54, 1.1, 16, 96),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(z.palette.accent),
          transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending,
          depthWrite: false, fog: false,
        })
      );
      const c = z.center;
      const spawn = collection.spawn.position;
      const dir = new THREE.Vector3(spawn[0] - c.x, 0, spawn[2] - c.z).normalize().multiplyScalar(140);
      gate.position.set(c.x + dir.x, c.y + 26, c.z + dir.z);
      gate.rotation.y = Math.atan2(-dir.x, -dir.z);
      this.group.add(gate);
      this.anim.push({ obj: gate, fn: (t) => { gate.rotation.z = t * 0.07; } });
    }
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
