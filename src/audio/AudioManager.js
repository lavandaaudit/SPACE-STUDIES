// Procedural ambient sound — deep drones, zone-tuned chords, soft chimes.
// No audio files; everything is synthesized. Off until the traveler enables it.

export class AudioManager {
  constructor() {
    this.enabled = false;
    this.ctx = null;
    this.zone = '';
    this._chimeTimer = null;
    // one chord per world (Hz) — warm, spacious intervals
    this.chords = {
      amber:   [55.0, 82.4, 110.0, 164.8],
      magenta: [49.0, 73.4, 98.0, 146.8],
      emerald: [58.3, 87.3, 116.5, 174.6],
      ice:     [65.4, 98.0, 130.8, 196.0],
      crimson: [43.7, 65.4, 87.3, 130.8],
      white:   [73.4, 110.0, 146.8, 220.0],
    };
    this.enabled = localStorage.getItem('ibonarium-sound') === '1';
  }

  _build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // drone voices
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.55;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 520;
    this.droneFilter = droneFilter;
    this.droneGain.connect(droneFilter).connect(this.master);

    this.oscs = [];
    const base = this.chords.amber;
    const types = ['sine', 'sine', 'triangle', 'sine'];
    const gains = [0.32, 0.2, 0.1, 0.07];
    base.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = types[i];
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 9;
      const g = ctx.createGain();
      g.gain.value = gains[i];
      o.connect(g).connect(this.droneGain);
      o.start();
      this.oscs.push({ o, g });
    });

    // slow breathing LFO on the drone
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.16;
    lfo.connect(lfoGain).connect(this.droneGain.gain);
    lfo.start();

    // cosmic wind: filtered noise
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'lowpass';
    nFilter.frequency.value = 240;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.05;
    noise.connect(nFilter).connect(this.windGain).connect(this.master);
    noise.start();
  }

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem('ibonarium-sound', this.enabled ? '1' : '0');
    if (this.enabled) this.enable();
    else this.disable();
    return this.enabled;
  }

  enable() {
    if (!this.ctx) this._build();
    this.ctx.resume().catch(() => {});
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0.6, t + 2.5);
  }

  disable() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0.0001, t + 1.2);
  }

  setZone(zoneId) {
    if (!this.ctx || !this.enabled || this.zone === zoneId) return;
    this.zone = zoneId;
    const chord = this.chords[zoneId] || this.chords.amber;
    const t = this.ctx.currentTime;
    this.oscs.forEach((v, i) => {
      v.o.frequency.cancelScheduledValues(t);
      v.o.frequency.setValueAtTime(v.o.frequency.value, t);
      v.o.frequency.exponentialRampToValueAtTime(chord[i], t + 4.5);
    });
    this._arpeggio(chord);
  }

  _tone(freq, dur = 0.7, vol = 0.1, type = 'sine', delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  chime(kind = 'open') {
    if (!this.ctx || !this.enabled) return;
    if (kind === 'open') {
      this._tone(880, 0.5, 0.06);
      this._tone(1320, 0.7, 0.035, 'sine', 0.07);
    } else if (kind === 'close') {
      this._tone(660, 0.5, 0.05);
    } else if (kind === 'ui') {
      this._tone(740, 0.3, 0.035);
    }
  }

  _arpeggio(chord) {
    this._tone(chord[1] * 2, 0.8, 0.05, 'sine', 0.2);
    this._tone(chord[2] * 2, 1.1, 0.04, 'sine', 0.7);
    this._tone(chord[3] * 2, 1.4, 0.03, 'sine', 1.2);
  }

  flareRumble() {
    if (!this.ctx || !this.enabled) return;
    this._tone(48, 1.6, 0.09, 'triangle');
    this._tone(36.5, 2.0, 0.07, 'sine', 0.05);
  }
}
