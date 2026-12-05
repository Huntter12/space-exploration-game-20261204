// audio.js — small WebAudio bleeps: thrust hum, scan ticks, discovery
// chimes, low-hull warning. Oscillator-based only, no audio files, and
// nothing here ever blocks play: every call is guarded.

let ctx = null;
let thrustNodes = null;
let warnTimer = 0;

/** Lazily create the audio context on the first user gesture. */
export function ensureAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  } catch (_e) {
    ctx = null;
  }
}

/** Resume after a gesture (autoplay policy). Safe to call any time. */
export function resumeAudio() {
  ensureAudio();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

function beep(freq, dur, type, gain, when) {
  if (!ctx) return;
  try {
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.08, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  } catch (_e) { /* sound never blocks play */ }
}

/** Short tick while a scan advances. */
export function scanTick() {
  beep(880, 0.07, 'square', 0.035);
}

/** Discovery chime: three rising notes. */
export function discoveryChime() {
  beep(523.25, 0.16, 'sine', 0.09);
  beep(659.25, 0.16, 'sine', 0.09, 0.12);
  beep(783.99, 0.3, 'sine', 0.1, 0.24);
}

/** Planet fully surveyed: a soft two-note confirmation. */
export function surveyChime() {
  beep(440, 0.12, 'sine', 0.07);
  beep(587.33, 0.2, 'sine', 0.07, 0.1);
}

/** Docked clunk + refuel hum start. */
export function dockSound() {
  beep(180, 0.12, 'triangle', 0.09);
  beep(120, 0.18, 'triangle', 0.08, 0.1);
}

/** Low-hull warning pulse, throttled by the caller to about once a second. */
export function warningPulse(now) {
  if (now - warnTimer < 0.9) return;
  warnTimer = now;
  beep(220, 0.18, 'sawtooth', 0.05);
  beep(185, 0.18, 'sawtooth', 0.05, 0.2);
}

/** Thrust hum: a low oscillator whose gain follows thrusting. */
export function setThrustHum(thrusting) {
  if (!ctx) return;
  try {
    if (thrusting && !thrustNodes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(52, ctx.currentTime);
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.045, ctx.currentTime + 0.08);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start();
      thrustNodes = { osc, g };
    } else if (!thrusting && thrustNodes) {
      const { osc, g } = thrustNodes;
      thrustNodes = null;
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.1);
      osc.stop(ctx.currentTime + 0.15);
    }
  } catch (_e) { /* sound never blocks play */ }
}
