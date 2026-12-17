// Simple elegant loading progress.

export class LoadingScreen {
  constructor() {
    this.el = {
      root: document.getElementById('loading'),
      fill: document.getElementById('load-fill'),
      status: document.getElementById('load-status'),
      pct: document.getElementById('load-pct'),
    };
    this.p = 0;
  }

  set(progress, status) {
    this.p = Math.round(progress * 100);
    this.el.fill.style.width = this.p + '%';
    this.el.pct.textContent = this.p + '%';
    if (status) this.el.status.textContent = status;
  }

  finish() {
    this.el.root.classList.add('done');
    setTimeout(() => this.el.root.classList.add('hidden'), 1300);
  }
}
