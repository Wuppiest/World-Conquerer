// ================= Retro-Soundeffekte (WebAudio, alles im Code erzeugt) =================
const SFX = {
  ctx: null, on: true, master: null, noiseBuf: null, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.45; this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2; this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },
  tone(freq, dur, type = 'square', vol = 0.15, slide = null, delay = 0) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, vol = 0.2, f0 = 2000, f1 = 200, delay = 0, q = 0.7, type = 'lowpass') {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  },
  play(name, gap = 0) {
    if (!this.on || !this.ctx) return;
    const now = performance.now(); const mg = gap || ({ capture: 90, boom: 60, coin: 120, tick: 60 }[name] || 0);
    if (mg && this.last[name] && now - this.last[name] < mg) return; this.last[name] = now;
    switch (name) {
      case 'click': this.tone(880, 0.05, 'square', 0.08); break;
      case 'hover': this.tone(1320, 0.03, 'square', 0.03); break;
      case 'open': this.tone(520, 0.06, 'square', 0.08); this.tone(780, 0.08, 'square', 0.08, null, 0.05); break;
      case 'error': this.tone(180, 0.15, 'square', 0.1); this.tone(140, 0.2, 'square', 0.1, null, 0.08); break;
      case 'build': this.tone(392, 0.07, 'square', 0.1); this.tone(523, 0.07, 'square', 0.1, null, 0.06); this.tone(784, 0.12, 'square', 0.1, null, 0.12); this.noise(0.08, 0.08, 3000, 800, 0); break;
      case 'coin': this.tone(988, 0.06, 'square', 0.07); this.tone(1319, 0.12, 'square', 0.07, null, 0.06); break;
      case 'capture': this.tone(200 + Math.random() * 60, 0.04, 'triangle', 0.05, 120); break;
      case 'attack': this.noise(0.12, 0.15, 900, 300); this.tone(220, 0.1, 'square', 0.1, 110); this.tone(330, 0.1, 'square', 0.08, 165, 0.1); this.noise(0.1, 0.12, 900, 300, 0.12); break;
      case 'boat': this.tone(110, 0.5, 'sawtooth', 0.08, 98); this.tone(147, 0.5, 'sawtooth', 0.05, 130, 0.05); break;
      case 'launch': this.noise(1.1, 0.18, 400, 3500, 0, 2, 'bandpass'); this.tone(150, 0.9, 'sawtooth', 0.05, 600); break;
      case 'boom': this.noise(0.5, 0.3, 1500, 60); this.tone(90, 0.35, 'square', 0.12, 40); break;
      case 'nuke':
        this.noise(0.25, 0.5, 6000, 1500); this.noise(3.2, 0.55, 900, 25, 0.05); this.tone(60, 2.5, 'sine', 0.4, 22, 0.02);
        this.tone(45, 2.8, 'triangle', 0.3, 20, 0.2); break;
      case 'intercept': this.tone(1600, 0.08, 'square', 0.08, 2400); this.noise(0.25, 0.2, 3000, 300, 0.05); break;
      case 'alarm': for (let i = 0; i < 3; i++) { this.tone(880, 0.18, 'square', 0.09, null, i * 0.4); this.tone(660, 0.18, 'square', 0.09, null, i * 0.4 + 0.2); } break;
      case 'research': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, 'square', 0.08, null, i * 0.08)); break;
      case 'ally': [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.15, 'triangle', 0.12, null, i * 0.09)); break;
      case 'betray': [587, 466, 392, 311].forEach((f, i) => this.tone(f, 0.18, 'sawtooth', 0.08, null, i * 0.12)); break;
      case 'elim': this.noise(0.3, 0.2, 800, 100); [330, 262, 196].forEach((f, i) => this.tone(f, 0.2, 'square', 0.08, null, i * 0.12)); break;
      case 'flag': this.tone(330, 0.08, 'square', 0.1); this.tone(440, 0.08, 'square', 0.1, null, 0.08); this.tone(660, 0.2, 'square', 0.1, null, 0.16); this.noise(0.15, 0.15, 600, 100, 0.25); break;
      case 'win': [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.2, 'square', 0.1, null, i * 0.14)); break;
      case 'lose': [392, 370, 349, 330, 262].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.13, null, i * 0.3)); break;
      case 'train': this.tone(700, 0.08, 'square', 0.04); this.tone(560, 0.12, 'square', 0.04, null, 0.1); break;
      case 'tick': this.tone(1200, 0.02, 'square', 0.04); break;
      case 'laser': this.tone(2400, 0.6, 'sawtooth', 0.07, 300); this.tone(1800, 0.5, 'square', 0.04, 200, 0.05); this.noise(0.6, 0.12, 5000, 800, 0.1); break;
      case 'emp': this.tone(60, 0.8, 'sawtooth', 0.12, 30); this.tone(3000, 0.3, 'square', 0.05, 200); this.noise(0.5, 0.12, 6000, 200, 0.05); break;
      case 'plane': this.tone(180, 0.7, 'sawtooth', 0.05, 220); this.noise(0.7, 0.07, 1200, 900, 0); break;
      case 'spy': [740, 622, 740, 622, 494].forEach((f, i) => this.tone(f, 0.1, 'triangle', 0.08, null, i * 0.09)); break;
    }
  }
};
