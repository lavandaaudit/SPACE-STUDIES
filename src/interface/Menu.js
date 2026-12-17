// Menu + Collection + About overlays.

export class Menu {
  constructor(collection) {
    this.el = {
      menu: document.getElementById('menu'),
      enter: document.getElementById('m-enter'),
      collectionBtn: document.getElementById('m-collection'),
      aboutBtn: document.getElementById('m-about'),
      sound: document.getElementById('m-sound'),
      collection: document.getElementById('collection'),
      about: document.getElementById('about'),
      grid: document.getElementById('collection-grid'),
    };
    this.entered = false;
    this.onEnter = null;
    this.onFlyTo = null;
    this.onSound = null;
    this.zoneColors = collection.zones.map(z => z.palette.accent);
    this._buildGrid(collection);
    this._wire();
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
    this.el.sound.addEventListener('click', () => {
      this.onSound && this.onSound();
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

  openModal(modal) {
    modal.classList.remove('hidden');
  }

  closeModal(modal) {
    modal.classList.add('hidden');
  }

  setSoundLabel(on) {
    this.el.sound.querySelector('.mi-label').textContent = on ? 'SOUND ON' : 'SOUND OFF';
  }

  hide() {
    this.el.menu.classList.add('hidden');
  }

  show() {
    this.el.menu.classList.remove('hidden');
    for (const m of [this.el.collection, this.el.about]) this.closeModal(m);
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
