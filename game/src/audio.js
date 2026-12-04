// Sound, synthesised live with WebAudio: no audio assets, no network.
// Engine hum pitched with thrust, scan ping, discovery chime, alarm, impact thud.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.alarmTimer = 0;
  }

  /** Create the context on first user gesture; browsers forbid it before one. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return false;
      this.ctx = new Ctor();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 42;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  /** Engine hum follows thrust: louder and higher while burning. */
  setEngine(thrusting, speed) {
    if (!this.ctx || !this.engineGain) return;
    const target = this.muted ? 0 : thrusting ? 0.05 + Math.min(0.05, speed / 6000) : 0.012;
    this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    this.engineOsc.frequency.setTargetAtTime(42 + speed * 0.12, this.ctx.currentTime, 0.1);
  }

  tone(freq, dur, type, vol, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  scanPing() {
    this.tone(1180, 0.35, 'sine', 0.12);
    this.tone(1760, 0.5, 'sine', 0.07, 0.12);
  }

  discoveryChime() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.7, 'triangle', 0.12, i * 0.09));
  }

  artifactChime() {
    [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.9, 'triangle', 0.11, i * 0.1));
  }

  thud() {
    this.tone(70, 0.25, 'sine', 0.25);
    this.tone(48, 0.3, 'square', 0.1);
  }

  alarm(dt) {
    if (!this.ctx || this.muted) return;
    this.alarmTimer -= dt;
    if (this.alarmTimer <= 0) {
      this.alarmTimer = 0.9;
      this.tone(880, 0.18, 'square', 0.05);
      this.tone(660, 0.18, 'square', 0.05, 0.2);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }
}
