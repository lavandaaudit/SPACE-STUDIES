import { CONFIG } from '../config.js';

// Minimal elegant HUD: crosshair, zone banners, prompts, speed, solar readout.

export class HUD {
  constructor() {
    this.el = {
      hud: document.getElementById('hud'),
      crosshair: document.getElementById('crosshair'),
      zoneBanner: document.getElementById('zone-banner'),
      zoneName: document.getElementById('zone-name'),
      zoneSub: document.getElementById('zone-sub'),
      prompt: document.getElementById('prompt'),
      promptTitle: document.getElementById('prompt-title'),
      promptAction: document.getElementById('prompt-action'),
      toast: document.getElementById('toast'),
      solar: document.getElementById('solar'),
      speed: document.getElementById('speed'),
      hints: document.getElementById('hints'),
    };
    this._zoneTimer = null;
    this._toastTimer = null;
  }

  show() { this.el.hud.classList.remove('hidden'); }
  hide() { this.el.hud.classList.add('hidden'); }

  setAccent(cssColor) {
    document.documentElement.style.setProperty('--accent', cssColor);
  }

  setCrosshair(hot) {
    this.el.crosshair.classList.toggle('hot', !!hot);
  }

  showZone(zone) {
    this.el.zoneName.textContent = zone.name;
    this.el.zoneSub.textContent = zone.sub;
    this.el.zoneBanner.classList.add('show');
    clearTimeout(this._zoneTimer);
    this._zoneTimer = setTimeout(() => this.el.zoneBanner.classList.remove('show'), 4200);
  }

  setPrompt(title, action = 'INSPECT') {
    if (!title) {
      this.el.prompt.classList.add('hidden');
      this.el.prompt.style.visibility = 'hidden';
      return;
    }
    this.el.prompt.classList.remove('hidden');
    this.el.prompt.style.visibility = 'visible';
    this.el.promptTitle.textContent = title;
    this.el.promptAction.textContent = action;
  }

  toast(text, ms = 4200) {
    this.el.toast.textContent = text;
    this.el.toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => this.el.toast.classList.remove('show'), ms);
  }

  setSpeed(mult, base) {
    const v = Math.round(base * mult);
    this.el.speed.innerHTML = `SPEED <b style="color:var(--accent)">${v}</b> u/s<br/>` +
      `&times;${mult >= 1 ? mult.toFixed(1) : mult.toFixed(2)}`;
  }

  setSolar(weather) {
    const d = weather.describe();
    this.el.solar.innerHTML = `${d.line1}<br/><span style="opacity:.7">${d.line2}</span>`;
    this.el.solar.classList.toggle('storm', weather.storm);
  }

  flashHintBounds() {
    this.toast(CONFIG.hints.boundsText);
  }
}
