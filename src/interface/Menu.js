// Menu + Collection + About overlays. Music and sound each have their own
// toggle and volume slider — the traveler tunes them separately.

export class Menu {
  constructor(collection, audio) {
    this.el = {
      menu: document.getElementById('menu'),
      enter: document.getElementById('m-enter'),
      collectionBtn: document.getElementById('m-collection'),
      aboutBtn: document.getElementById('m-about'),
      music: document.getElementById('m-music'),
      sound: document.getElementById('m-sound'),
      musicVol: document.getElementById('m-music-vol'),
      soundVol: document.getElementById('m-sound-vol'),
      collection: document.getElementById('collection'),
      about: document.getElementById('about'),
      grid: document.getElementById('collection-grid'),
    };
    this.entered = false;
    this.onEnter = null;
    this.onFlyTo = null;
    this.audio = audio;
    this.zoneColors = collection.zones.map(z => z.palette.accent);
    this._buildGrid(collection);
    this._wire();
    this._syncAudioUI();
  }

  _wire() {
    this.el.enter.addEventListener('click', () => {
      this.entered = true;
      this.el.enter.querySelector('.mi-label').textContent = 'RESUME FLIGHT';
      this.hide();
      this.onEnter && this.onEnter();
    });
    this.el.collectionBtn.addEventListener('click', () => this.openModal(this.el.collection));
    this.el.aboutBtn.addEventListener('click', () => this.openModal(this.el.about));

    this.el.music.addEventListener('click', () => {
      this.audio.toggleMusic();
      this._syncAudioUI();
    });
    this.el.sound.addEventListener('click', () => {
      this.audio.toggleSfx();
      this._syncAudioUI();
    });
    const bindVol = (input, fn) => {
      input.addEventListener('input', () => {
        fn(parseFloat(input.value));
        this._syncAudioUI();
      });
      input.addEventListener('change', () => input.blur());
    };
    bindVol(this.el.musicVol, (v) => this.audio.setMusicVolume(v));
    bindVol(this.el.soundVol, (v) => this.audio.setSfxVolume(v));

    for (const modal of [this.el.collection, this.el.about]) {
      modal.querySelector('[data-close]').addEventListener('click', () => this.closeModal(modal));
    }
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        for (const m of [this.el.collection, this.el.about]) {
          if (!m.classList.contains('hidden')) this.closeModal(m);
        }
      }
    });
  }

  _syncAudioUI() {
    const a = this.audio;
    if (!a) return;
    this.el.music.querySelector('.mi-label').textContent = a.musicOn ? 'MUSIC ON' : 'MUSIC OFF';
    this.el.sound.querySelector('.mi-label').textContent = a.sfxOn ? 'SOUND ON' : 'SOUND OFF';
    if (document.activeElement !== this.el.musicVol) this.el.musicVol.value = String(a.musicVol);
    if (document.activeElement !== this.el.soundVol) this.el.soundVol.value = String(a.sfxVol);
    this.el.music.classList.toggle('off', !a.musicOn);
    this.el.sound.classList.toggle('off', !a.sfxOn);
    // HUD widget mirrors the same state
    const hMusic = document.getElementById('a-music-vol');
    const hSound = document.getElementById('a-sound-vol');
    if (hMusic && document.activeElement !== hMusic) hMusic.value = String(a.musicVol);
    if (hSound && document.activeElement !== hSound) hSound.value = String(a.sfxVol);
    const hMusicBtn = document.getElementById('a-music-btn');
    const hSoundBtn = document.getElementById('a-sound-btn');
    if (hMusicBtn) hMusicBtn.textContent = a.musicOn ? '♪' : '♪̸';
    if (hSoundBtn) hSoundBtn.textContent = a.sfxOn ? '🔊' : '🔇';
    const widget = document.getElementById('audio-widget');
    if (widget) {
      widget.classList.toggle('music-off', !a.musicOn);
      widget.classList.toggle('sfx-off', !a.sfxOn);
    }
  }

  openModal(modal) { modal.classList.remove('hidden'); }
  closeModal(modal) { modal.classList.add('hidden'); }

  // keyboard toggles (M / N) arrive from main
  setMusicLabel(on) { this.el.music.querySelector('.mi-label').textContent = on ? 'MUSIC ON' : 'MUSIC OFF'; this.el.music.classList.toggle('off', !on); }
  setSoundLabel(on) { this.el.sound.querySelector('.mi-label').textContent = on ? 'SOUND ON' : 'SOUND OFF'; this.el.sound.classList.toggle('off', !on); }

  hide() { this.el.menu.classList.add('hidden'); }

  show() {
    this.el.menu.classList.remove('hidden');
    for (const m of [this.el.collection, this.el.about]) this.closeModal(m);
    this._syncAudioUI();
  }

  get visible() { return !this.el.menu.classList.contains('hidden'); }

  _buildGrid(collection) {
    const items = [
      ...collection.artworks.map(a => ({ ...a, kind: a.type })),
      ...collection.rifts.map(r => ({ ...r, kind: 'rift', zone: r.id === 'rift-galaxy' ? 1 : 4 })),
    ];
    for (const a of items) {
      const card = document.createElement('div');
      card.className = 'ccard';
      const zoneColor = this.zoneColors[a.zone ?? 0] || '#f0a24a';
      const isVideo = a.kind === 'video';
      const isRift = a.kind === 'rift';
      const media = (isVideo || isRift)
        ? `<img src="assets/thumbs/${a.id}.jpg" loading="lazy" alt="${a.title}" />`
        : `<img src="${a.filename}" loading="lazy" alt="${a.title}" />`;
      card.innerHTML = `
        <div class="cframe">
          ${media}
          <span class="ctype">${isRift ? 'RIFT' : isVideo ? 'VIDEO' : 'OIL'}</span>
          <span class="czone" style="color:${zoneColor};background:${zoneColor}"></span>
        </div>
        <div class="ctitle">${a.title}</div>
        <div class="cmeta">${(a.medium || '').toUpperCase()}</div>`;
      card.addEventListener('click', () => {
        this.closeModal(this.el.collection);
        this.onFlyTo && this.onFlyTo(a.id);
      });
      this.el.grid.appendChild(card);
    }
  }
}
