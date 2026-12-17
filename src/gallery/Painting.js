import * as THREE from 'three';
import { CONFIG } from '../config.js';

// One artwork in the COSMIC GALLERY style: the canvas floats embedded inside
// its own small living nebula — glowing gas all around, translucent glass
// fragments drifting nearby, star motes twinkling at the edges.
// Every painting breathes differently (six effect variants, varied sizes).

function placeholderTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, '#1c1410');
  g.addColorStop(1, '#0b0908');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(214,168,90,0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 116, 116);
  ctx.fillStyle = 'rgba(214,168,90,0.4)';
  ctx.font = '10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('IBONARIUM', 64, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,238,210,0.9)');
  g.addColorStop(0.35, 'rgba(255,220,170,0.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/* ------- holographic artwork shader: semi-transparent, glitches,
           scanlines, chromatic split — every work is a living hologram ------- */
const HOLO_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const HOLO_FRAG = /* glsl */`
uniform sampler2D uMap;
uniform float uTime;
uniform float uOpacity;
uniform float uBright;
uniform float uGlitch;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 uv = vUv;
  // holographic scan-row jitter
  uv.x += sin(uv.y * 70.0 + uTime * 0.6) * 0.0011;
  // rare torn rows — the hologram occasionally fails a little (slow, not busy)
  float row = floor(vUv.y * 42.0);
  float kick = step(0.985 - uGlitch * 0.15, hash(vec2(row, floor(uTime * 1.5))));
  uv.x += kick * (hash(vec2(floor(uTime * 1.5), row)) - 0.5) * 0.06;
  vec3 col;
  col.r = texture2D(uMap, uv + vec2(0.0018, 0.0)).r;
  col.g = texture2D(uMap, uv).g;
  col.b = texture2D(uMap, uv - vec2(0.0018, 0.0)).b;
  float scan = 0.88 + 0.12 * sin(vUv.y * 190.0 + uTime * 5.0);
  float roll = smoothstep(0.0, 0.3, fract(vUv.y * 0.5 - uTime * 0.05)) * 0.12;
  float flick = 0.93 + 0.07 * hash(vec2(floor(uTime * 22.0), 3.7));
  col = col * scan * flick * uBright + vec3(0.6, 0.85, 1.0) * roll * 0.35;
  col += kick * vec3(0.4, 0.2, 0.9) * 0.4;
  gl_FragColor = vec4(col, uOpacity);
}`;

/* ------- nebula aura shader (the gas the canvas is embedded in) ------- */
const AURA_VERT = /* glsl */`
attribute vec2 aQuad; // x: pattern seed, y: tint mix
varying vec2 vUv;
varying vec2 vQuad;
void main() {
  vUv = uv;
  vQuad = aQuad;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const AURA_FRAG = /* glsl */`
uniform float uTime;
uniform float uBoost;
uniform float uFade;
uniform float uHue;
uniform float uSeed;
uniform vec3 uColA;
uniform vec3 uColB;
varying vec2 vUv;
varying vec2 vQuad;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.03 + vec2(11.3, 7.9); a *= 0.5; }
  return v;
}

void main() {
  float seed = uSeed + vQuad.x * 7.31;
  float ang = seed * 6.2831 + uTime * 0.003 * (seed - 0.5) * 2.4;
  vec2 c = vUv - 0.5;
  vec2 ru = vec2(c.x * cos(ang) - c.y * sin(ang), c.x * sin(ang) + c.y * cos(ang)) + 0.5;
  float n = fbm(ru * 3.1 + seed * 17.0);
  n = 0.55 * n + 0.45 * fbm(ru * 6.9 + seed * 31.0 + uTime * 0.002);
  float d = length(vUv - 0.5) * 2.0;
  float fall = smoothstep(1.0, 0.15, d);
  float body = smoothstep(0.26, 0.8, n) * fall;
  float core = smoothstep(0.6, 0.95, n) * fall;

  vec3 tint = mix(uColA, uColB, clamp(vQuad.y + uHue, 0.0, 1.0));
  vec3 col = tint * (0.5 + body * 1.05) + vec3(1.0, 0.96, 0.88) * core * 0.4;
  float breathe = 0.92 + 0.08 * sin(uTime * (0.12 + seed * 0.06) + seed * 20.0);
  float a = body * uBoost * uFade * breathe;
  gl_FragColor = vec4(col, a);
}`;

/* ------- the torn sheet: a dense veil of fog in front of the artwork.
   The painting is seen through a ragged tear in the fog-paper; the tear's
   rim slowly wanders, fog wisps creep inside. Dissolves when close. ------- */
const VEIL_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const VEIL_FRAG = /* glsl */`
uniform float uTime;
uniform float uFade;
uniform float uSeed;
uniform vec3 uColA;
uniform vec3 uColB;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * noise(p); p = p * 2.03 + vec2(11.3, 7.9); a *= 0.5; }
  return v;
}

