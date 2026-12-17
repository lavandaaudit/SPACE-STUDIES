import * as THREE from 'three';

// THE WAYFINDER'S KEYS — the interactive story. The traveler awakens in an
// alien galaxy. Six Star Keys sleep inside six paintings, one per world.
// Inspect them to claim the keys; when all six glow, the Torn Galaxy becomes
// a gate — fly into it to jump to the next universe, and the search begins again.

export class Quest {
  constructor(manager, hud) {
    this.manager = manager;
    this.hud = hud;
    this.keys = new Set();
    this.empowered = false;
    this.jumps = 0;
    this.total = 0;
    this.onJump = null;       // (galaxyIndex) => void — main performs the warp
    this.onEmpower = null;    // () => void
    for (const item of manager.items) {
      if (item.kind === 'painting' && item.data.starKey) this.total++;
    }
    this._nearRift = null;
    this._introDone = false;
    this._galaxyN = 1;
  }

  // first arrival in the world
  begin() {
    if (this._introDone) return;
    this._introDone = true;
    this.hud.setQuest(this.keys.size, this.total);
    this.hud.setGalaxy(this._galaxyN);
    setTimeout(() => this.hud.toast('YOU ARE A TRAVELER IN AN ALIEN GALAXY — SIX STAR KEYS CAN OPEN THE WAY HOME', 6500), 1600);
  }

  onInspect(item) {
    if (item.kind !== 'painting' || !item.data.starKey) return false;
    if (this.keys.has(item.data.id)) {
      this.hud.toast('THIS WORLD HAS ALREADY YIELDED ITS STAR KEY', 4200);
      return true;
    }
    this.keys.add(item.data.id);
    const n = this.keys.size;
    this.hud.setQuest(n, this.total);
    this.hud.questFlash();
    if (n >= this.total) this._finale();
    else {
      this.hud.toast(`STAR KEY CLAIMED — ${n} OF ${this.total} KEYS GLOW`, 5200);
    }
    return true;
  }

  hasKey(id) { return this.keys.has(id); }

  _finale() {
    this.empowered = true;
    this.hud.toast('ALL SIX KEYS GLOW AS ONE — THE TORN GALAXY IS BECOMING A GATE', 7000);
    setTimeout(() => this.hud.toast('FLY INTO THE TORN GALAXY. STEP BETWEEN UNIVERSES.', 8000), 7600);
    if (this.onEmpower) this.onEmpower();
  }

  // called every frame; only the awakened gate (Torn Galaxy) swallows the traveler
  update(camera) {
    if (!this.empowered || this._warping) return;
    for (const item of this.manager.items) {
      if (item.kind !== 'rift' || item.data.id !== 'rift-galaxy') continue;
      const d = camera.position.distanceTo(item.obj.position);
      if (d < 42) {
        this._warping = true;
        this._nearRift = item;
        this._jump();
        break;
      }
    }
  }

  _jump() {
    this.jumps++;
    this._galaxyN++;
    if (this.onJump) this.onJump(this._galaxyN, this._nearRift);
    // the search begins anew in the next universe
    this.keys.clear();
    this.empowered = false;
    this.hud.setQuest(0, this.total);
    this.hud.setGalaxy(this._galaxyN);
    setTimeout(() => {
      this._warping = false;
      this.hud.toast(`GALAXY ${romanize(this._galaxyN)} — THE KEYS ARE SCATTERED AGAIN. THE SEARCH CONTINUES.`, 9000);
    }, 4200);
  }
}

function romanize(n) {
  const map = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}
