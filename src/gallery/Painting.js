import * as THREE from 'three';
import { CONFIG } from '../config.js';

// One artwork: framed canvas (oil photo or living video), floating in space.

function placeholderTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, '#191310');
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
  g.addColorStop(0, 'rgba(255,235,205,0.85)');
  g.addColorStop(0.4, 'rgba(255,215,160,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const GOLD = () => new THREE.MeshPhongMaterial({
  color: 0xb98f3e, specular: 0xffe9b0, shininess: 78,
  emissive: 0x2a1c06, emissiveIntensity: 0.3,
});
const DARK = () => new THREE.MeshStandardMaterial({
  color: 0x16110c, roughness: 0.62, metalness: 0.3,
  emissive: 0x000000, emissiveIntensity: 0,
});

export class Painting {
  constructor(data, renderer, accentColor = '#f0a24a') {
    this.data = data;
    this.id = data.id;
    this.type = data.type; // 'image' | 'video'
    this.title = data.title;
    this.loaded = false;
    this.highlight = 0;
    this.targetHighlight = 0;

    const [w, h] = data.scale;
    this.width = w; this.height = h;

    this.group = new THREE.Group();
    this.group.position.fromArray(data.position);
    this.group.rotation.set(data.rotation[0], data.rotation[1], data.rotation[2]);

    const placeholder = placeholderTexture();
    this.canvasMat = new THREE.MeshBasicMaterial({ map: placeholder, toneMapped: false });
    this.canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.canvasMat);
    this.group.add(this.canvasMesh);

    this._buildFrame(w, h, data.frame);

    // halo behind the frame, lights up on approach
    this.glowMat = new THREE.SpriteMaterial({
      map: glowSprite(), color: accentColor, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    this.glow = new THREE.Sprite(this.glowMat);
    this.glow.scale.set(w * 1.7, h * 1.7, 1);
    this.glow.position.z = -1.1;
    this.group.add(this.glow);

    this._video = null;
    this._maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  }

  _buildFrame(w, h, style) {
    if (style === 'none') {
      // gallery-wrap slab: art on front, dark painted sides
      const side = DARK();
      const mats = [side, side.clone(), side.clone(), side.clone(), this.canvasMat, side.clone()];
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.34), mats);
      this.canvasMesh.visible = false;
      this.group.add(slab);
      this.slab = slab;
      this.frameMats = [side];
      return;
    }
    const t = style === 'ornate' ? 0.62 : 0.3;
    const d = style === 'ornate' ? 0.52 : 0.34;
    const mat = style === 'ornate' ? GOLD() : DARK();
    this.frameMats = [mat];

    const mk = (bw, bh, x, y) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, d), mat);
      m.position.set(x, y, 0);
      this.group.add(m);
    };
    mk(w + t * 2, t, 0, h / 2 + t / 2);            // top
    mk(w + t * 2, t, 0, -h / 2 - t / 2);           // bottom
    mk(t, h, -w / 2 - t / 2, 0);                   // left
    mk(t, h, w / 2 + t / 2, 0);                    // right

    if (style === 'ornate') {
      const corners = [
        [-w / 2 - t / 2, h / 2 + t / 2], [w / 2 + t / 2, h / 2 + t / 2],
        [-w / 2 - t / 2, -h / 2 - t / 2], [w / 2 + t / 2, -h / 2 - t / 2],
      ];
      for (const [x, y] of corners) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(t * 0.72, 10, 8), mat);
        s.position.set(x, y, 0.05);
        this.group.add(s);
      }
      // inner gold liner
      const liner = new THREE.Mesh(
        new THREE.PlaneGeometry(w + 0.28, h + 0.28),
        new THREE.MeshBasicMaterial({ color: 0x1a1208 })
      );
      liner.position.z = -0.05;
      this.group.add(liner);
    }
  }

  ensureLoaded(renderer) {
    if (this.loaded || this._loading) return;
    this._loading = true;
    if (this.type === 'image') {
      const loader = new THREE.TextureLoader();
      loader.load(this.data.filename, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, this._maxAniso);
        if (this.slab) {
          // swap slab front material
          const mats = this.slab.material;
          const front = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
          this.canvasMat.dispose();
          this.canvasMat = front;
          mats[4] = front;
          this.slab.material = mats.slice();
        } else {
          this.canvasMat.map = tex;
          this.canvasMat.needsUpdate = true;
        }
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
      if (this.slab) {
        const mats = this.slab.material;
        this.canvasMat.dispose();
        this.canvasMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
        mats[4] = this.canvasMat;
        this.slab.material = mats.slice();
      } else {
        this.canvasMat.map = tex;
        this.canvasMat.needsUpdate = true;
      }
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

  update(dt, palette) {
    // smooth highlight
    const k = 1 - Math.exp(-6 * dt);
    this.highlight += (this.targetHighlight - this.highlight) * k;
    const h = this.highlight;
    for (const m of this.frameMats) {
      m.emissiveIntensity = h * 0.9;
      if (m.emissive) m.emissive.copy(palette.accent);
    }
    this.glowMat.color.copy(palette.accent);
    this.glowMat.opacity = h * 0.5;
  }

  get frontNormal() {
    return new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
  }
}
