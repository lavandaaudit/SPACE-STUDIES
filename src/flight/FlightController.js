import * as THREE from 'three';
import { CONFIG } from '../config.js';

// Free-flight: WASD + mouse look with inertia, space/shift vertical, wheel
// speed, touch joystick + look drag. The visitor IS the camera.

export class FlightController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.dom = domElement;
    this.mode = 'menu'; // menu | flight | inspect | autopilot | intro
    this.velocity = new THREE.Vector3();
    this.speedMult = 1;
    this.keys = new Set();
    this.yaw = 0;
    this.pitch = 0;
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.onSpeedChange = null;
    this.onLockLost = null;
    this.onInteract = null;
    this.onEscape = null;
    this.onAnyInput = null;
    this.onTourEnd = null;
    this.onAutopilotKey = null;
    this.enabled = false;
    this._tour = null;
    this._tourExitTo = 'menu';
    this._tourTap = null;

    this._touch = {
      joystick: null,
      look: null,
      up: false, down: false,
    };
    this._hasTouch = matchMedia('(pointer: coarse)').matches;

    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.code;
      // pure cinema: during the tour the traveler only watches and listens —
      // no key steers anything; ESC / G leave the autopilot
      if (this.mode === 'tour') {
        if ((k === 'Escape' || k === 'KeyG') && this._tour) this.stopTour();
        return;
      }
      this.keys.add(k);
      if (k === 'KeyE' && this.onInteract) this.onInteract();
      if (k === 'Escape' && this.onEscape) this.onEscape();
      if (k === 'KeyM' && this.onToggleSound) this.onToggleSound();
      if (k === 'KeyG' && this.onAutopilotKey) this.onAutopilotKey();
      if (k === 'Space') e.preventDefault();
      if (this.onAnyInput) this.onAnyInput();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    document.addEventListener('mousemove', (e) => {
      if (this.mode !== 'flight' || !document.pointerLockElement) return;
      const s = CONFIG.flight.lookSpeed;
      this.yaw -= e.movementX * s;
      this.pitch -= e.movementY * s;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -CONFIG.flight.pitchLimit, CONFIG.flight.pitchLimit);
    });

    document.addEventListener('wheel', (e) => {
      if (this.mode !== 'flight') return;
      const step = e.deltaY > 0 ? 1 / CONFIG.flight.speedStep : CONFIG.flight.speedStep;
      this.speedMult = THREE.MathUtils.clamp(this.speedMult * step, CONFIG.flight.minMult, CONFIG.flight.maxMult);
      if (this.onSpeedChange) this.onSpeedChange(this.speedMult);
    }, { passive: true });

    // pointer lock management
    this.dom.addEventListener('click', () => {
      if (this.mode === 'flight' && !document.pointerLockElement) {
        try {
          const p = this.dom.requestPointerLock();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (e) { /* browser cooldown — user can click again */ }
      }
    });
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement) { this._hadLock = true; return; }
      // ESC in-flight -> pause to menu — but only if the lock was really
      // held before (headless / emulated browsers never gain it)
      if (this.mode === 'flight' && !this._hasTouch && this._hadLock) {
        this._hadLock = false;
        if (this.onLockLost) this.onLockLost();
      }
    });
    document.addEventListener('pointerlockerror', () => {
      // browser cooldown after ESC — ask the traveler to click
      if (this.mode === 'flight' && this.onLockError) this.onLockError();
    });

    // -------- touch --------
    if (this._hasTouch) {
      const joy = document.getElementById('joystick');
      const stick = document.getElementById('joy-stick');
      joy.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (this.mode === 'tour') return; // autopilot: nothing to control
        const t = e.changedTouches[0];
        this._touch.joystick = { id: t.identifier, cx: t.clientX, cy: t.clientY };
      }, { passive: false });
      joy.addEventListener('touchmove', (e) => {
        e.preventDefault();
        if (!this._touch.joystick) return;
        const t = Array.from(e.changedTouches).find(x => x.identifier === this._touch.joystick.id);
        if (!t) return;
        const dx = THREE.MathUtils.clamp((t.clientX - this._touch.joystick.cx) / 48, -1, 1);
        const dy = THREE.MathUtils.clamp((t.clientY - this._touch.joystick.cy) / 48, -1, 1);
        stick.style.transform = `translate(calc(-50% + ${dx * 34}px), calc(-50% + ${dy * 34}px))`;
        this._touch.joystick.dx = dx;
        this._touch.joystick.dy = dy;
      }, { passive: false });
      const joyEnd = (e) => {
        if (!this._touch.joystick) return;
        const t = Array.from(e.changedTouches).find(x => x.identifier === this._touch.joystick.id);
        if (!t) return;
        stick.style.transform = 'translate(-50%, -50%)';
        this._touch.joystick = null;
      };
      joy.addEventListener('touchend', joyEnd);
      joy.addEventListener('touchcancel', joyEnd);

      // look drag on the rest of the screen; during the tour a short tap
      // (no drag) is the only gesture — it brings the menu back
      this.dom.addEventListener('touchstart', (e) => {
        if (this.mode === 'tour') {
          const t0 = e.changedTouches[0];
          this._tourTap = { id: t0.identifier, x: t0.clientX, y: t0.clientY, t0: performance.now(), moved: false };
          return;
        }
        const t = e.changedTouches[0];
        this._touch.look = { id: t.identifier, x: t.clientX, y: t.clientY };
      }, { passive: true });
      this.dom.addEventListener('touchmove', (e) => {
        if (this._tourTap) {
          const tt = Array.from(e.changedTouches).find(x => x.identifier === this._tourTap.id);
          if (tt && (Math.abs(tt.clientX - this._tourTap.x) > 14 || Math.abs(tt.clientY - this._tourTap.y) > 14)) {
            this._tourTap.moved = true;
          }
          return;
        }
        if (!this._touch.look) return;
        const t = Array.from(e.changedTouches).find(x => x.identifier === this._touch.look.id);
        if (!t) return;
        const dx = t.clientX - this._touch.look.x;
        const dy = t.clientY - this._touch.look.y;
        this._touch.look.x = t.clientX;
        this._touch.look.y = t.clientY;
        const s = CONFIG.flight.lookSpeed * 2.2;
        this.yaw -= dx * s;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * s,
          -CONFIG.flight.pitchLimit, CONFIG.flight.pitchLimit);
      }, { passive: true });
      this.dom.addEventListener('touchend', (e) => {
        if (this._tourTap && Array.from(e.changedTouches).some(x => x.identifier === this._tourTap.id)) {
          const tap = this._tourTap;
          this._tourTap = null;
          if (!tap.moved && performance.now() - tap.t0 < 500 && this.mode === 'tour' && this._tour) {
            this.stopTour();
          }
          return;
        }
        if (this._touch.look && Array.from(e.changedTouches).some(x => x.identifier === this._touch.look.id)) {
          this._touch.look = null;
        }
      });

      const bindHold = (id, key) => {
        const el = document.getElementById(id);
        el.addEventListener('touchstart', (e) => { e.preventDefault(); this._touch[key] = true; }, { passive: false });
        el.addEventListener('touchend', () => { this._touch[key] = false; });
        el.addEventListener('touchcancel', () => { this._touch[key] = false; });
      };
      bindHold('t-up', 'up');
      bindHold('t-down', 'down');
      document.getElementById('t-e').addEventListener('click', () => {
        if (this.onInteract) this.onInteract();
      });
    }
  }

  setMode(mode) {
    this.mode = mode;
    this.enabled = mode === 'flight';
    if (mode === 'flight') {
      this._hadLock = false;
      if (!this._hasTouch) {
        try {
          const p = this.dom.requestPointerLock();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (e) { /* cooldown handled by pointerlockerror toast */ }
      }
    }
    if (mode !== 'flight' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    const touchUI = document.getElementById('touch-ui');
    if (touchUI) touchUI.classList.toggle('hidden', !(mode === 'flight' && this._hasTouch));
  }

  // current camera orientation (yaw/pitch), with optional glide
  update(dt, inputEnabled = true) {
    if (this.mode === 'tour' && this._tour) {
      this._updateTour(dt);
      return;
    }
    const v = this.velocity;
    const cfg = CONFIG.flight;
    const k = this.keys;

    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    this.camera.getWorldDirection(forward);
    right.crossVectors(forward, up).normalize();
    const worldUp = up.clone();
    const worldDown = up.clone().negate();

    const accel = new THREE.Vector3();
    if (inputEnabled) {
      let f = 0, r = 0;
      if (k.has('KeyW')) f += 1;
      if (k.has('KeyS')) f -= 1;
      if (k.has('KeyD')) r += 1;
      if (k.has('KeyA')) r -= 1;
      if (this._touch.joystick) { f += -this._touch.joystick.dy || 0; r += this._touch.joystick.dx || 0; }

      accel.addScaledVector(forward, f)
        .addScaledVector(right, r);
      if (k.has('Space') || this._touch.up) accel.addScaledVector(worldUp, 0.9);
      if (k.has('ShiftLeft') || k.has('ShiftRight') || this._touch.down) accel.addScaledVector(worldDown, 0.9);
      if (accel.lengthSq() > 0) accel.normalize().multiplyScalar(cfg.accel);
    } else if (this.mode === 'menu' || this.mode === 'intro') {
      // slow dreamlike drift while the menu floats in space
      accel.addScaledVector(forward, cfg.spawnGlide * 0.24);
    }

    v.addScaledVector(accel, dt);
    // damping / inertia
    const damp = Math.exp(-cfg.damping * dt);
    v.multiplyScalar(damp);
    const maxSpeed = cfg.baseSpeed * this.speedMult;
    if (v.length() > maxSpeed) v.setLength(maxSpeed);

    this.camera.position.addScaledVector(v, dt);

    // apply look (only in self-controlled modes; autopilot/inspect own the camera)
    if (this.mode === 'flight' || this.mode === 'menu' || this.mode === 'intro') {
      this._euler.set(this.pitch, this.yaw, 0);
      this.camera.quaternion.setFromEuler(this._euler);
    }
  }

  syncFromCamera() {
    // derive yaw/pitch from current camera orientation
    this._euler.setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.yaw = this._euler.y;
    this.pitch = this._euler.x;
    this.velocity.set(0, 0, 0);
  }

  // autopilot: smooth flight to a painting, then call done
  autopilotTo(targetPose, duration, onDone, onUpdate) {
    this.mode = 'autopilot';
    this.enabled = false;
    const from = this.camera.position.clone();
    const fromQ = this.camera.quaternion.clone();
    const to = targetPose.pos.clone();
    const toQ = targetPose.quat.clone();
    // control point: lift midway for a soaring approach
    const mid = from.clone().lerp(to, 0.5);
    mid.y += Math.min(40, from.distanceTo(to) * 0.22);
    const t0 = performance.now();
    const tick = () => {
      if (this.mode !== 'autopilot') return; // cancelled
      let u = (performance.now() - t0) / (duration * 1000);
      u = Math.min(1, u);
      const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      // quadratic bezier
      const a = from.clone().lerp(mid, e);
      const b = mid.clone().lerp(to, e);
      this.camera.position.copy(a.lerp(b, e));
      _qTmp.copy(fromQ).slerp(toQ, e);
      this.camera.quaternion.copy(_qTmp);
      if (onUpdate) onUpdate(e);
      if (u >= 1) {
        this.velocity.set(0, 0, 0);
        onDone && onDone();
      } else {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  }

  cancelAutopilot() { this.mode = 'flight'; }

  /* ---------------- ambient autopilot (the tour) ----------------
     Pure cinema: the traveler sits back, watches and listens — the
     interface is fully hidden and no input steers the camera. Only
     ESC / G (keyboard) or a short tap (touch) leaves the tour. */
  startTour(curve, speed = 9, exitTo = 'menu') {
    this._tour = {
      curve,
      len: curve.getLength(),
      t: Math.random() * curve.getLength() * 0.12,
      speed,
    };
    this._tourExitTo = exitTo; // where a tap / ESC / G returns to: 'menu' | 'flight'
    this.mode = 'tour';
    this.enabled = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const touchUI = document.getElementById('touch-ui');
    if (touchUI) touchUI.classList.add('hidden');
  }

  stopTour() {
    this._tour = null;
    this.velocity.set(0, 0, 0);
    this.setMode('flight');
    this.syncFromCamera();
    if (this.onTourEnd) this.onTourEnd();
  }

  _updateTour(dt) {
    const tour = this._tour;
    tour.t += tour.speed * dt;
    const tt = ((tour.t / tour.len) % 1 + 1) % 1;
    const p = tour.curve.getPointAt(tt);
    // gentle vertical breathing so the drift feels alive
    p.y += Math.sin(performance.now() * 0.00033) * 7;
    this.camera.position.lerp(p, 1 - Math.exp(-2.5 * dt));
    const ahead = tour.curve.getPointAt((tt + 0.007) % 1);
    ahead.y += Math.sin(performance.now() * 0.00045 + 1.7) * 5;
    this.camera.lookAt(ahead);
    if (this.onTourProgress) this.onTourProgress(tt);
  }
}

const _qTmp = new THREE.Quaternion();
