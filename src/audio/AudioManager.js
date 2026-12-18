// IBONARIUM audio — ONE voice only: THE ALBUM.
// AMBIENTWORK.2025 by LAVANDA SPACE MUSIC, played as a hidden IFrame radio
// (the channel's uploads playlist — every new video joins automatically).
// There is no other sound in this gallery: no engine hum, no generative
// synth, no chimes or effects. If YouTube is unreachable, the gallery
// simply stays silent — silence is a valid state here.
// No audio files needed; playback starts from the ENTER click gesture.

// The channel's uploads playlist (UU + channelId) — every new video the
// channel publishes joins the gallery radio automatically.
const YT_CHANNEL_ID = 'UCcPrsM4AbMC5uofVu7byX-Q';         // youtube.com/@lavandaspacemusic
const YT_VIDEO_ID = '_O_j5pPFIRM';                        // fragment III.XIII — first video of the channel
const YT_UPLOADS_PLAYLIST = 'UU' + YT_CHANNEL_ID.slice(2);

export class AudioManager {
  constructor() {
    this.started = false;
    this.musicOn = localStorage.getItem('ibonarium-music-on') !== '0';
    this.musicVol = parseFloat(localStorage.getItem('ibonarium-music-vol') ?? '0.7');
    if (!isFinite(this.musicVol)) this.musicVol = 0.7;

    this._retryBound = false;
    this.yt = { player: null, ready: false, failed: false, requested: false };
  }

  /* ================= YouTube radio (the album) ================= */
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
            onError: () => { this.yt.failed = true; },
          },
        });
      } catch (e) { this.yt.failed = true; }
    };
    document.head.appendChild(tag);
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
      return true;
    } catch (e) { return false; }
  }

  /* ================= public control ================= */
  // Called from the ENTER UNIVERSE click — a real user gesture, so playback is allowed.
  startWorld() {
    this.started = true;
    if (this.musicOn) {
      this._loadYouTube();
      this._ytStart();
    }
    this._gestureRetry();
  }

  // If the browser still held playback after ENTER (autoplay policy edge
  // cases), the very next real interaction wakes the album by itself.
  _gestureRetry() {
    if (this._retryBound) return;
    this._retryBound = true;
    const wake = () => {
      if (this.musicOn && this.started) this._ytStart();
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
      this._loadYouTube();
      this._ytStart();
    } else {
      if (this.yt.player && this.yt.ready) {
        try { this.yt.player.pauseVideo(); } catch (e) {}
      }
    }
    return this.musicOn;
  }
}
