// IBONARIUM audio — ONE voice only: THE ALBUM.
// AMBIENTWORK.2025 by LAVANDA SPACE MUSIC, played as a hidden IFrame radio
// (the channel's uploads playlist — every new video joins automatically).
// There is no other sound in this gallery: no engine hum, no generative
// synth, no chimes or effects. If YouTube is unreachable, the gallery
// simply stays silent — silence is a valid state here. But the silence
// now explains itself: when the radio cannot play, a one-line notice
// names the reason (embedding disabled / YouTube unreachable), and the
// player tries to recover on its own before accepting it.
// No audio files needed; playback starts from the ENTER click gesture.

// The channel's uploads playlist (UU + channelId) — every new video the
// channel publishes joins the gallery radio automatically.
const YT_CHANNEL_ID = 'UCcPrsM4AbMC5uofVu7byX-Q';         // youtube.com/@lavandaspacemusic
const YT_VIDEO_ID = '_O_j5pPFIRM';                        // fragment III.XIII — first video of the channel
const YT_UPLOADS_PLAYLIST = 'UU' + YT_CHANNEL_ID.slice(2);

// How many errors the radio forgives (skipping tracks / restarting the
// playlist) before it accepts the silence for this visit. A reload or a
// later real gesture resets the story.
const MAX_RECOVERIES = 3;
// YouTube repeats onError several times for the same blocked video —
// handle at most one error per this many milliseconds.
const ERROR_THROTTLE_MS = 1500;

// Error codes the YouTube IFrame API reports in onError:
//   2 — invalid parameter, 5 — HTML5 player trouble (both usually transient),
// 100 — video removed/private, 101/150 — embedding disabled by the owner.
const YT_ERR = { INVALID: 2, HTML5: 5, NOT_FOUND: 100, EMBED_1: 101, EMBED_2: 150 };

export class AudioManager {
  constructor() {
    this.started = false;
    this.musicOn = localStorage.getItem('ibonarium-music-on') !== '0';
    this.musicVol = parseFloat(localStorage.getItem('ibonarium-music-vol') ?? '0.7');
    if (!isFinite(this.musicVol)) this.musicVol = 0.7;

    this._retryBound = false;
    this.yt = { player: null, ready: false, failed: false, requested: false };

    // self-diagnostics: why the radio is silent right now
    // ('embed' — embedding off, 'network' — YouTube unreachable, null — alive)
    this.blocked = null;
    this._recoveries = 0;
    this._recoverTimer = null;
    this._lastErrorAt = 0;
    this._notifiedFor = null;   // the blocked-value the toast already told
    this._startWatchdog = null; // waits for the first sound after playVideo()
    this._startHintShown = false;

    // wire in main.js: audio.onNotice = (msg) => hud.toast(msg, 7000);
    this.onNotice = null;
  }

