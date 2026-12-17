import * as THREE from 'three';

// Planets, antique marble colonnades (fluted, entasis, proper capitals),
// smooth crystals and meteoroids, torn world fragments, monoliths, portal
// rings and cosmic dust — all procedural, all smooth and luminous.
// No low-poly spheres or triangles anywhere.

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

// rich marble: veins + soft cloudy shading (bump-ready)
function marbleTexture(scale = 1) {
  const w = 256 * scale, h = 512 * scale;
  return canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = '#d8cfbd';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = `rgba(${100 + Math.random() * 70 | 0}, ${92 + Math.random() * 55 | 0}, ${80 + Math.random() * 50 | 0}, ${0.12 + Math.random() * 0.22})`;
      ctx.lineWidth = 0.6 + Math.random() * 2.4;
      ctx.beginPath();
      let x = Math.random() * w, y = 0;
      ctx.moveTo(x, y);
      while (y < h) { x += (Math.random() - 0.5) * 34; y += 12 + Math.random() * 26; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      ctx.strokeStyle = `rgba(70, 62, 55, ${0.08 + Math.random() * 0.14})`;
      ctx.lineWidth = 0.4 + Math.random() * 1.1;
      ctx.beginPath();
      let x = Math.random() * w, y = Math.random() * h;
      ctx.moveTo(x, y);
      for (let s = 0; s < 9; s++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; ctx.lineTo(x, y); }
      ctx.stroke();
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

const _v = new THREE.Vector3();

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

// deterministic pseudo-noise for vertex displacement
function vnoise(p) {
  return (Math.sin(p.x * 1.7 + p.z * 2.3) + Math.sin(p.y * 2.1 + p.x * 1.1) + Math.sin(p.z * 1.9 + p.y * 1.3)) / 3;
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
    this.marble = new THREE.MeshPhongMaterial({
      color: 0xdcd3c1, map: marbleTexture(), shininess: 30,
      specular: 0x4a463e, bumpMap: marbleTexture(0.5), bumpScale: 0.09,
    });
    this.buildPlanets(this.zones);
    this.buildRuins(this.zones);
    this.buildZoneProps(this.zones);
    this.buildDebris(this.zones);
    this.buildTornFragments(this.zones);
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

  /* ---------------- antique marble columns ---------------- */
  // Fluted shaft with entasis, torus-and-plinth base, echinus + abacus capital.
  // Fully smooth: 64 radial segments, real groove geometry.
  _column(h, marble, broken = false) {
    const g = new THREE.Group();
    const R_BOTTOM = 1.18, R_TOP = 0.94, FLUTES = 20, FLUTE_DEPTH = 0.055;

    const shaftGeo = new THREE.CylinderGeometry(R_TOP, R_BOTTOM, h, 64, Math.max(14, Math.round(h * 1.6)), false);
    const p = shaftGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const t = (y + h / 2) / h;                       // 0 bottom -> 1 top
      const theta = Math.atan2(z, x);
      const radius = x === 0 && z === 0 ? 0 : Math.hypot(x, z);
      if (radius < 1e-5) continue;                      // skip cap centers
      // entasis: gentle taper with a subtle swell low on the shaft
      const entasis = (R_BOTTOM + (R_TOP - R_BOTTOM) * t) + 0.05 * Math.sin(Math.min(1, t * 1.35) * Math.PI);
      // flutes: concave grooves, ridges (arris) between them, fading at the ends
      const fluteFade = smoothstep(0.02, 0.1, t) * smoothstep(1.0, 0.92, t);
      const flute = Math.pow(Math.abs(Math.cos(theta * FLUTES / 2)), 1.25) * FLUTE_DEPTH * fluteFade;
      const r = entasis - flute;
      const nx = Math.cos(theta) * r, nz = Math.sin(theta) * r;
      p.setXYZ(i, nx, y, nz);
    }
    shaftGeo.computeVertexNormals();
    const shaft = new THREE.Mesh(shaftGeo, marble);
    shaft.position.y = h / 2;
    g.add(shaft);

    if (broken) {
      // jagged (but smooth-shaded) broken crown
      const crownGeo = new THREE.SphereGeometry(1.02, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      const cp = crownGeo.attributes.position;
      for (let i = 0; i < cp.count; i++) {
        _v.fromBufferAttribute(cp, i);
        const n = 1 + vnoise(_v.clone().multiplyScalar(1.9)) * 0.3;
        cp.setXYZ(i, _v.x * n, _v.y * 0.62 * n, _v.z * n);
      }
      crownGeo.computeVertexNormals();
      const crown = new THREE.Mesh(crownGeo, marble);
      crown.position.y = h + 0.05;
      crown.rotation.y = Math.random() * Math.PI;
      g.add(crown);
    } else {
      // echinus + abacus capital
      const echinus = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.0, 0.85, 64), marble);
      echinus.position.y = h + 0.42;
      g.add(echinus);
      const abacus = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.5, 3.2), marble);
      abacus.position.y = h + 1.1;
      g.add(abacus);
    }

    // base: plinth + torus collar + lower ring
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.55, 3.0), marble);
    plinth.position.y = 0.27;
    g.add(plinth);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.2, 20, 48), marble);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.72;
    g.add(collar);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.55, 64), marble);
    lower.position.y = 1.0;
    g.add(lower);
    return g;
  }

  buildRuins(zones) {
    // grand colonnade in the AMBER world — two facing rows + a fallen giant
    const amber = zones[0];
    const colonnade = new THREE.Group();
    const n = 9;
    for (let i = 0; i < n; i++) {
      const h = 11 + Math.random() * 15;
      const broken = i % 4 === 2;
      const col = this._column(h, this.marble, broken);
      const a = (i / n) * Math.PI * 1.25 - Math.PI * 0.35;
      col.position.set(Math.cos(a) * 36, h / 2 + (Math.random() - 0.5) * 10, Math.sin(a) * 34 * 0.8);
      col.rotation.z = (Math.random() - 0.5) * 0.06;
      col.rotation.x = (Math.random() - 0.5) * 0.06;
      colonnade.add(col);
      this.anim.push({ obj: col, fn: (t) => { col.rotation.y = Math.sin(t * 0.05 + i) * 0.025; } });
    }
    // a fallen colossus resting half-buried
    const fallen = this._column(15, this.marble, true);
    fallen.position.set(24, 1.6, 12);
    fallen.rotation.set(Math.PI / 2 - 0.12, 0.6, 0.2);
    colonnade.add(fallen);
    colonnade.position.set(amber.center.x + 40, amber.center.y - 20, amber.center.z - 30);
    this.group.add(colonnade);

    // broken arch in the CRIMSON world (smooth arch, marble columns)
    const crimson = zones[4];
    const arch = new THREE.Group();
    const pillarL = this._column(17, this.marble, true); pillarL.position.set(-9, 0, 0);
    const pillarR = this._column(13, this.marble, false); pillarR.position.set(9, 0, 0);
    arch.add(pillarL, pillarR);
    const arcGeo = new THREE.TorusGeometry(9.2, 0.95, 24, 48, Math.PI);
    const arc = new THREE.Mesh(arcGeo, this.marble);
    arc.position.y = 16.4;
    arch.add(arc);
    arch.position.set(crimson.center.x - 55, crimson.center.y - 30, crimson.center.z + 45);
    arch.rotation.y = 0.8;
    this.group.add(arch);
    this.anim.push({ obj: arch, fn: (t, dt) => { arch.rotation.y += dt * 0.012; } });

    // lone columns scattered between worlds
    const spots = [
      [zones[1], 90, 60], [zones[2], -80, 40], [zones[3], 70, -70],
      [zones[5], 60, 80], [zones[4], 40, -90],
    ];
    for (const [z, dx, dz] of spots) {
      const h = 9 + Math.random() * 12;
      const col = this._column(h, this.marble, Math.random() < 0.5);
      col.position.set(z.center.x + dx, z.center.y + (Math.random() - 0.4) * 40, z.center.z + dz);
      col.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * Math.PI, (Math.random() - 0.5) * 0.35);
      this.group.add(col);
      this.anim.push({ obj: col, fn: (t) => { col.rotation.z += Math.sin(t * 0.11) * 0.0004; } });
    }
  }

  /* ---------------- per-zone props ---------------- */
  buildZoneProps(zones) {
    // MAGENTA: floating monoliths with glowing rune strips
    const magenta = zones[1];
    const monoMat = new THREE.MeshStandardMaterial({
      color: 0x0b0710, roughness: 0.35, metalness: 0.55,
      emissive: 0x2a0c33, emissiveIntensity: 0.4,
    });
    const runeMat = new THREE.MeshBasicMaterial({
      color: 0xe879ff, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const holder = new THREE.Group();
      const mono = new THREE.Mesh(new THREE.BoxGeometry(4, 26, 2.2), monoMat);
      holder.add(mono);
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 24), runeMat);
      strip.position.set(1.2, 0, 1.15);
      holder.add(strip);
      const strip2 = strip.clone();
      strip2.position.x = -1.2;
      holder.add(strip2);
      holder.position.set(magenta.center.x + Math.cos(a) * 58, magenta.center.y + 4, magenta.center.z + Math.sin(a) * 58);
      holder.rotation.set((Math.random() - 0.5) * 0.2, -a + Math.PI / 2, (Math.random() - 0.5) * 0.12);
      this.group.add(holder);
      this.anim.push({ obj: holder, fn: (t) => { holder.position.y += Math.sin(t * 0.22 + i * 1.1) * 0.006; } });
    }

    // EMERALD: smooth luminous crystals
    const emerald = zones[2];
    const crystalMat = new THREE.MeshPhongMaterial({
      color: 0x14e0a0, emissive: 0x0a7a52, emissiveIntensity: 0.6,
      transparent: true, opacity: 0.82, shininess: 120, specular: 0xbffff0,
    });
    for (let i = 0; i < 14; i++) {
      const s = 2.4 + Math.random() * 7.5;
      const geo = new THREE.IcosahedronGeometry(s, 2);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) {
        _v.fromBufferAttribute(p, k);
        const f = 1 + vnoise(_v.clone().multiplyScalar(0.9 / s)) * 0.22;
        p.setXYZ(k, _v.x * f, _v.y * f * 1.9, _v.z * f);   // stretch into a shard
      }
      geo.computeVertexNormals();
      const cr = new THREE.Mesh(geo, crystalMat);
      const a = Math.random() * Math.PI * 2;
      cr.position.set(
        emerald.center.x + Math.cos(a) * (40 + Math.random() * 120),
        emerald.center.y + (Math.random() - 0.5) * 90,
        emerald.center.z + Math.sin(a) * (40 + Math.random() * 120)
      );
      cr.rotation.set(Math.random(), Math.random(), Math.random());
      this.group.add(cr);
      const g = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glow, color: 0x2fe0a8, transparent: true, opacity: 0.3,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      }));
      g.scale.setScalar(s * 4);
      cr.add(g);
      this.anim.push({
        obj: cr,
        fn: (t, dt) => { cr.rotation.y += dt * 0.14; cr.position.y += Math.sin(t * 0.3 + i) * 0.008; },
      });
    }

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

  /* ---------------- smooth meteoroids ---------------- */
  buildDebris(zones) {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b6259, roughness: 0.9, metalness: 0.06 });
    const dummy = new THREE.Object3D();
    const variants = 3;
    for (let v = 0; v < variants; v++) {
      const N = 22;
      const geo = new THREE.IcosahedronGeometry(1, 3);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        _v.fromBufferAttribute(p, i);
        const f = 1 + vnoise(_v.clone().multiplyScalar(1.4 + v)) * 0.28;
        p.setXYZ(i, _v.x * f, _v.y * f, _v.z * f);
      }
      geo.computeVertexNormals();
      this.debris = new THREE.InstancedMesh(geo, rockMat, N);
      for (let i = 0; i < N; i++) {
        const z = zones[(i + v * 7) % zones.length];
        const a = Math.random() * Math.PI * 2;
        const r = 120 + Math.random() * 260;
        dummy.position.set(
          z.center.x + Math.cos(a) * r,
          z.center.y + (Math.random() - 0.5) * 180,
          z.center.z + Math.sin(a) * r
        );
        dummy.scale.set(
          0.7 + Math.pow(Math.random(), 2) * 5.2,
          0.7 + Math.pow(Math.random(), 2) * 4.4,
          0.7 + Math.pow(Math.random(), 2) * 5.2
        );
        dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        dummy.updateMatrix();
        this.debris.setMatrixAt(i, dummy.matrix);
      }
      this.debris.instanceMatrix.needsUpdate = true;
      this.group.add(this.debris);
    }
  }

  /* ---------------- torn world fragments (smooth) ---------------- */
  buildTornFragments(zones) {
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x4a4340, roughness: 0.88, metalness: 0.08 });
    const riftPos = (this.rifts || []).map(r => new THREE.Vector3().fromArray(r.position));
    const specs = [
      { zone: 1, off: [190, -70, 165], s: 90 },
      { zone: 2, off: [-210, 85, -120], s: 110 },
      { zone: 4, off: [160, 95, 185], s: 130 },
      { zone: 5, off: [235, -55, 145], s: 80 },
    ];
    for (const sp of specs) {
      const z = zones[sp.zone];
      const geo = new THREE.IcosahedronGeometry(sp.s, 4);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        const n = vnoise(new THREE.Vector3(p.getX(i), y, p.getZ(i)).multiplyScalar(1.6 / sp.s));
        const f = 1 + n * 0.16;
        p.setXYZ(i, p.getX(i) * f, y * (y < 0 ? 1.45 : 0.52) * (1 + n * 0.1), p.getZ(i) * f);
      }
      geo.computeVertexNormals();
      const frag = new THREE.Mesh(geo, rockMat);
      const pos = new THREE.Vector3(z.center.x + sp.off[0], z.center.y + sp.off[1], z.center.z + sp.off[2]);
      for (const rp of riftPos) {
        if (pos.distanceTo(rp) < 150) {
          const away = pos.clone().sub(rp).normalize().multiplyScalar(160);
          pos.add(away);
        }
      }
      frag.position.copy(pos);
      frag.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
      this.group.add(frag);
      // ghostly halo + orbiting dust
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glow, color: 0x8a7f74, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      }));
      halo.scale.setScalar(sp.s * 2.6);
      frag.add(halo);
      const ringN = 160;
      const ringPos = new Float32Array(ringN * 3);
      for (let i = 0; i < ringN; i++) {
        const a = (i / ringN) * Math.PI * 2 + Math.random() * 0.2;
        const rr = sp.s * (1.5 + Math.random() * 0.8);
        ringPos[i * 3] = Math.cos(a) * rr;
        ringPos[i * 3 + 1] = (Math.random() - 0.5) * 8;
        ringPos[i * 3 + 2] = Math.sin(a) * rr;
      }
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
      const dust = new THREE.Points(rg, new THREE.PointsMaterial({
        color: 0xcfc4b4, size: 1.6, transparent: true, opacity: 0.4,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: true,
      }));
      dust.rotation.x = 0.4 + Math.random() * 0.3;
      frag.add(dust);
      this.anim.push({ obj: frag, fn: (t, dt) => { frag.rotation.y += dt * 0.012; } });
    }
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

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
