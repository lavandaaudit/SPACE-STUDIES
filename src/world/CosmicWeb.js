import * as THREE from 'three';

// THE COSMIC WEB — a giant hologram of the gallery: glowing nodes threaded by
// luminous filaments, with living video "memories" woven between them.
// The videos play as the traveler approaches; pressing [E] reveals the
// description and the painting the memory belongs to.

const FILM_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FILM_FRAG = /* glsl */`
uniform sampler2D uMap;
uniform float uTime;
uniform float uActive;   // 0 far .. 1 near
uniform vec3 uTint;
varying vec2 vUv;

float hash(float p) { return fract(sin(p * 78.233) * 43758.5453); }

void main() {
  vec2 uv = vUv;
  // slight holographic jitter of the scan rows
  uv.x += sin(uv.y * 90.0 + uTime * 2.0) * 0.0012;
  vec3 col;
  col.r = texture2D(uMap, uv + vec2(0.0016, 0.0)).r;
  col.g = texture2D(uMap, uv).g;
  col.b = texture2D(uMap, uv - vec2(0.0016, 0.0)).b;

  // scanlines + roll bar + flicker
  float scan = 0.9 + 0.1 * sin(vUv.y * 220.0 + uTime * 6.0);
  float roll = smoothstep(0.0, 0.25, fract(vUv.y * 0.5 - uTime * 0.06)) * 0.18;
  float flicker = 0.94 + 0.06 * hash(floor(uTime * 24.0));

  vec2 b = min(vUv, 1.0 - vUv);
  float edge = smoothstep(0.0, 0.045, min(b.x, b.y) * 2.0);
  float rim = 1.0 - edge;

  col = col * scan * flicker * (0.55 + 0.45 * uActive);
  col += uTint * (roll + rim * (0.55 + 0.25 * sin(uTime * 3.0)));
  // semi-transparent hologram: the memory never hides the stars behind it
  float a = ((0.62 + 0.38 * uActive) * edge + rim * 0.85) * 0.55;
  gl_FragColor = vec4(col, a);
}`;

const LINE_VERT = /* glsl */`
attribute float aT;      // 0..1 along the filament
attribute float aSeed;
uniform float uTime;
varying float vT;
varying float vSeed;
void main() {
  vT = aT; vSeed = aSeed;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const LINE_FRAG = /* glsl */`