  /* ================= YouTube radio (the album) ================= */
  _loadYouTube() {
    if (this.yt.requested) return;
    this.yt.requested = true;
    const mount = document.getElementById('yt-radio');
    if (!mount || !window.localStorage) return;

    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.onerror = () => {
      // the API script itself did not load — YouTube is unreachable
      this.yt.failed = true;
      this.blocked = 'network';
      console.info('[audio] youtube iframe_api unreachable — the radio stays silent');
      this._notify('THE ALBUM LIVES ON YOUTUBE — YOUTUBE IS UNREACHABLE NOW. MUSIC STAYS SILENT HERE.');
    };
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === 'function') prev();
      const playerVars = {
        autoplay: 0, controls: 0, disablekb: 1, fs: 0,
        modestbranding: 1, playsinline: 1, rel: 0,
        loop: 1,
        listType: 'playlist',
        list: YT_UPLOADS_PLAYLIST,
      };
      // origin matters for the API handshake on https hosting (GitHub Pages);
      // from file:// there is no origin — passing "null" would break the embed
      if (/^https?:$/.test(window.location.protocol)) {
        playerVars.origin = window.location.origin;
      }
      try {
        this.yt.player = new YT.Player('yt-radio', {
          videoId: YT_VIDEO_ID,
          playerVars,
          events: {
            onReady: () => {
              this.yt.ready = true;
              if (this.musicOn && this.started) this._ytStart();
            },
            onStateChange: (e) => {
              // real sound means the radio came alive — clear every alarm.
              // (buffering is NOT enough: a track may buffer and then fail)
              if (e.data === YT.PlayerState.PLAYING) {
                this.yt.failed = false;
                this.blocked = null;
                this._notifiedFor = null;
                this._recoveries = 0;
                this._lastErrorAt = 0;
                clearTimeout(this._startWatchdog);
                this._startWatchdog = null;
              }
            },
            onError: (e) => this._onPlayerError(e),
          },
        });
      } catch (e) { this.yt.failed = true; }
    };
    document.head.appendChild(tag);
  }

  _onPlayerError(e) {
    const code = (e && typeof e.data === 'number') ? e.data : 0;
    if (this.yt.failed) return; // already given up for this visit

    // YouTube fires the same error several times in a burst — one is enough
    const now = Date.now();
    if (now - this._lastErrorAt < ERROR_THROTTLE_MS) return;
    this._lastErrorAt = now;
    console.info('[audio] YouTube radio error', code);

    // forgive a few errors: skip a blocked/gone track or restart the
    // playlist — maybe the rest of the uploads still play
    if (this._recoveries < MAX_RECOVERIES && this.yt.ready && this.yt.player) {
      this._recoveries++;
      const embedIssue = (code === YT_ERR.EMBED_1 || code === YT_ERR.EMBED_2 || code === YT_ERR.NOT_FOUND);
      this._retryLater(embedIssue ? 1200 : 2500, () => {
        try {
          if (embedIssue) this.yt.player.nextVideo();
          else {
            this.yt.player.loadPlaylist({ list: YT_UPLOADS_PLAYLIST, listType: 'playlist', index: 0 });
            if (this.musicOn && this.started) this._ytStart();
          }
        } catch (err) { /* mid-reload — the next error tells the story */ }
      });
      return;
    }

    // enough. accept the silence — but say why, once per reason
    this.yt.failed = true;
    this.blocked = (code === YT_ERR.EMBED_1 || code === YT_ERR.EMBED_2 || code === YT_ERR.NOT_FOUND)
      ? 'embed' : 'network';
    this._notify(this._blockedMessage());
  }

  _blockedMessage() {
    if (this.blocked === 'embed') {
      return 'THE ALBUM LIVES ON YOUTUBE — EMBEDDING IS DISABLED FOR THIS CHANNEL. MUSIC STAYS SILENT HERE. (ENABLE “ALLOW EMBEDDING” IN YOUTUBE STUDIO)';
    }
    return 'THE ALBUM LIVES ON YOUTUBE — IT IS UNREACHABLE RIGHT NOW. MUSIC STAYS SILENT HERE.';
  }

  _retryLater(ms, fn) {
    clearTimeout(this._recoverTimer);
    this._recoverTimer = setTimeout(() => {
      this._recoverTimer = null;
      if (this.yt.player && this.musicOn && this.started) fn();
    }, ms);
  }

  _notify(msg, force = false) {
    console.info('[audio]', msg);
    if (typeof this.onNotice !== 'function') return;
    // repeat toasts only for a new reason — or on an explicit ask
    // (the traveler pressed M and is looking for sound right now)
    if (!force && this.blocked === this._notifiedFor) return;
    this._notifiedFor = this.blocked;
    try { this.onNotice(msg); } catch (e) { /* UI is optional */ }
  }

  _applyVolume() {
    if (!this.yt.ready || !this.yt.player) return;
    try {
      this.yt.player.setVolume(Math.round(this.musicVol * 100 * (this.musicOn ? 1 : 0)));
    } catch (e) { /* the player is mid-reload — the next call fixes it */ }
  }

  _ytStart() {
    if (!this.yt.ready || this.yt.failed || !this.yt.player) return false;
    try {
      this._applyVolume();
      this.yt.player.playVideo();
      this._armStartWatchdog();
      return true;
    } catch (e) { return false; }
  }

  // A browser can hold the album back silently: Chrome sometimes blocks
  // autoplay with sound even after a click, and a site-level mute plays
  // the video without any sound — neither fires onError. If 8s after
  // playVideo() there is neither sound, buffering nor an error, say it.
  _armStartWatchdog() {
    clearTimeout(this._startWatchdog);
    this._startWatchdog = setTimeout(() => {
      this._startWatchdog = null;
      if (!this.started || !this.musicOn || this.yt.failed || this.blocked) return;
      let state = null;
      try { state = this.yt.player.getPlayerState(); } catch (e) { /* gone */ }
      if (state === YT.PlayerState.PLAYING || state === YT.PlayerState.BUFFERING) return;
      if (this._startHintShown) return;
      this._startHintShown = true;
      this._notify('THE ALBUM DID NOT START — CLICK ANYWHERE IN THE GALLERY TO WAKE IT. IF IT STAYS SILENT, OPEN music-check.html', true);
    }, 8000);
  }

  /* ================= public control ================= */
  // Called from the ENTER UNIVERSE click — a real user gesture, so playback is allowed.
  // (volume-zero and music-off hints live in main.js — they must wait out
  // the quest greeting's toast; AudioManager keeps the error-side notices.)
  startWorld() {
    this.started = true;
    if (this.musicOn) {
      this._loadYouTube();
      this._ytStart();
      // the radio already knows it cannot play — say so once more, since
      // the traveler has just arrived and missed the earlier notice
      if (this.blocked) this._notify(this._blockedMessage(), true);
    }
    this._gestureRetry();
  }

  // If the browser still held playback after ENTER (autoplay policy edge
  // cases) — or the radio gave up earlier and the traveler insists — the
  // very next real interaction wakes the album by itself. A revive never
  // re-toasts: if it fails again, the reason has not changed.
  _gestureRetry() {
    if (this._retryBound) return;
    this._retryBound = true;
    const wake = () => {
      if (!this.musicOn || !this.started || !this.yt.ready || !this.yt.player) return;
      if (this.yt.failed) {
        this.yt.failed = false;     // one honest try per gesture
        this._recoveries = 0;
        this._lastErrorAt = 0;
      }
      this._ytStart();
    };
    window.addEventListener('pointerdown', wake, { passive: true });
    window.addEventListener('keydown', wake, { passive: true });
  }

  setMusicVolume(v) {
    this.musicVol = Math.max(0, Math.min(1, v));
    localStorage.setItem('ibonarium-music-vol', String(this.musicVol));
    this._applyVolume();
  }

  toggleMusic() {
    this.musicOn = !this.musicOn;
    localStorage.setItem('ibonarium-music-on', this.musicOn ? '1' : '0');
    if (this.musicOn) {
      this.started = true;
      // M ON must always be audible: a zero volume (e.g. left by the dock
      // mute on another visit) would silently eat the sound again
      if (this.musicVol <= 0.01) {
        this.musicVol = 0.7;
        localStorage.setItem('ibonarium-music-vol', String(this.musicVol));
      }
      this._loadYouTube();
      this._ytStart();
      // the radio knows why it is silent — repeat it for whoever just
      // pressed the button looking for sound
      if (this.blocked) this._notify(this._blockedMessage(), true);
    } else {
      if (this.yt.player && this.yt.ready) {
        try { this.yt.player.pauseVideo(); } catch (e) {}
      }
    }
    return this.musicOn;
  }
}
