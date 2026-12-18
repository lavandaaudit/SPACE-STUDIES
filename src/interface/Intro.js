// Cinematic introduction: black -> stars -> logo -> dissolve into particles
// -> the universe. Skippable at any moment.

export class Intro {
  constructor() {
    this.el = {
      root: document.getElementById('intro'),
      stars: document.getElementById('intro-stars'),
      logo: document.getElementById('intro-logo'),
      skip: document.getElementById('intro-skip'),
    };
    this.done = false;
    this.timers = [];
    this._raf = null;
  }

  play(onDone) {
    this.onDone = onDone;
    const root = this.el.root;
    root.classList.remove('hidden');

    // split the word into letters
    const word = 'IBONARIUM';
    this.el.logo.innerHTML = '';
    const letters = [];
    for (const ch of word) {
      const s = document.createElement('span');
      s.className = 'lt';
      s.textContent = ch;
      this.el.logo.appendChild(s);
      letters.push(s);
    }

    // star canvas
    const canvas = this.el.stars;
    const ctx = canvas.getContext('2d');
    const fit = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
    fit();
    window.addEventListener('resize', fit);
    const stars = Array.from({ length: 420 }, () => ({
      x: Math.random(), y: Math.random(),
      r: Math.random() * 1.3 + 0.3,
      a: 0,
      target: 0.15 + Math.random() * 0.6,
      tw: Math.random() * Math.PI * 2,
      sp: 0.4 + Math.random() * 1.4,
    }));
    let starT = 0;
    const drawStars = () => {
      if (this.done) return;
      starT += 0.016;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const s of stars) {
        if (starT > 0.6) s.a = Math.min(s.target, s.a + 0.008);
        const tw = Math.sin(starT * s.sp + s.tw) * 0.25 + 0.75;
        ctx.fillStyle = `rgba(240,235,255,${(s.a * tw).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * canvas.width, s.y * canvas.height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      this._raf = requestAnimationFrame(drawStars);
    };
    this._raf = requestAnimationFrame(drawStars);

    const T = this.timers;
    // sequence
    letters.forEach((s, i) => {
      T.push(setTimeout(() => { s.classList.add('on'); }, 900 + i * 130));
    });
    // project line + description: LAVANDA SPACE MUSIC — ambient album 2025
    T.push(setTimeout(() => root.classList.add('on-tag'), 2900));
    // burst: letters dissolve into drifting particles
    T.push(setTimeout(() => this._burst(letters), 6600));
    T.push(setTimeout(() => this.finish(), 9800));

    const skip = () => this.finish();
    this.el.skip.addEventListener('click', skip);
    window.addEventListener('keydown', skip, { once: false });
    this._skipHandler = skip;
  }

  _burst(letters) {
    this.el.logo.classList.add('burst');
    for (const s of letters) {
      s.style.transform = `translate(${(Math.random() - 0.5) * 340}px, ${(Math.random() - 0.7) * 260}px) rotate(${(Math.random() - 0.5) * 70}deg)`;
    }
    const rect = this.el.logo.getBoundingClientRect();
    for (let i = 0; i < 320; i++) {
      const p = document.createElement('span');
      p.className = 'intro-particle';
      p.style.left = `${rect.left + Math.random() * rect.width}px`;
      p.style.top = `${rect.top + Math.random() * rect.height}px`;
      this.el.root.appendChild(p);
      const dx = (Math.random() - 0.5) * 560;
      const dy = (Math.random() - 0.7) * 380;
      requestAnimationFrame(() => {
        p.style.transform = `translate(${dx}px, ${dy}px) scale(${0.3 + Math.random() * 1.2})`;
        p.style.opacity = '0';
      });
      setTimeout(() => p.remove(), 2600);
    }
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.timers.forEach(clearTimeout);
    if (this._raf) cancelAnimationFrame(this._raf);
    window.removeEventListener('keydown', this._skipHandler);
    this.el.root.classList.add('done');
    setTimeout(() => this.el.root.classList.add('hidden'), 2300);
    this.onDone && this.onDone();
  }
}
