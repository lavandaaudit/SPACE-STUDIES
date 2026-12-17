import * as THREE from 'three';
import { CONFIG } from '../config.js';

// Inspection mode: the camera glides in front of the artwork, the DOM panel
// shows metadata, wheel zooms deeper, E / ESC / close returns to flight.

const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);

function easeInOut(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export class PaintingInspector {
  constructor(camera, manager, hud) {
    this.camera = camera;
    this.manager = manager;
    this.hud = hud;
    this.active = false;
    this.item = null;
    this.mode = 'closed'; // closed | entering | open | leaving
    this.f = 0;           // 0 = free pose, 1 = fit pose
    this.zoom = 1;
    this.zoomSmooth = 1;
    this.saved = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    this.desired = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
    this.fitDist = 10;
    this.normal = new THREE.Vector3();
    this.el = {
      root: document.getElementById('inspector'),
      title: document.getElementById('insp-title'),
      meta: document.getElementById('insp-meta'),
      desc: document.getElementById('insp-desc'),
      img: document.getElementById('insp-img'),
      counter: document.getElementById('insp-counter'),
      close: document.getElementById('insp-close'),
      prev: document.getElementById('insp-prev'),
      next: document.getElementById('insp-next'),
    };
    this.el.close.addEventListener('click', () => this.close());
    this.el.prev.addEventListener('click', () => this.step(-1));
    this.el.next.addEventListener('click', () => this.step(1));
    this.onModeChange = null; // (open|closed)
  }

  _computeFit(item) {
    const obj = item.obj;
    const d = item.data;
    const w = d.scale ? d.scale[0] : 40;
    const h = d.scale ? d.scale[1] : 24;
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = this.camera.aspect;
    const dh = (h / 2) / Math.tan(fov / 2) * 1.42;
    const dw = (w / 2) / (Math.tan(fov / 2) * aspect) * 1.38;
    let dist = Math.max(3.6, Math.min(70, Math.max(dh, dw)));
    if (item.kind === 'rift') dist *= 1.9; // the tear is best seen from a distance
    return dist;
  }

  open(item, instant = false) {
    if (!item) return;
    if (!this.active) {
      this.saved.pos.copy(this.camera.position);
      this.saved.quat.copy(this.camera.quaternion);
    }
    this.item = item;
    this.active = true;
    this.zoom = 1;
    this.fitDist = this._computeFit(item);
    this.normal = new THREE.Vector3(0, 0, 1).applyQuaternion(item.obj.quaternion);

    // hide the glow while inspecting (clean view)
    if (item.kind === 'painting') item.painting.setHighlight(0);

    const center = item.obj.position;
    this.desired.pos.copy(center).addScaledVector(this.normal, this.fitDist);
    _m.lookAt(this.desired.pos, center, _up);
    this.desired.quat.setFromRotationMatrix(_m);

    const d = item.data;
    this.el.title.textContent = d.title;
    this.el.meta.textContent = `${d.medium || ''} · ${d.year || ''}`.toUpperCase();
    this.el.desc.textContent = d.description || '';
    // hologram memories reveal their painting alongside the words
    if (this.el.img) {
      if (d.image) {
        this.el.img.src = d.image;
        this.el.img.style.display = 'block';
      } else {
        this.el.img.removeAttribute('src');
        this.el.img.style.display = 'none';
      }
    }
    this.el.counter.textContent = `${this.manager.indexOf(item) + 1} / ${this.manager.all.length}`;
    this.el.root.classList.remove('hidden');

    if (instant) { this.f = 1; this.mode = 'open'; }
    else { this.mode = 'entering'; this.f = 0; }
    if (this.onModeChange) this.onModeChange(true);
  }

  close() {
    if (!this.active) return;
    this.mode = 'leaving';
    this.el.root.classList.add('hidden');
    if (this.onModeChange) this.onModeChange(false);
  }

  step(dir) {
    const i = this.manager.indexOf(this.item);
    const next = this.manager.at(i + dir);
    this.open(next, false);
  }

  wheel(deltaY) {
    if (!this.active) return;
    const step = deltaY > 0 ? 1.12 : 1 / 1.12;
    this.zoom = THREE.MathUtils.clamp(this.zoom * step,
      CONFIG.inspector.minZoomFactor, CONFIG.inspector.maxZoomFactor);
  }

  // slight lateral drift while zoomed (mouse move pans when cursor locked)
  pan(nx, ny) {
    if (!this.active || this.mode !== 'open') return;
    const off = this.normal.clone().multiplyScalar(0);
    const right = new THREE.Vector3().crossVectors(this.normal, _up).normalize();
    const upv = new THREE.Vector3().crossVectors(right, this.normal).normalize();
    this.desired.pos.copy(this.item.obj.position)
      .addScaledVector(this.normal, this.fitDist * this.zoom)
      .addScaledVector(right, nx * this.fitDist * 0.18)
      .addScaledVector(upv, -ny * this.fitDist * 0.18);
  }

  update(dt) {
    if (!this.active) return;
    this.zoomSmooth += (this.zoom - this.zoomSmooth) * (1 - Math.exp(-6 * dt));

    if (this.mode === 'entering') {
      this.f += dt / CONFIG.inspector.tweenDuration;
      if (this.f >= 1) { this.f = 1; this.mode = 'open'; }
    } else if (this.mode === 'leaving') {
      this.f -= dt / (CONFIG.inspector.tweenDuration * 0.75);
      if (this.f <= 0) {
        this.f = 0;
        this.mode = 'closed';
        this.active = false;
        this.item = null;
        return;
      }
    }

    // keep desired pose fresh (works for both entering & open)
    if (this.item) {
      if (this.mode !== 'leaving') {
        const center = this.item.obj.position;
        this.desired.pos.copy(center).addScaledVector(this.normal, this.fitDist * this.zoomSmooth);
        _m.lookAt(this.desired.pos, center, _up);
        this.desired.quat.setFromRotationMatrix(_m);
      }
      const e = easeInOut(THREE.MathUtils.clamp(this.f, 0, 1));
      _q.copy(this.saved.quat).slerp(this.desired.quat, e);
      this.camera.quaternion.copy(_q);
      this.camera.position.lerpVectors(this.saved.pos, this.desired.pos, e);
    }
  }
}
