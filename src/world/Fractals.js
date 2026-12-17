import * as THREE from 'three';

// FRACTALS — glowing Julia-set holograms floating in space, each endlessly
// morphing through its own complex plane. Pure shader mathematics.

const JULIA_FRAG = /* glsl */`
uniform float uTime;
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uSeed;
varying vec2 vUv;

vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }

void main() {
  vec2 p = (vUv - 0.5) * 2.6;
  p.x *= 1.0; // square canvas kept by geometry aspect
  // the seed point wanders around a Lissajous path on the unit circle
  float w = uTime * 0.13 + uSeed * 6.2831;
  vec2 c = vec2(0.7885 * cos(w * 0.9), 0.7885 * sin(w * 1.3)) * (0.82 + 0.18 * sin(uTime * 0.07 + uSeed * 3.0));

  vec2 z = p;
  float m = 0.0;
  const int ITER = 28;
  for (int i = 0; i < ITER; i++) {
    z = cmul(z, z) + c;
    if (dot(z, z) > 8.0) { m = float(i) / float(ITER); break; }
    m = float(ITER) / float(ITER);
  }
  // smooth escape glow
  float glow = pow(m, 0.55);
  float edge = smoothstep(1.35, 0.4, length(vUv - 0.5) * 2.0);
  vec3 col = mix(uColA, uColB, glow) * glow * 1.35 + vec3(0.9, 0.95, 1.0) * pow(m, 6.0) * 0.6;
  float a = glow * edge * 0.85;
  gl_FragColor = vec4(col, a);
}`;

const JULIA_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export class Fractals {
  constructor(parent, spots) {
    this.items = [];
    const COLS = [
      ['#2fe0a8', '#0a5c52'],
      ['#d26df0', '#5c1e8a'],
      ['#9fc6ff', '#3a5a9a'],
      ['#f0a24a', '#7a2e0a'],
      ['#e6ecf5', '#8fa4c2'],
    ];
    spots.forEach((s, i) => {
      const [colA, colB] = COLS[i % COLS.length];
      const uniforms = {
        uTime: { value: Math.random() * 40 },
        uColA: { value: new THREE.Color(colA) },
        uColB: { value: new THREE.Color(colB) },
        uSeed: { value: Math.random() },
      };
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(s.size, s.size),
        new THREE.ShaderMaterial({
          uniforms,
          vertexShader: JULIA_VERT, fragmentShader: JULIA_FRAG,
          transparent: true, depthWrite: false, fog: false,
          blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        })
      );
      m.position.fromArray(s.position);
      m.rotation.set(s.rotation?.[0] ?? 0, s.rotation?.[1] ?? 0, s.rotation?.[2] ?? 0);
      parent.add(m);
      this.items.push({ mesh: m, uniforms, spin: (i % 2 ? 1 : -1) * (0.02 + Math.random() * 0.02) });
    });
  }

  update(t, dt) {
    for (const it of this.items) {
      it.uniforms.uTime.value = t;
      it.mesh.rotation.z += dt * it.spin * 0.2;
    }
  }
}
