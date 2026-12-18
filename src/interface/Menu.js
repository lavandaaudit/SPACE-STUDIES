// Menu + Collection + About + Controls overlays. The album is the only voice
// of the gallery: the menu holds AUTOPILOT (sit back and listen), RESUME
// FLIGHT (fly yourself to the music), the music toggle and CONTROLS.

export class Menu {
  constructor(collection, audio) {
    this.el = {
      menu: document.getElementById('menu'),
      autopilot: document.getElementById('m-autopilot'),
      fly: document.getElementById('m-fly'),
      collectionBtn: document.getElementById('m-collection'),
      aboutBtn: document.getElementById('m-about'),
      music: document.getElementById('m-music'),
      controlsBtn: document.getElementById('m-controls'),
      controls: document.getElementById('controls-panel'),
      collection: document.getElementById('collection'),
      about: document.getElementById('about'),
      grid: document.getElementById('collection-grid'),
    };
    this.entered = false;
    this.onAutopilot = null;   // 01 — the world drifts by itself, the album plays
    this.onEnter = null;       // 02 — resume free flight
    this.onFlyTo = null;
    this.onControls = null;    // 06 — the "how to travel" panel
    this.audio = audio;
    this.zoneColors = collection.zones.map(z => z.palette.accent);
    this._buildGrid(collection);
    this._wire();
    this._syncAudioUI();
  }

  _wire() {
    this.el.autopilot.addEventListener('click', () => {
      this.entered = true;
      this.hide();
      this.onAutopilot && this.onAutopilot();
    });
    this.el.fly.addEventListener('click', () => {
      this.entered = true;
      this.hide();
      this.onEnter && this.onEnter();
    });
    this.el.collectionBtn.addEventListener('click', () => this.openModal(this.el.collection));
    this.el.aboutBtn.addEventListener('click', () => this.openModal(this.el.about));
    this.el.controlsBtn.addEventListener('click', () => this.onControls && this.onControls());

    this.el.music.addEventListener('click', () => {
      this.audio.toggleMusic();
      this._syncAudioUI();
    });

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
    this.el.music.classList.toggle('off', !a.musicOn);
  }

  openModal(modal) { modal.classList.remove('hidden'); }
  closeModal(modal) { modal.classList.add('hidden'); }

  // keyboard toggle (M) arrives from main
  setMusicLabel(on) { this.el.music.querySelector('.mi-label').textContent = on ? 'MUSIC ON' : 'MUSIC OFF'; this.el.music.classList.toggle('off', !on); }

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
