import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { Painting } from './Painting.js';
import { Rift } from '../world/Rift.js';

// Builds every artwork from data/collection.json, keeps them loaded lazily,
// tracks the nearest interactable and drives proximity highlights.
// Also hosts external interactables (hologram cells of the Cosmic Web).

export class PaintingManager {
  constructor(scene, collection, renderer) {
    this.renderer = renderer;
    this.scene = scene;
    const palettes = collection.zones.map(z => z.palette);
    collection.artworks.forEach((a, i) => { a._fx = (i * 5 + Math.floor(i / 6)) % 6; });
    this.paintings = collection.artworks.map(a => new Painting(a, renderer, palettes[a.zone ?? 0]));
    this.rifts = collection.rifts.map(r => new Rift(r, renderer));
    for (const p of this.paintings) scene.add(p.group);
    for (const r of this.rifts) scene.add(r.group);

    // interactables = paintings + rifts + holo cells (unified interface)
    this.items = [
      ...this.paintings.map(p => ({ kind: 'painting', painting: p, data: p.data, obj: p.group })),
      ...this.rifts.map(r => ({ kind: 'rift', rift: r, data: r.data, obj: r.group })),
    ];
    this.external = [];
    this.current = null;
    this.cfg = CONFIG.paintings;
    this._dir = new THREE.Vector3();
    this._to = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
  }

  get all() { return this.items; }

  // hologram cells (or any future interactables) join the pool
  registerExternal(list) {
    this.external = list;
    for (const ex of list) this.scene.add(ex.obj);
    this.items = [
      ...this.paintings.map(p => ({ kind: 'painting', painting: p, data: p.data, obj: p.group })),
      ...this.rifts.map(r => ({ kind: 'rift', rift: r, data: r.data, obj: r.group })),
      ...this.external,
    ];
  }

  // index used by inspector prev/next
  indexOf(item) { return this.items.indexOf(item); }
  at(i) { return this.items[(i + this.items.length) % this.items.length]; }

  _interactRadius(item) {
    if (item.kind === 'rift') return 46;
    if (item.kind === 'holo') return 26;
    const s = item.data.scale || [16, 12];
    return this.cfg.interactDistance + Math.max(s[0], s[1]) * 0.32;
  }

  update(camera, dt, palette) {
    const camPos = camera.position;
    camera.getWorldDirection(this._fwd);

    let best = null;
    let bestScore = Infinity;
    const videoCandidates = [];

    for (const item of this.items) {
      const obj = item.obj;
      const d = obj.position.distanceTo(camPos);
      const cfg = this.cfg;

      if (item.kind === 'painting') {
        const p = item.painting;
        if (d < cfg.loadDistance) p.ensureLoaded(this.renderer);
        if (p.type === 'video' && p._video) {
          const playDist = 85 + Math.max(p.width, p.height) * 1.7;
          videoCandidates.push({ p, d, playDist });
        }
        // highlight by proximity (works even slightly behind)
        const hl = d < cfg.highlightDistance * 1.6 ? 1 - d / (cfg.highlightDistance * 1.6) : 0;
        p.setHighlight(item === this.inspected ? 0 : hl);
        p.update(dt, this._time || 0, palette, d);
      } else if (item.kind === 'rift') {
        item.rift.setActive(d < 300);
        item.rift.update(this._time || 0, dt);
      } else if (item.kind === 'holo') {
        item.holo.setProximity(d);
        item.holo.update(this._time || 0, dt);
        if (item.holo.video && d < 200) videoCandidates.push({ p: item.holo, d, playDist: 190, isHolo: true });
      }

      // interaction candidate: close, in front of camera, facing us
      this._to.subVectors(obj.position, camPos).normalize();
      const facing = this._to.dot(this._fwd);
      const interactable = d < this._interactRadius(item);
      if (interactable && facing > 0.5) {
        if (d < bestScore) { bestScore = d; best = item; }
      }
    }

    // play only the nearest few videos — keeps bandwidth and GPU upload sane
    if (videoCandidates.length) {
      videoCandidates.sort((a, b) => a.d - b.d);
      videoCandidates.forEach((v, i) => {
        const active = i < 4 && v.d < (v.playDist || this.cfg.videoPlayDistance);
        if (v.isHolo) v.p.setActiveVideo(active);
        else v.p.setActiveVideo(active);
      });
    }

    this.current = best;
  }

  setTime(t) { this._time = t; }
}
