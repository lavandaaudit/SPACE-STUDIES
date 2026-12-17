// Real-time space weather (NOAA SWPC) with a deterministic simulated fallback.
// Drives the behaviour of the unreachable sun: flare rate, corona, solar wind,
// particle energy and HUD readouts.
const SUN = { distance: 5600 }; // unused here; kept for clarity of imports

export class SpaceWeather {
  constructor() {
    this.ssn = 140;
    this.kp = 2.0;
    this.wind = 420;
    this.factor = 1.6;       // 0.6 .. 3.0 activity multiplier
    this.storm = false;
    this.source = 'sim';
    this.updatedAt = 0;
    this.onChange = null;
  }

  async init(refreshMs) {
    await this.refresh();
    this.timer = setInterval(() => this.refresh(), refreshMs);
    return this;
  }

  async refresh() {
    let ok = false;
    try {
      const [cycleR, kpR] = await Promise.all([
        fetch('https://services.swpc.noaa.gov/json/solar-cycle/predicted-solar-cycle.json', { cache: 'no-store' }),
        fetch('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', { cache: 'no-store' }),
      ]);
      if (cycleR.ok && kpR.ok) {
        const cycle = await cycleR.json();
        const kpArr = await kpR.json();
        const last = cycle[cycle.length - 1];
        const ssn = Number(last?.predicted_ssn ?? last?.ssn ?? NaN);
        // Kp product: header row + [time_tag, Kp, observed_noaa_scale...]
        let kp = NaN;
        for (let i = kpArr.length - 1; i >= 1 && Number.isNaN(kp); i--) {
          const v = Number(kpArr[i]?.[1]);
          if (!Number.isNaN(v)) kp = v;
        }
        if (!Number.isNaN(ssn)) {
          this.ssn = ssn;
          this.kp = Number.isNaN(kp) ? 2 : kp;
          this.source = 'NOAA SWPC';
          ok = true;
        }
      }
    } catch (e) { /* offline or blocked -> simulated weather */ }

    if (!ok) this.simulate();

    this.factor = Math.min(3, Math.max(0.6, 0.6 + this.ssn / 120));
    this.storm = this.kp >= 5;
    this.wind = Math.round(330 + this.ssn * 0.9 + this.kp * 45 + (this.storm ? 120 : 0));
    this.updatedAt = Date.now();
    if (this.onChange) this.onChange(this);
  }

  // Deterministic pseudo-weather: stable per 3-hour block of the current date,
  // with a slow seasonal wave. Same sky for everyone on the same day.
  simulate() {
    const now = Date.now();
    const block = Math.floor(now / (3 * 3600 * 1000));
    const day = (now / 86400000) % 27.6; // one solar rotation
    const h = (n) => {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const wave = Math.sin((day / 27.6) * Math.PI * 2);
    this.ssn = Math.round(95 + 70 * wave + (h(block) - 0.5) * 60);
    this.kp = Math.round(Math.max(0.5, 1.6 + 2.2 * Math.abs(wave) + (h(block + 7) - 0.5) * 2.4) * 10) / 10;
    this.source = 'SIMULATED';
  }

  describe() {
    const level = this.storm ? 'STORM' : this.kp >= 4 ? 'ACTIVE' : this.factor > 1.8 ? 'ELEVATED' : 'CALM';
    return { level, line1: `SOLAR WIND <b>${this.wind} km/s</b> · SSN <b>${this.ssn}</b> · Kp <b>${this.kp.toFixed(1)}</b>`,
             line2: `${this.source.toUpperCase()} · UPDATES EVERY 30 MIN` };
  }
}
