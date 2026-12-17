import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { Painting } from './Painting.js';
import { Rift } from '../world/Rift.js';

// Builds every artwork from data/collection.json, keeps them loaded lazily,
// tracks the nearest interactable and drives proximity highlights.

export class PaintingManager {
  constructor(scene, collection, renderer) {
    this.renderer = renderer;
    this.paintings = collection.artworks.map(a => new Painting(a, renderer));
    this.rifts = collection.rifts.map(r => new Rift(r, renderer));
    for (const p of this.paintings) scene.add(p.group);
    for (const r of this.rifts) scene.add(r.group);

    // interactables = paintings + rifts (unified interface)
    this.items = [
      ...this.paintings.map(p => ({ kind: 'painting', painting: p, data: p.data, obj: p.group })),
      ...this.rifts.map(r => ({ kind: 'rift', rift: r, data: r.data, obj: r.group })),
    ];
    this.current = null;
    this.cfg = CONFIG.paintings;
    this._dir = new THREE.Vector3();
    this._to = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
  }

  get all() { return this.items; }

  // index used by inspector prev/next
  indexOf(item) { return this.items.indexOf(item); }
  at(i) { return this.items[(i + this.items.length) % this.items.length]; }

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

      // lazy loading
      if (item.kind === 'painting') {
        const p = item.painting;
        if (d < cfg.loadDistance) p.ensureLoaded(this.renderer);
        if (p.type === 'video' && p._video) {
          videoCandidates.push({ p, d });
        }
        // highlight by proximity (works even slightly behind)
        const hl = d < cfg.highlightDistance ? 1 - d / cfg.highlightDistance : 0;
        p.setHighlight(item === this.inspected ? 0 : hl);
        p.update(dt, palette);
      } else {
        item.rift.setActive(d < 150);
        item.rift.update(this._time || 0, dt);
      }

      // interaction candidate: close, in front of camera, painting facing us
      this._to.subVectors(obj.position, camPos).normalize();
      const facing = this._to.dot(this._fwd);
      const interactable = d < (item.kind === 'rift' ? 40 : cfg.interactDistance + 4);
      if (interactable && facing > 0.55) {
        // prefer closest
        if (d < bestScore) { bestScore = d; best = item; }
      }
    }

    // play only the nearest few videos — keeps bandwidth and GPU upload sane
    if (videoCandidates.length) {
      videoCandidates.sort((a, b) => a.d - b.d);
      videoCandidates.forEach((v, i) => {
        v.p.setActiveVideo(i < 3 && v.d < this.cfg.videoPlayDistance * 1.6);
      });
    }

    this.current = best;
  }

  setTime(t) { this._time = t; }
}
