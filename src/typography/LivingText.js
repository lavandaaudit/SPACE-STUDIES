import * as THREE from 'three';
import { CONFIG } from '../config.js';

// Living typography: words assembled from hundreds of glowing particles that
// form out of the fog, shimmer, and disintegrate as the traveler departs.
// Effects: dissolve / liquid / warp / scatter — chosen per message.

const VERT = /* glsl */`
attribute vec3 aHome;
attribute vec3 aScatter;
attribute float aPhase;
uniform float uProgress;   // 0 hidden -> 1 assembled
uniform float uTime;
uniform float uMode;       // 0 dissolve, 1 liquid, 2 warp, 3 scatter
uniform float uPR;
varying float vA;

void main() {
  // staggered per-particle assembly
  float p = clamp(uProgress * 1.55 - aPhase * 0.55, 0.0, 1.0);
  p = p * p * (3.0 - 2.0 * p); // smoothstep

  vec3 pos = mix(aScatter, aHome, p);

  // living shimmer once assembled
  float wob = sin(uTime * 1.4 + aPhase * 12.0);
  pos.y += wob * 0.16;
  pos.x += sin(uTime * 0.9 + aPhase * 31.0) * 0.14;

  if (uMode < 0.5) {
    // dissolve: particles drift upward as progress fades
    pos.y += (1.0 - p) * (6.0 + aPhase * 14.0);
    pos.x += (1.0 - p) * sin(aPhase * 40.0) * 6.0;
  } else if (uMode < 1.5) {
    // liquid: slow melt flow
    pos.y += sin(pos.x * 0.28 + uTime * 0.8) * 0.9 * p;
    pos.x += cos(pos.y * 0.22 + uTime * 0.5) * 0.7 * p;
  } else if (uMode < 2.5) {
    // warp: spatial bend
    pos.z += sin(pos.x * 0.16 + uTime * 0.6) * 4.5;
  } else {
    // scatter: radial drift on decay
    pos += (aScatter - aHome) * (1.0 - p) * 0.6;
  }

  vA = p * (0.55 + 0.45 * sin(uTime * 2.0 + aPhase * 20.0) * 0.5 + 0.225);
  vA = clamp(vA, 0.0, 1.0);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  gl_PointSize = (1.6 + aPhase * 1.6) * uPR;
}`;

const FRAG = /* glsl */`
uniform vec3 uColor;
varying float vA;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = smoothstep(0.5, 0.12, length(c)) * vA;
  gl_FragColor = vec4(uColor, a);
}`;

export class LivingText {
  constructor(text, position, opts = {}) {
    this.text = text;
    this.position = new THREE.Vector3().fromArray(position);
    this.mode = opts.mode !== undefined ? opts.mode : Math.floor(Math.random() * 4);
    this.worldWidth = opts.width || 46;
    this.state = 'hidden'; // hidden | forming | shown | dissolving
    this.progress = 0;
    this._tmpV = new THREE.Vector3();

    const { points, width } = this._sample(text, opts.fontSize || 120);
    const N = points.length;
    const homes = new Float32Array(N * 3);
    const scatters = new Float32Array(N * 3);
    const phases = new Float32Array(N);
    const pos = new Float32Array(N * 3);
    const scale = this.worldWidth / width;
    for (let i = 0; i < N; i++) {
      const [x, y] = points[i];
      homes[i * 3] = x * scale;
      homes[i * 3 + 1] = y * scale;
      homes[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
      scatters[i * 3] = (Math.random() - 0.5) * width * scale * 0.9;
      scatters[i * 3 + 1] = (Math.random() - 0.5) * 34;
      scatters[i * 3 + 2] = (Math.random() - 0.5) * 46;
      phases[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aHome', new THREE.BufferAttribute(homes, 3));
    g.setAttribute('aScatter', new THREE.BufferAttribute(scatters, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    this.uniforms = {
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uMode: { value: this.mode },
      uColor: { value: new THREE.Color(opts.color || '#ffe9c4') },
      uPR: { value: Math.min(window.devicePixelRatio, 2) },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
      vertexShader: VERT, fragmentShader: FRAG,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.position.copy(this.position);
  }

  _sample(text, fontSize) {
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    ctx.font = `600 ${fontSize}px 'Cormorant Garamond', Georgia, serif`;
    const spacing = fontSize * 0.16;
    let w = 0;
    for (const ch of text) w += ctx.measureText(ch).width + spacing;
    c.width = Math.ceil(w) + 40;
    c.height = Math.ceil(fontSize * 1.6);
    const ctx2 = c.getContext('2d');
    ctx2.font = `600 ${fontSize}px 'Cormorant Garamond', Georgia, serif`;
    ctx2.fillStyle = '#fff';
    ctx2.textBaseline = 'middle';
    let x = 20;
    for (const ch of text) {
      ctx2.fillText(ch, x, c.height / 2);
      x += ctx2.measureText(ch).width + spacing;
    }
    const data = ctx2.getImageData(0, 0, c.width, c.height).data;
    const pts = [];
    const step = 2;
    for (let y = 0; y < c.height; y += step) {
      for (let px = 0; px < c.width; px += step) {
        if (data[(y * c.width + px) * 4 + 3] > 110) {
          pts.push([px - c.width / 2, -(y - c.height / 2)]);
        }
      }
    }
    // cap particle budget
    const max = 2600;
    if (pts.length > max) {
      const thin = [];
      const stride = Math.ceil(pts.length / max);
      for (let i = 0; i < pts.length; i += stride) thin.push(pts[i]);
      return { points: thin, width: c.width };
    }
    return { points: pts, width: c.width };
  }

  update(dt, t, camera) {
    this.uniforms.uTime.value = t;
    const d = camera.position.distanceTo(this.position);
    const cfg = CONFIG.livingText;
    if (this.state === 'hidden' || this.state === 'dissolving') {
      if (d < cfg.formDistance) {
        this.state = 'forming';
      }
    }
    if (this.state === 'forming') {
      this.progress = Math.min(1, this.progress + dt / cfg.formDuration);
      if (d > cfg.dissolveDistance) this.state = 'dissolving';
      if (this.progress >= 1 && d < cfg.formDistance * 0.9) this.state = 'shown';
    } else if (this.state === 'shown') {
      if (d > cfg.dissolveDistance) this.state = 'dissolving';
    } else if (this.state === 'dissolving') {
      this.progress = Math.max(0, this.progress - dt / cfg.dissolveDuration);
      if (d < cfg.formDistance) this.state = 'forming';
      else if (this.progress <= 0) this.state = 'hidden';
    }
    this.uniforms.uProgress.value = this.progress;

    // billboard toward the camera (readable from every approach)
    this._tmpV.copy(camera.position).sub(this.position);
    this.points.quaternion.copy(camera.quaternion);
  }
}
