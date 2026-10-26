// All sounds are generated on the fly with the Web Audio API, so there are
// no audio files to download. Phones only allow sound after a tap, so
// unlock() is called on the first touch.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.birdTimer = 3;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 0.8 : 0;
    this.master.connect(ctx.destination);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // a simple echo so gunshots roll across the valley
    this.echo = ctx.createDelay(1);
    this.echo.delayTime.value = 0.34;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'lowpass';
    echoFilter.frequency.value = 900;
    this.echoGain = ctx.createGain();
    this.echoGain.gain.value = 0.3;
    this.echo.connect(echoFilter).connect(this.echoGain);
    this.echoGain.connect(this.echo);
    this.echoGain.connect(this.master);

    // wind: filtered noise, gently swelling
    const wind = ctx.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(this.windGain.gain);
    wind.connect(bp).connect(this.windGain).connect(this.master);
    wind.start();
    lfo.start();
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.8 : 0;
  }

  setAmbience(on) {
    if (this.windGain) this.windGain.gain.setTargetAtTime(on ? 0.04 : 0, this.ctx.currentTime, 0.5);
    this.ambience = on;
  }

  shot(power = 1) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(5000, t);
    f.frequency.exponentialRampToValueAtTime(250, t + 0.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 + power * 0.25, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3 + power * 0.15);
    src.connect(f).connect(g);
    g.connect(this.master);
    g.connect(this.echo);
    src.start(t);
    src.stop(t + 1);

    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.25);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.4 + power * 0.2, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(og).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.35);
  }

  click(freq = 1600, delay = 0, vol = 0.15) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + 0.04);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.06);
  }

  reload(duration) {
    this.click(900, 0.05);
    this.click(700, duration * 0.45);
    this.click(1300, duration * 0.9);
  }

  tone(freq, delay, dur, vol = 0.12, type = 'sine') {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  cash() {
    this.tone(880, 0, 0.15);
    this.tone(1320, 0.1, 0.3);
  }

  hit() {
    this.tone(220, 0.05, 0.08, 0.15, 'triangle');
  }

  bird() {
    const ctx = this.ctx;
    if (!ctx) return;
    const base = 2200 + Math.random() * 1600;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + i * 0.13;
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(base, t);
      o.frequency.exponentialRampToValueAtTime(base * 1.4, t + 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.025, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.1);
    }
  }

  update(dt) {
    if (!this.ctx || !this.ambience) return;
    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = 3 + Math.random() * 7;
      this.bird();
    }
  }
}