uniform float uTime;
uniform vec3 uColor;
uniform float uBoost;
uniform float uGrow;
varying float vT;
varying float vSeed;
void main() {
  // luminous packets travelling along every thread
  float packet = fract(vT * 2.6 + uTime * (0.11 + vSeed * 0.14) + vSeed * 7.0);
  float pulse = smoothstep(0.12, 0.0, abs(packet - 0.5) * 0.5);
  // the web is alive: threads keep growing out and pulling back
  float grow = smoothstep(vT + 0.04, vT - 0.04, uGrow);
  // nervous flicker of every filament
  float fl = 0.55 + 0.45 * sin(uTime * (2.2 + vSeed * 5.0) + vSeed * 90.0);
  float a = (0.10 + pulse * 0.7) * uBoost * grow * fl;
  gl_FragColor = vec4(uColor * (0.6 + pulse * 1.2), a);
}`;

const NODE_VERT = /* glsl */`
attribute float aSeed;
uniform float uTime;
uniform float uPR;
varying float vA;
varying float vSeed;
void main() {
  vSeed = aSeed;
  // the nodes crawl slowly — the web never stands still
  vec3 p = position;
  p.x += sin(uTime * 0.06 + aSeed * 30.0) * 7.0;
  p.y += cos(uTime * 0.05 + aSeed * 50.0) * 7.0;
  p.z += sin(uTime * 0.04 + aSeed * 70.0) * 7.0;
  float tw = sin(uTime * (0.6 + aSeed * 1.4) + aSeed * 40.0) * 0.5 + 0.5;
  vA = 0.22 + tw * 0.55;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = (5.0 + aSeed * 9.0) * uPR * (120.0 / max(1.0, -mv.z));
}`;

const NODE_FRAG = /* glsl */`
uniform vec3 uColor;
uniform float uGrow;
varying float vA;
varying float vSeed;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float core = smoothstep(0.18, 0.02, d);
  float halo = smoothstep(0.5, 0.08, d) * vA;
  float grow = smoothstep(vSeed + 0.05, vSeed - 0.05, uGrow);
  gl_FragColor = vec4(uColor + vec3(0.6) * core, (halo + core) * grow);
}`;

function videoTexture(src) {
  const video = document.createElement('video');
  video.src = src;
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('playsinline', '');
  video.crossOrigin = 'anonymous';
  const tex = new THREE.VideoTexture(video);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return { video, tex };
}

// hologram "memory" cells woven into the web
const MEMORIES = [
  {
    id: 'holo-01',
    title: 'Memory of the First Voyage',
    description: 'A memory woven into the web: the day the collection first drifted out of its home galaxy. Inspect it and the painting it remembers surfaces beside the words.',
    video: 'assets/paintings/motion05.mp4',
    image: 'assets/paintings/painting09.jpg',
    scale: [24, 13.5],
    offset: [26, 14, -12],
  },
  {
    id: 'holo-02',
    title: "The Cartographer's Dream",
    description: 'The web keeps every route the traveler ever flew. This thread of light replays the dream of a map that draws itself. Press [E] — the picture wakes with it.',
    video: 'assets/paintings/motion11.mp4',
    image: 'assets/paintings/painting13.jpg',
    scale: [22, 12.4],
    offset: [-30, -10, 16],
  },
  {
    id: 'holo-03',
    title: 'Signal from the Deep',
    description: 'A signal caught between two worlds, repeating forever inside the web. Only when you stop and look — [E] — does it show the painting the signal was sent for.',
    video: 'assets/paintings/motion14.mp4',
    image: 'assets/paintings/painting16.jpg',
    scale: [25, 14],
    offset: [6, -22, 26],
  },
  {
    id: 'holo-04',
    title: "The Weaver's Loom",
    description: 'Nobody knows who weaves the cosmic web. The loom is still working: watch the filaments breathe. The memory of an old canvas plays inside its pattern — [E] to read it.',
    video: 'assets/paintings/motion18.mp4',
    image: 'assets/paintings/painting21.jpg',
    scale: [23, 13],
    offset: [-12, 24, -22],
  },
];

export class CosmicWeb {
  constructor(parent, center) {
    this.group = new THREE.Group();
    this.group.position.fromArray(center);
    parent.add(this.group);

    const rnd = mulberry(777);
    const RX = 120, RY = 58, RZ = 84;
    const nodes = [];
    for (let i = 0; i < 44; i++) {
      nodes.push(new THREE.Vector3(
        (rnd() - 0.5) * 2 * RX,
        (rnd() - 0.5) * 2 * RY,
        (rnd() - 0.5) * 2 * RZ
      ));
    }
    // heart of the web
    const heartIdx = nodes.length;
    nodes.push(new THREE.Vector3(0, 0, 0));

    /* ---- filaments: connect each node to its 2 nearest + 1 random ---- */
    const linePos = [];
    const lineT = [];
    const lineSeed = [];
    for (let i = 0; i < nodes.length; i++) {
      const dists = nodes
        .map((n, j) => ({ j, d: n.distanceTo(nodes[i]) }))
        .filter(x => x.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2 + Math.floor(rnd() * 2));
      for (const { j } of dists) {
        const a = nodes[i], b = nodes[j];
        const seed = rnd();
        const SEG = 7;
        // subdivide for smoother pulse travel
        for (let s = 0; s < SEG; s++) {
          const t0 = s / SEG, t1 = (s + 1) / SEG;
          linePos.push(
            a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0, a.z + (b.z - a.z) * t0,
            a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1, a.z + (b.z - a.z) * t1
          );
          lineT.push(t0, t1);
          lineSeed.push(seed, seed);
        }
      }
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(linePos), 3));
    lg.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(lineT), 1));
    lg.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(lineSeed), 1));
    this.lineUniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#8fd4ff') },
      uBoost: { value: 1 },
      uGrow: { value: 1 },
    };
    this.lines = new THREE.LineSegments(lg, new THREE.ShaderMaterial({
      uniforms: this.lineUniforms,
      vertexShader: LINE_VERT, fragmentShader: LINE_FRAG,
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    }));
    this.lines.frustumCulled = false;
    this.group.add(this.lines);

    /* ---- nodes ---- */
    const np = new Float32Array(nodes.length * 3);
    const ns = new Float32Array(nodes.length);
    nodes.forEach((n, i) => { np.set([n.x, n.y, n.z], i * 3); ns[i] = rnd(); });
    const ng = new THREE.BufferGeometry();
    ng.setAttribute('position', new THREE.BufferAttribute(np, 3));
    ng.setAttribute('aSeed', new THREE.BufferAttribute(ns, 1));
    this.nodeUniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#bfe6ff') },
      uPR: { value: Math.min(window.devicePixelRatio, 2) },
      uGrow: { value: 1 },
    };
    this.nodesMesh = new THREE.Points(ng, new THREE.ShaderMaterial({
      uniforms: this.nodeUniforms,
      vertexShader: NODE_VERT, fragmentShader: NODE_FRAG,
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    }));
    this.nodesMesh.frustumCulled = false;
    this.group.add(this.nodesMesh);

    /* ---- the web heart ---- */
    const hc = document.createElement('canvas'); hc.width = hc.height = 128;
    const hx = hc.getContext('2d');
    const hg = hx.createRadialGradient(64, 64, 0, 64, 64, 64);
    hg.addColorStop(0, 'rgba(200,235,255,0.95)');
    hg.addColorStop(0.3, 'rgba(140,190,255,0.4)');
    hg.addColorStop(1, 'rgba(0,0,0,0)');
    hx.fillStyle = hg; hx.fillRect(0, 0, 128, 128);
    this.heart = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(hc), transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }));
    this.heart.scale.setScalar(90);
    this.group.add(this.heart);

    /* ---- memory cells (hologram video frames) ---- */
    // Cells live in WORLD space (children of `parent`, not the web group) so
    // that distances, autopilot and the inspector read true positions.
    this.memoryItems = [];
    const TINTS = ['#9fd8ff', '#d9a0ff', '#a0ffd8', '#ffd9a0'];
    const base = new THREE.Vector3().fromArray(center);
    MEMORIES.forEach((m, i) => {
      const holder = new THREE.Group();
      holder.position.set(
        base.x + m.offset[0],
        base.y + m.offset[1],
        base.z + m.offset[2]
      );
      holder.rotation.y = rnd() * Math.PI * 2;
      holder.rotation.z = (rnd() - 0.5) * 0.3;
      parent.add(holder);

      const [w, h] = m.scale;
      this.memUniforms = this.memUniforms || {};
      const uniforms = {
        uMap: { value: null },
        uTime: { value: 0 },
        uActive: { value: 0 },
        uTint: { value: new THREE.Color(TINTS[i % TINTS.length]) },
      };
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader: FILM_VERT, fragmentShader: FILM_FRAG,
          transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
        })
      );
      mesh.position.z = 0;
      holder.add(mesh);

      // frame of light around the memory
      const frame = new THREE.Mesh(
        new THREE.PlaneGeometry(w * 1.12, h * 1.12),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(TINTS[i % TINTS.length]), transparent: true, opacity: 0.1,
          blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
        })
      );
      frame.position.z = -0.4;
      holder.add(frame);

      const cell = {
        id: m.id,
        data: {
          id: m.id,
          title: m.title,
          description: m.description,
          medium: 'Holographic memory',
          year: 'eternal',
          image: m.image,
          scale: m.scale,
        },
        obj: holder,
        mesh,
        uniforms,
        holder,
        video: null,
        tex: null,
        near: 0,
        bobPhase: rnd() * Math.PI * 2,
        setProximity(d) {
          this.near = Math.max(0, Math.min(1, 1 - (d - 40) / 140));
          if (d < 170 && !this.video) this._ensure();
        },
        _ensure() {
          const { video, tex } = videoTexture(this._src);
          this.video = video;
          this.tex = tex;
          this.uniforms.uMap.value = tex;
        },
        setActiveVideo(active) {
          if (!this.video) return;
          if (active) { if (this.video.paused) this.video.play().catch(() => {}); }
          else if (!this.video.paused) this.video.pause();
        },
        update(t, dt) {
          this.uniforms.uTime.value = t;
          const target = 0.35 + this.near * 0.65;
          this.uniforms.uActive.value += (target - this.uniforms.uActive.value) * Math.min(1, dt * 3);
          this.holder.position.y += Math.sin(t * 0.3 + this.bobPhase) * 0.012;
          this.holder.rotation.y += dt * 0.03;
        },
      };
      cell._src = m.video;
      this.memoryItems.push(cell);
    });

    this._t = 0;
  }

  // items for the PaintingManager interactable pool
  getManagerItems() {
    return this.memoryItems.map(c => ({ kind: 'holo', holo: c, data: c.data, obj: c.obj }));
  }

  // world-space points of the memory cells (for fog stations around the screens)
  getMemoryPoints() {
    return this.memoryItems.map(c => {
      const p = c.obj.position;
      return [this.group.position.x + p.x, this.group.position.y + p.y, this.group.position.z + p.z];
    });
  }

  update(t, dt) {
    this._t = t;
    this.lineUniforms.uTime.value = t;
    this.nodeUniforms.uTime.value = t;
    // growth breathing: the web keeps reaching out somewhere, then pulls back
    const grow = (Math.sin(t * 0.045) * 0.5 + 0.5) * 1.3 - 0.12;
    const g = Math.max(0, Math.min(1.18, grow));
    this.lineUniforms.uGrow.value = g;
    this.nodeUniforms.uGrow.value = g;
    this.heart.material.opacity = 0.42 + 0.16 * Math.sin(t * 0.7);
    this.group.rotation.y = Math.sin(t * 0.02) * 0.06;
    this.group.position.y = Math.sin(t * 0.035) * 10;
    for (const c of this.memoryItems) c.update(t, dt);
  }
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
