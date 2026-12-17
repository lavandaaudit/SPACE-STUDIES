import * as THREE from 'three';

// A torn world: a cracked spiral galaxy. Through the fracture leaks a living
// video — light escaping from behind the sky. Interactable like a painting.

const GALAXY_FRAG = /* glsl */`
uniform float uTime;
uniform vec3 uColor;
uniform float uOpacity;
uniform float uEmpower; // 0..1 — the gate awakens when all Star Keys are claimed
varying vec2 vUv;
varying float vSeed;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), u.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), u.x), u.y);
}

void main() {
  vec2 c = (vUv - 0.5) * 2.0;
  float r = length(c);
  float ang = atan(c.y, c.x);

  // spiral arms
  float swirl = ang + r * 5.2 - uTime * (0.05 + uEmpower * 0.12);
  float arms = sin(swirl * 2.0) * 0.5 + 0.5;
  float disk = smoothstep(1.0, 0.15, r);
  float n = noise(vec2(swirl * 1.6, r * 7.0) + vSeed * 20.0);
  float galaxy = disk * smoothstep(0.35, 0.9, arms * 0.65 + n * 0.5);
  vec3 col = uColor * (0.35 + galaxy * (1.1 + uEmpower * 0.8));
  // bright core
  col += vec3(1.0, 0.95, 0.85) * smoothstep(0.34, 0.0, r) * (1.4 + uEmpower * 1.2);

  // the crack: ridged noise line across the disc
  float line = c.x * 1.1 + n * 0.55 - 0.05;
  float crack = smoothstep(0.11 + uEmpower * 0.1, 0.0, abs(line));
  float rim = smoothstep(0.30, 0.0, abs(line)) - crack;
  rim = max(rim, 0.0);

  float alpha = uOpacity * (galaxy * (0.85 + uEmpower * 0.1) + disk * 0.16);
  // punch a hole where the crack is (video shows through)
  alpha *= (1.0 - crack);
  // glowing rim around the fracture
  col += vec3(1.0, 0.82, 0.55) * rim * ((1.6 + sin(uTime * 2.6) * 0.5) * (1.0 + uEmpower * 1.6));
  alpha = clamp(alpha + rim * (0.85 + uEmpower * 0.7), 0.0, 1.0);

  // fade outside the ellipse
  alpha *= smoothstep(1.05, 0.86, max(abs(c.x), abs(c.y) * 0.62));

  gl_FragColor = vec4(col, alpha);
}`;

function sparkTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Rift {
  constructor(data, renderer) {
    this.data = data;
    this.ready = false;
    this.group = new THREE.Group();
    this.group.position.fromArray(data.position);
    this.group.rotation.set(data.rotation[0], data.rotation[1], data.rotation[2]);
    this._video = null;

    const [w, h] = data.scale;

    // video plane behind the galaxy slab
    this.videoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.62, h * 0.62),
      new THREE.MeshBasicMaterial({
        color: 0x000000, toneMapped: false, side: THREE.DoubleSide,
      })
    );
    this.videoMesh.position.z = -1.2;
    this.group.add(this.videoMesh);

    // galaxy slab in front
    this.galaxyUniforms = {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#6f86ff') },
      uOpacity: { value: 1 },
      uEmpower: { value: 0 },
    };
    this.galaxy = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.ShaderMaterial({
        uniforms: this.galaxyUniforms,
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: /* glsl */`
          varying vec2 vUv; varying float vSeed;
          void main(){ vUv = uv; vSeed = ${Math.random().toFixed(3)};
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: GALAXY_FRAG,
      })
    );
    this.group.add(this.galaxy);

    // halo
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(140,160,255,0.5)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    this.haloMat = new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const halo = new THREE.Sprite(this.haloMat);
    halo.scale.set(w * 1.5, h * 1.5, 1);
    halo.position.z = -2;
    this.group.add(halo);

    // drifting sparks around the rift
    const N = 90;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * w * 1.6;
      pos[i * 3 + 1] = (Math.random() - 0.5) * h * 1.6;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sparkMat = new THREE.PointsMaterial({
      color: 0xaab8ff, size: 2.0, transparent: true, opacity: 0.75,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, sizeAttenuation: true,
      map: sparkTex(), alphaTest: 0.05,
    });
    this.sparks = new THREE.Points(pg, this.sparkMat);
    this.group.add(this.sparks);
  }

  // video elements start only when the traveler comes near (autoplay policies
  // also require muted playback — the audio layer is procedural anyway)
  ensureMedia() {
    if (this.ready) return;
    this.ready = true;
    const video = document.createElement('video');
    video.src = this.data.filename;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.autoplay = true;
    video.preload = 'auto';
    video.setAttribute('playsinline', '');
    video.crossOrigin = 'anonymous';
    this._video = video;
    const tex = new THREE.VideoTexture(video);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    this.videoMesh.material.map = tex;
    this.videoMesh.material.color.set(0xffffff);
    this.videoMesh.material.needsUpdate = true;
    video.play().catch(() => {});
  }

  setActive(active) {
    if (!this.ready) {
      if (active) this.ensureMedia();
      return;
    }
    if (active && this._video && this._video.paused) this._video.play().catch(() => {});
    if (!active && this._video && !this._video.paused) this._video.pause();
  }

  // The gate awakens when the traveler holds all Star Keys.
  setEmpowered(on) {
    this.empowered = on;
  }

  update(t, dt) {
    this.galaxyUniforms.uTime.value = t;
    const target = this.empowered ? 1 : 0;
    const g = this.galaxyUniforms.uEmpower;
    g.value += (target - g.value) * Math.min(1, dt * 0.8);
    if (this.haloMat) this.haloMat.opacity = 0.5 + g.value * 0.5;
    if (this.sparkMat) this.sparkMat.opacity = 0.75 + g.value * 0.25;
    this.sparks.rotation.z = t * (0.02 + g.value * 0.1);
    this.group.position.y += Math.sin(t * 0.24) * 0.008;
  }
}