void main() {
  vec2 c = (vUv - 0.5) * 2.0;
  float r = length(c);
  float ang = atan(c.y, c.x);
  // the wandering torn rim of the opening (slow — the paper barely breathes)
  float torn = 0.30
    + 0.12 * fbm(vec2(cos(ang), sin(ang)) * 2.8 + uSeed * 13.0)
    + 0.05 * fbm(vec2(cos(ang), sin(ang)) * 7.0 - uTime * 0.003);
  // outside the tear: dense fog-paper; inside: the view
  float hole = smoothstep(torn - 0.14, torn + 0.02, r);
  float paper = 0.60 + 0.40 * fbm(vUv * 5.5 + uSeed * 31.0);
  // wisps of fog creeping into the tear
  float creep = smoothstep(torn - 0.36, torn, r) * 0.5;
  // soft round falloff — no hard quad edges, just fog thinning into space
  float edgeFall = smoothstep(1.05, 0.42, r);
  float a = uFade * edgeFall * (hole * paper + creep * (1.0 - hole));
  a = clamp(a, 0.0, 0.9);
  vec3 col = mix(uColB, uColA, fbm(vUv * 3.2 + uSeed * 7.0));
  col += vec3(1.0, 0.97, 0.92) * pow(max(0.0, 1.0 - r), 2.0) * 0.3;
  col = mix(col, vec3(0.72, 0.7, 0.68), 0.35 * paper * edgeFall);
  gl_FragColor = vec4(col, a);
}`;

/* ------- edge motes (star dust hovering at the canvas rim) ------- */
const MOTE_VERT = /* glsl */`
attribute float aSeed;
uniform float uTime;
uniform float uPR;
uniform float uTwinkle;
varying float vA;
void main() {
  vec3 p = position;
  // slow vortex: every mote circles the canvas, half clockwise, half against
  float oa = uTime * (0.02 + aSeed * 0.05) * (aSeed > 0.5 ? 1.0 : -1.0);
  float ca = cos(oa), sa = sin(oa);
  p.xz = vec2(p.x * ca - p.z * sa, p.x * sa + p.z * ca);
  p.x += sin(uTime * (0.05 + aSeed * 0.12) + aSeed * 43.0) * (1.4 + aSeed * 2.4);
  p.y += cos(uTime * (0.04 + aSeed * 0.1) + aSeed * 67.0) * (1.4 + aSeed * 2.4);
  p.z += sin(uTime * 0.035 + aSeed * 80.0) * 2.2;
  float tw = sin(uTime * (0.3 + aSeed * 0.8) + aSeed * 30.0) * 0.5 + 0.5;
  vA = (0.25 + 0.75 * tw) * uTwinkle;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (1.3 + aSeed * 3.2) * uPR * (140.0 / max(1.0, -mv.z));
}`;

const MOTE_FRAG = /* glsl */`
uniform vec3 uColor;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.06, length(c)) * vA;
  gl_FragColor = vec4(uColor, a);
}`;

const FX_NAMES = ['breathe', 'sway', 'shimmer', 'orbit', 'sparkle', 'pulse'];

const _tmpColA = new THREE.Color();
const _tmpColB = new THREE.Color();

export class Painting {
  constructor(data, renderer, palette) {
    this.data = data;
    this.id = data.id;
    this.type = data.type; // 'image' | 'video'
    this.title = data.title;
    this.loaded = false;
    this.highlight = 0;
    this.targetHighlight = 0;
    this.fx = FX_NAMES[Math.abs(data._fx ?? 0) % FX_NAMES.length];

    const pal = palette || { nebA: '#c97a1e', nebB: '#7a2e0a', accent: '#f0a24a', light: '#ffb35c' };
    this.pal = pal;

    const [w, h] = data.scale;
    this.width = w; this.height = h;

    this.group = new THREE.Group();
    this.group.position.fromArray(data.position);
    this.group.rotation.set(data.rotation[0], data.rotation[1], data.rotation[2]);

    // inner holder — effect motion lives here so inspector math on the group stays stable
    this.inner = new THREE.Group();
    this.group.add(this.inner);

    /* ---- the artwork itself — a semi-transparent hologram ---- */
    const placeholder = placeholderTexture();
    this.canvasUniforms = {
      uMap: { value: placeholder },
      uTime: { value: 0 },
      uOpacity: { value: 0.74 },
      uBright: { value: 1 },
      uGlitch: { value: 0 },
    };
    this.canvasMat = new THREE.ShaderMaterial({
      uniforms: this.canvasUniforms,
      vertexShader: HOLO_VERT, fragmentShader: HOLO_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    this.canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.canvasMat);
    this.canvasMesh.renderOrder = 1;
    this.inner.add(this.canvasMesh);

    /* ---- nebula aura: the gas this canvas is embedded in ---- */
    this.auraUniforms = {
      uTime: { value: Math.random() * 100 },
      uBoost: { value: 0.5 },
      uFade: { value: 0 },
      uHue: { value: 0 },
      uSeed: { value: Math.random() },
      uColA: { value: new THREE.Color(pal.nebA) },
      uColB: { value: new THREE.Color(pal.nebB) },
    };
    this.auraMat = new THREE.ShaderMaterial({
      uniforms: this.auraUniforms,
      vertexShader: AURA_VERT, fragmentShader: AURA_FRAG,
      transparent: true, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this._buildAura(w, h);
    this._buildEdgeClouds(w, h);
    this._buildVeil(w, h);

    /* ---- translucent glass fragments drifting near the canvas ---- */
    this.fragMat = new THREE.MeshBasicMaterial({
      map: placeholder, toneMapped: false, transparent: true,
      opacity: 0.2, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    this.fragments = [];
    this._buildFragments(w, h);

    /* ---- halo behind everything, lights up on approach ---- */
    this.glowMat = new THREE.SpriteMaterial({
      map: glowSprite(), color: new THREE.Color(pal.accent), transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    this.glow = new THREE.Sprite(this.glowMat);
    this.glow.scale.set(w * 1.9, h * 2.0, 1);
    this.glow.position.z = -2.4;
    this.inner.add(this.glow);

    /* ---- rim motes ---- */
    this._buildMotes(w, h);

    this._video = null;
    this._maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    this._baseBoost = 0.42 + Math.min(0.34, Math.max(w, h) * 0.012); // big canvases burn brighter
  }

  _quadGeo(seed, tint) {
    const g = new THREE.PlaneGeometry(1, 1);
    g.setAttribute('aQuad', new THREE.BufferAttribute(new Float32Array([seed, tint, seed, tint, seed, tint, seed, tint]), 2));
    return g;
  }

  _buildAura(w, h) {
    const span = Math.max(w, h);
    const rnd = mulberry(Math.round((this.data.position[0] + this.data.position[2]) * 100) | 0);
    const quads = [];
    const N = 7;
    for (let i = 0; i < N; i++) {
      quads.push({
        size: span * (0.95 + rnd() * 1.25),
        x: (rnd() - 0.5) * w * 0.9,
        y: (rnd() - 0.5) * h * 0.9,
        z: -0.6 - rnd() * 7.5,
        rz: rnd() * Math.PI,
        seed: rnd(), tint: rnd(),
      });
    }
    // one soft veil slightly in front for depth
    quads.push({ size: span * 1.5, x: 0, y: 0, z: span * 0.16, rz: 0, seed: rnd(), tint: rnd(), veil: true });
    this.auraQuads = [];
    for (const q of quads) {
      const m = new THREE.Mesh(this._quadGeo(q.seed, q.tint), this.auraMat);
      m.position.set(q.x, q.y, q.z);
      m.scale.setScalar(q.size);
      m.rotation.z = q.rz;
      m.renderOrder = q.veil ? 3 : 2;
      this.auraMat.uniforms; // shared
      this.inner.add(m);
      this.auraQuads.push({ mesh: m, def: q });
    }
  }

  /* dense fog pinned to the frame edges and corners: the artwork looks like
     it is being born out of the cloud — all borders sink into the nebula */
  _buildEdgeClouds(w, h) {
    const rnd = mulberry(Math.round((this.data.position[1] + this.data.position[2]) * 57) | 0);
    const span = Math.max(w, h);
    const spots = [];
    // 4 corners — the biggest cushions
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      spots.push({
        x: sx * w * 0.46, y: sy * h * 0.47,
        z: 0.6 + rnd() * 1.6,
        sx: span * (0.62 + rnd() * 0.3),
        sy: span * (0.55 + rnd() * 0.3),
        rz: rnd() * Math.PI, seed: rnd(), tint: rnd(),
      });
    }
    // 4 edge stripes — hugging the rims
    spots.push({ x: 0, y: h * 0.52, z: 0.4 + rnd(), sx: w * 0.8, sy: span * 0.3, rz: 0, seed: rnd(), tint: rnd() });
    spots.push({ x: 0, y: -h * 0.52, z: 0.4 + rnd(), sx: w * 0.8, sy: span * 0.3, rz: 0, seed: rnd(), tint: rnd() });
    spots.push({ x: w * 0.52, y: 0, z: 0.4 + rnd(), sx: span * 0.3, sy: h * 0.8, rz: 0, seed: rnd(), tint: rnd() });
    spots.push({ x: -w * 0.52, y: 0, z: 0.4 + rnd(), sx: span * 0.3, sy: h * 0.8, rz: 0, seed: rnd(), tint: rnd() });
    this.edgeQuads = [];
    for (const s of spots) {
      const m = new THREE.Mesh(this._quadGeo(s.seed, s.tint), this.auraMat);
      m.position.set(s.x, s.y, s.z);
      m.scale.set(s.sx, s.sy, 1);
      m.rotation.z = s.rz;
      m.renderOrder = 4;
      this.inner.add(m);
      this.edgeQuads.push(m);
    }
  }

  /* the torn-sheet veil: dense fog-paper in front, the artwork seen
     through a ragged tear; fades away as the traveler approaches */
  _buildVeil(w, h) {
    const span = Math.max(w, h);
    this.veilUniforms = {
      uColA: this.auraUniforms.uColA,
      uColB: this.auraUniforms.uColB,
      uTime: this.auraUniforms.uTime,
      uSeed: { value: Math.random() * 10 },
      uFade: { value: 1 },
    };
    this.veilMat = new THREE.ShaderMaterial({
      uniforms: this.veilUniforms,
      vertexShader: VEIL_VERT, fragmentShader: VEIL_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.veilMat);
    veil.scale.set(span * 2.5, span * 2.5, 1);
    veil.position.z = span * 0.24;
    veil.renderOrder = 6;
    this.inner.add(veil);
    this.veilMesh = veil;
  }

  _buildFragments(w, h) {
    const rnd = mulberry(Math.round(this.data.position[1] * 77) | 0);
    const n = 3;
    for (let i = 0; i < n; i++) {
      const fw = w * (0.05 + rnd() * 0.12);
      const fh = fw * (0.5 + rnd() * 0.9);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), this.fragMat);
      const ang = rnd() * Math.PI * 2;
      const rad = 0.55 + rnd() * 0.65;
      const f = {
        mesh: m,
        angle: ang,
        radius: rad,
        speed: (0.012 + rnd() * 0.035) * (rnd() > 0.5 ? 1 : -1),
        bobPhase: rnd() * Math.PI * 2,
        yOff: (rnd() - 0.5) * h * 0.85,
        tilt: (rnd() - 0.5) * 0.6,      // inclined orbits -> debris vortex
        zOff: -2 - rnd() * 11,
        rz: rnd() * Math.PI,
      };
      m.renderOrder = 2;
      this.inner.add(m);
      this.fragments.push(f);
      this._placeFragment(f, w, h);
    }
    this._fragRnd = rnd;
  }

  _placeFragment(f, w, h) {
    const rr = f.radius;
    f.mesh.position.set(
      Math.cos(f.angle) * w * 0.5 * rr * 2.05,
      f.yOff + Math.sin(f.angle * 2.0 + f.bobPhase) * h * (0.12 + Math.abs(f.tilt) * 0.5),
      f.zOff + Math.sin(f.angle) * w * 0.18 * f.tilt
    );
    f.mesh.rotation.z = f.rz + Math.sin(f.angle) * 0.18;
    f.mesh.rotation.y = f.tilt;
  }

  _buildMotes(w, h) {
    const N = 36;
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    const rnd = mulberry(Math.round(this.data.position[0] * 31 + this.data.position[1] * 17) | 0);
    const rx = w * 0.78, ry = h * 0.78;
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (rnd() - 0.5) * rx * 2.3;
      pos[i * 3 + 1] = (rnd() - 0.5) * ry * 2.3;
      pos[i * 3 + 2] = -1 - rnd() * 10;
      seed[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.moteUniforms = {
      uTime: { value: 0 },
      uPR: { value: Math.min(window.devicePixelRatio, 2) },
      uTwinkle: { value: 0.7 },
      uColor: { value: new THREE.Color(this.pal.light || '#ffd9a0') },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.moteUniforms,
      vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG,
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    });
    this.motes = new THREE.Points(g, m);
    this.motes.frustumCulled = false;
    this.inner.add(this.motes);
  }

  ensureLoaded(renderer) {
    if (this.loaded || this._loading) return;
    this._loading = true;
    if (this.type === 'image') {
      const loader = new THREE.TextureLoader();
      loader.load(this.data.filename, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, this._maxAniso);
        this.canvasUniforms.uMap.value = tex;
        this.fragMat.map = tex;
        this.fragMat.needsUpdate = true;
        this.loaded = true;
      }, undefined, () => { this._loading = false; });
    } else {
      const video = document.createElement('video');
      video.src = this.data.filename;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.setAttribute('playsinline', '');
      video.crossOrigin = 'anonymous';
      this._video = video;
      const tex = new THREE.VideoTexture(video);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      this.canvasUniforms.uMap.value = tex;
      this.fragMat.map = tex;
      this.fragMat.needsUpdate = true;
      this.loaded = true;
    }
  }

  setActiveVideo(active) {
    if (!this._video) return;
    if (active) {
      if (this._video.paused) this._video.play().catch(() => {});
    } else if (!this._video.paused) {
      this._video.pause();
    }
  }

  setHighlight(level) {
    this.targetHighlight = level;
  }

  update(dt, t, palette, camDist) {
    const k = 1 - Math.exp(-6 * dt);
    this.highlight += (this.targetHighlight - this.highlight) * k;
    const h = this.highlight;

    // aura follows zone palette, brightens on approach + highlight
    const u = this.auraUniforms;
    u.uColA.value.lerp(_tmpColA.set(palette.nebA), 0.02);
    u.uColB.value.lerp(_tmpColB.set(palette.nebB), 0.02);
    u.uTime.value = t;
    u.uFade.value = smoothstep(22, 90, camDist ?? 999);
    let boost = this._baseBoost * (0.62 + 0.38 * smoothstep(150, 40, camDist ?? 999)) * (1 + h * 0.7);

    this.moteUniforms.uTime.value = t;
    this.moteUniforms.uColor.value.lerp(palette.light, 0.02);
    let twinkle = 0.55 + h * 0.6;
    let glowOp = h * 0.5;

    // ------- per-painting life -------
    const wob = Math.sin(t * 0.4 + this.auraUniforms.uSeed.value * 9.0);
    switch (this.fx) {
      case 'breathe': {
        const s = 1 + 0.022 * wob;
        this.inner.scale.setScalar(s);
        boost *= 1 + 0.3 * wob;
        break;
      }
      case 'sway': {
        this.inner.rotation.z = 0.035 * Math.sin(t * 0.31 + 1.7);
        this.inner.position.y = 1.6 * Math.sin(t * 0.22);
        break;
      }
      case 'shimmer': {
        u.uHue.value = 0.5 + 0.5 * Math.sin(t * 0.21 + 3.1);
        this.fragMat.opacity = 0.26 + 0.16 * (0.5 + 0.5 * Math.sin(t * 1.3));
        break;
      }
      case 'orbit': {
        for (const f of this.fragments) f.angle += dt * f.speed;
        break;
      }
      case 'sparkle': {
        twinkle *= 1.35;
        glowOp = h * 0.5 + 0.14 * (0.5 + 0.5 * Math.sin(t * 1.9));
        break;
      }
      case 'pulse': {
        const b = 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(t * 0.85));
        this.canvasUniforms.uBright.value = b;
        boost *= 1.15;
        break;
      }
    }
    u.uBoost.value = boost;
    // the torn veil lives far away and dissolves on approach
    if (this.veilUniforms) {
      this.veilUniforms.uTime.value = t;
      this.veilUniforms.uFade.value =
        smoothstep(46, 125, camDist ?? 999) * (0.92 + 0.08 * Math.sin(t * 0.3 + this.veilUniforms.uSeed.value));
    }
    this.moteUniforms.uTwinkle.value = twinkle;
    this.glowMat.color.lerp(palette.accent, 0.03);
    this.glowMat.opacity = glowOp;

    // keep fragments placed (orbit + parent scale)
    for (const f of this.fragments) {
      if (this.fx !== 'orbit') f.angle += 0;
      this._placeFragment(f, this.width, this.height);
    }
  }

  get frontNormal() {
    return new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
  }
}

/* ------------- helpers ------------- */
function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
