// IBONARIUM audio — two independent buses with their own volume:
//   MUSIC: the lavanda space music YouTube channel, played as a hidden
//          IFrame radio with a seamless generative synth fallback; starts
//          by itself when the traveler appears in the world (fired from
//          the ENTER click gesture).
//   SOUND: chimes, wind, flare rumbles, quest fanfares.
// No audio files needed; the synth is fully procedural.

// The channel's uploads playlist (UU + channelId) — every new video the
// channel publishes joins the gallery radio automatically.
const YT_CHANNEL_ID = 'UCcPrsM4AbMC5uofVu7byX-Q';         // youtube.com/@lavandaspacemusic
const YT_VIDEO_ID = '_O_j5pPFIRM';                        // fragment III.XIII — first video of the channel
const YT_UPLOADS_PLAYLIST = 'UU' + YT_CHANNEL_ID.slice(2);

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.zone = '';
    this.started = false;
    this.musicOn = localStorage.getItem('ibonarium-music-on') !== '0';
    this.sfxOn = localStorage.getItem('ibonarium-sfx-on') !== '0';
    this.musicVol = parseFloat(localStorage.getItem('ibonarium-music-vol') ?? '0.7');
    this.sfxVol = parseFloat(localStorage.getItem('ibonarium-sfx-vol') ?? '0.8');
    if (!isFinite(this.musicVol)) this.musicVol = 0.7;
    if (!isFinite(this.sfxVol)) this.sfxVol = 0.8;

    this._chimeTimer = null;
    this._arpTimer = null;
    this._ytWatchdog = null;
    this._watchdogDone = false;
    this._retryBound = false;
    this.yt = { player: null, ready: false, failed: false, requested: false };
    this.source = 'none'; // 'yt' | 'synth' | 'none'

    this.chords = {
      amber:   [55.0, 82.4, 110.0, 164.8],
      magenta: [49.0, 73.4, 98.0, 146.8],
      emerald: [58.3, 87.3, 116.5, 174.6],
      ice:     [65.4, 98.0, 130.8, 196.0],
      crimson: [43.7, 65.4, 87.3, 130.8],
      white:   [73.4, 110.0, 146.8, 220.0],
      gold:    [61.7, 92.5, 123.5, 185.0],
      aqua:    [51.9, 77.8, 103.8, 155.6],
      rose:    [46.2, 69.3, 92.5, 138.6],
    };
    this.scales = {
      amber:   [0, 3, 5, 7, 10],
      magenta: [0, 2, 3, 7, 8],
      emerald: [0, 2, 4, 7, 9],
      ice:     [0, 2, 5, 7, 10],
      crimson: [0, 1, 5, 7, 8],
      white:   [0, 2, 4, 7, 11],
      gold:    [0, 2, 4, 7, 9],
      aqua:    [0, 2, 3, 7, 10],
      rose:    [0, 2, 5, 7, 9],
    };
  }

  /* ================= core context ================= */
  _ensureCtx() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();

    this.master = ctx.createGain();
    this.master.gain.value = 1;
    this.master.connect(ctx.destination);

    // MUSIC bus
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;
    const musicWarm = ctx.createBiquadFilter();
    musicWarm.type = 'lowpass';
    musicWarm.frequency.value = 15000;
    this.musicBus.connect(musicWarm).connect(this.master);

    // SOUND bus
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.sfxOn ? this.sfxVol : 0;
    this.sfxBus.connect(this.master);

    this._buildSynth();
    this._loadYouTube();
  }

  _buildSynth() {
    const ctx = this.ctx;

    // generative music engine (fallback / companion silence of YouTube)
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.5;
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 520;
    this.padGain.connect(this.padFilter).connect(this.musicBus);

    this.oscs = [];
    const base = this.chords.amber;
    const types = ['sine', 'sine', 'triangle', 'sine'];
    const gains = [0.3, 0.2, 0.09, 0.07];
    base.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = types[i];
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 9;
      const g = ctx.createGain();
      g.gain.value = gains[i];
      o.connect(g).connect(this.padGain);
      o.start();
      this.oscs.push({ o, g });
    });

    // deep sub pulse under the pads
    this.sub = ctx.createOscillator();
    this.sub.type = 'sine';
    this.sub.frequency.value = 36.7;
    this.subGain = ctx.createGain();
    this.subGain.gain.value = 0.1;
    this.sub.connect(this.subGain).connect(this.musicBus);
    this.sub.start();

    // slow breathing LFO on the pad
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.14;
    lfo.connect(lfoGain).connect(this.padGain.gain);
    lfo.start();

    // cosmic wind (SOUND bus)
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
    this.windGain.gain.value = 0.06;
    noise.connect(nFilter).connect(this.windGain).connect(this.sfxBus);
    noise.start();
  }

  /* ================= YouTube radio ================= */
  _loadYouTube() {
    if (this.yt.requested) return;
    this.yt.requested = true;
    const mount = document.getElementById('yt-radio');
    if (!mount || !window.localStorage) return;

    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.onerror = () => { this.yt.failed = true; };
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === 'function') prev();
      try {
        this.yt.player = new YT.Player('yt-radio', {
          videoId: YT_VIDEO_ID,
          playerVars: {
            autoplay: 0, controls: 0, disablekb: 1, fs: 0,
            modestbranding: 1, playsinline: 1, rel: 0,
            loop: 1,
            listType: 'playlist',
            list: YT_UPLOADS_PLAYLIST,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              this.yt.ready = true;
              if (this.musicOn && this.started) this._ytStart();
            },
            onStateChange: (e) => {
              // YT actually playing -> retire the synth so they never double up
              if (e.data === 1) {
                this.source = 'yt';
                this._synthTo(0.0001, 3);
              }
            },
            onError: () => { this.yt.failed = true; this._useSynth(); },
          },
        });
      } catch (e) { this.yt.failed = true; }
    };
    document.head.appendChild(tag);
  }

  _ytStart() {
    if (!this.yt.ready || this.yt.failed || !this.yt.player) return false;
    try {
      this.yt.player.setVolume(Math.round(this.musicVol * 100 * (this.musicOn ? 1 : 0)));
      this.yt.player.playVideo();
      return true;
    } catch (e) { return false; }
  }

  _useSynth() {
    if (this.source === 'yt') return;
    this.source = 'synth';
    this._synthTo(this.musicOn ? 0.55 : 0.0001, 4);
    this._scheduleArp();
  }

  _synthTo(level, seconds) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const g = this.musicBus.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.0001, g.value), t);
    g.linearRampToValueAtTime(level, t + seconds);
  }

  /* ================= public control ================= */
  // Called from the ENTER UNIVERSE click — a real user gesture, so playback is allowed.
  startWorld() {
    this.started = true;
    this._ensureCtx();
    if (!this.ctx) return;
    this.ctx.resume().catch(() => {});
    this._gestureRetry();
    this._watchdogArmed = false;

    if (this.musicOn) {
      // synth fades in immediately so there is never silence;
      // if YouTube wakes up, it takes over and the synth ducks out.
      this._useSynth();
      this._ytStart();
      this._armWatchdog();
    }
    this._applySfx();
    this.chime('ui');
  }

  // If the browser still held playback after ENTER (autoplay policy edge
  // cases), the very next real interaction wakes the music by itself.
  _gestureRetry() {
    if (this._retryBound) return;
    this._retryBound = true;
    const wake = () => {
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.musicOn && this.started) {
        if (!this._watchdogDone) { this._ytStart(); this._armWatchdog(); }
      }
    };
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake, { passive: true });
  }

  _armWatchdog() {
    clearTimeout(this._ytWatchdog);
    this._watchdogArmed = true;
    this._ytWatchdog = setTimeout(() => {
      this._watchdogDone = true;
      const st = this.yt.player && this.yt.player.getPlayerState ? this.yt.player.getPlayerState() : -1;
      if (this.musicOn && st !== 1) {
        this.yt.failed = true;
        this._useSynth();
      }
    }, 7000);
  }

  setMusicVolume(v) {
    this.musicVol = Math.max(0, Math.min(1, v));
    localStorage.setItem('ibonarium-music-vol', String(this.musicVol));
    if (!this.ctx) return;
    if (this.source === 'yt' && this.yt.player && this.yt.ready) {
      try { this.yt.player.setVolume(Math.round(this.musicVol * 100 * (this.musicOn ? 1 : 0))); } catch (e) {}
    }
    this._synthTo(this.musicOn ? 0.55 * Math.max(0.25, this.musicVol / 0.7) : 0.0001, 0.4);
  }

  setSfxVolume(v) {
    this.sfxVol = Math.max(0, Math.min(1, v));
    localStorage.setItem('ibonarium-sfx-vol', String(this.sfxVol));
    this._applySfx();
  }

  _applySfx() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.cancelScheduledValues(t);
    this.sfxBus.gain.setValueAtTime(this.sfxBus.gain.value, t);
    this.sfxBus.gain.linearRampToValueAtTime(this.sfxOn ? this.sfxVol : 0.0001, t + 0.5);
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    localStorage.setItem('ibonarium-music-on', this.musicOn ? '1' : '0');
    this._ensureCtx();
    if (this.ctx) this.ctx.resume().catch(() => {});
    if (this.musicOn) {
      this.started = true;
      this._ytStart();
      this._useSynth();
      this._armWatchdog();
    } else {
      if (this.yt.player && this.yt.ready) { try { this.yt.player.pauseVideo(); } catch (e) {} }
      this._synthTo(0.0001, 1.2);
      this.source = this.source === 'yt' ? 'yt' : this.source;
    }
    return this.musicOn;
  }

  toggleSfx() {
    this.sfxOn = !this.sfxOn;
    localStorage.setItem('ibonarium-sfx-on', this.sfxOn ? '1' : '0');
    this._ensureCtx();
    if (this.ctx) this.ctx.resume().catch(() => {});
    this._applySfx();
    return this.sfxOn;
  }

  /* ================= zone tuning ================= */
  setZone(zoneId) {
    if (!this.ctx || this.zone === zoneId) return;
    this.zone = zoneId;
    const chord = this.chords[zoneId] || this.chords.amber;
    const t = this.ctx.currentTime;
    this.oscs.forEach((v, i) => {
      v.o.frequency.cancelScheduledValues(t);
      v.o.frequency.setValueAtTime(v.o.frequency.value, t);
      v.o.frequency.exponentialRampToValueAtTime(chord[i], t + 4.5);
    });
    this.sub.frequency.cancelScheduledValues(t);
    this.sub.frequency.setValueAtTime(this.sub.frequency.value, t);
    this.sub.frequency.exponentialRampToValueAtTime(chord[0] * (2 / 3), t + 6);
    if (this.source === 'synth' && this.musicOn) this._arpeggio(chord);
  }

  /* ================= voices ================= */
  _tone(freq, dur = 0.7, vol = 0.1, type = 'sine', delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.sfxBus);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  _bell(freq, dur = 2.6, vol = 0.05, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 2.01;
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t0);
    g2.gain.exponentialRampToValueAtTime(vol * 0.3, t0 + 0.05);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.6);
    o.connect(g).connect(this.musicBus);
    o2.connect(g2).connect(this.musicBus);
    o.start(t0); o.stop(t0 + dur + 0.1);
    o2.start(t0); o2.stop(t0 + dur * 0.6 + 0.1);
  }

  chime(kind = 'open') {
    if (!this.ctx || !this.sfxOn) return;
    if (kind === 'open') {
      this._tone(880, 0.5, 0.07);
      this._tone(1320, 0.7, 0.04, 'sine', 0.07);
    } else if (kind === 'close') {
      this._tone(660, 0.5, 0.06);
    } else if (kind === 'ui') {
      this._tone(740, 0.3, 0.04);
    }
  }

  _arpeggio(chord) {
    this._bell(chord[1] * 4, 2.4, 0.045, 0.2);
    this._bell(chord[2] * 4, 3.0, 0.035, 1.1);
    this._bell(chord[3] * 2, 3.6, 0.028, 2.3);
  }

  _scheduleArp() {
    clearTimeout(this._arpTimer);
    const loop = () => {
      if (!this.ctx || !this.musicOn || this.source !== 'synth') return;
      const chord = this.chords[this.zone] || this.chords.amber;
      const scale = this.scales[this.zone] || this.scales.amber;
      // 2-5 dreamy notes from the zone scale, two octaves up
      const n = 2 + Math.floor(Math.random() * 4);
      let t = 0;
      for (let i = 0; i < n; i++) {
        const semi = scale[Math.floor(Math.random() * scale.length)];
        const f = chord[0] * 4 * Math.pow(2, semi / 12);
        this._bell(f, 2.8 + Math.random() * 2.2, 0.02 + Math.random() * 0.025, t);
        t += 0.9 + Math.random() * 1.6;
      }
      this._arpTimer = setTimeout(loop, 9000 + Math.random() * 9000);
    };
    this._arpTimer = setTimeout(loop, 3000);
  }

  flareRumble() {
    if (!this.ctx || !this.sfxOn) return;
    this._tone(48, 1.6, 0.12, 'triangle');
    this._tone(36.5, 2.0, 0.09, 'sine', 0.05);
  }

  questFanfare() {
    if (!this.ctx || !this.sfxOn) return;
    const seq = [523.25, 659.25, 783.99, 1046.5];
    seq.forEach((f, i) => this._tone(f, 1.1, 0.07, 'sine', i * 0.14));
    this._tone(130.8, 2.2, 0.06, 'triangle');
  }

  warpWhoosh() {
    if (!this.ctx || !this.sfxOn) return;
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const len = ctx.sampleRate * 3;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 1.6) * (0.4 + p);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(180, t0);
    f.frequency.exponentialRampToValueAtTime(3200, t0 + 2.4);
    f.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3);
    src.connect(f).connect(g).connect(this.sfxBus);
    src.start(t0);
    this._tone(48, 2.8, 0.1, 'triangle');
  }
}
