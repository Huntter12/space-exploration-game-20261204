// scan.js — scanning mechanics: hold E near a site and slow, and the scan
// ring answers. Planets scan 0-100% toward total survey; a wreck scanned to
// 100% gives up its artifact.

import { TUNING } from './config.js';
import { dist } from './physics.js';

/** Fresh scan state: no target, no progress. */
export function createScan() {
  return {
    target: null,      // body currently being scanned
    progress: 0,       // % of the current target's scan (planets keep their own)
    active: false,     // ring visible this frame
    tick: 0,           // timer for the scan-tick sound
    justCompleted: null, // body whose scan finished this frame
  };
}

/**
 * Nearest scannable body within scan range of the ship, or null.
 * Wrecks already recovered are not scannable again, and neither is a
 * planet already surveyed to 100%: a finished body must never steal the
 * scan from a wreck parked beside it (v2's Halcyon sat 14u off Veyra's
 * surface, so the scan locked onto the finished giant forever), and
 * re-scanning a finished body fired its survey event every frame.
 */
export function nearestScannable(ship, bodies) {
  let best = null;
  let bestD = Infinity;
  for (const b of bodies) {
    if (b.scanKind === 'wreck' && b.recovered) continue;
    if (b.scanProgress >= 100) continue;
    const d = dist(ship.x, ship.y, b.x, b.y) - b.radius;
    if (d < TUNING.scanRangePad && d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

/**
 * Advance scanning one frame. Returns an event object when something
 * noteworthy happens (completed scan, artifact recovered).
 * `wantScan` is true while E is held. `speed` is the ship's current speed.
 */
export function stepScan(scan, ship, bodies, wantScan, speed, dt, onTick) {
  scan.justCompleted = null;
  const target = nearestScannable(ship, bodies);
  const inRange = target !== null;
  const slowEnough = speed <= TUNING.scanMaxSpeed;
  scan.active = inRange && slowEnough && wantScan;

  if (!scan.active) {
    // Keep the ring on the target while the player sits in range, even
    // between key presses, so the frame always shows what can be scanned.
    if (inRange && slowEnough) {
      scan.target = target;
      scan.progress = target.scanProgress;
    } else {
      scan.target = target;
      scan.progress = target ? target.scanProgress : 0;
    }
    return null;
  }

  scan.target = target;
  scan.progress = target.scanProgress + TUNING.scanRatePerSecond * dt;
  target.scanProgress = Math.min(100, scan.progress);
  scan.tick += dt;
  if (scan.tick >= 0.45) {
    scan.tick = 0;
    if (onTick) onTick();
  }
  if (target.scanProgress >= 100) {
    target.scanProgress = 100;
    scan.justCompleted = target;
    scan.progress = 100;
    scan.active = false;
    scan.target = null;
    return { type: target.scanKind === 'wreck' ? 'artifact' : 'surveyed', body: target };
  }
  return null;
}

/** Draw the scan ring, progress arc and label around the target. */
export function drawScan(ctx, scan, time) {
  const target = scan.target;
  if (!target) return;
  const r = target.radius + 26;
  const pulse = 1 + Math.sin(time * 5) * 0.03;
  ctx.save();
  ctx.translate(target.x, target.y);
  // Expanding ping ring while actively scanning.
  if (scan.active) {
    const phase = (time * 0.9) % 1;
    ctx.strokeStyle = `rgba(110, 230, 255, ${0.55 * (1 - phase)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, (r + 14) * (0.85 + phase * 0.35), 0, Math.PI * 2);
    ctx.stroke();
  }
  // Base ring.
  ctx.strokeStyle = scan.active ? 'rgba(120, 235, 255, 0.9)' : 'rgba(120, 235, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
  ctx.stroke();
  // Progress arc.
  const frac = Math.max(0, Math.min(1, scan.progress / 100));
  if (frac > 0) {
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, r * pulse + 6, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
  // Ticks around the ring.
  ctx.strokeStyle = 'rgba(180, 240, 255, 0.7)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r1 = r * pulse + 12;
    const r2 = r * pulse + 18;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.restore();

  // Label above the target, in screen-stable world text.
  const label = scan.active
    ? `SCANNING ${target.name.toUpperCase()} — ${Math.floor(scan.progress)}%`
    : `${target.name.toUpperCase()} — ${Math.floor(target.scanProgress)}%  ·  HOLD E`;
  ctx.save();
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(label).width + 20;
  const lx = target.x - w / 2;
  const ly = target.y - target.radius - 52;
  ctx.fillStyle = 'rgba(4, 12, 20, 0.78)';
  ctx.fillRect(lx, ly, w, 26);
  ctx.strokeStyle = 'rgba(120, 235, 255, 0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(lx, ly, w, 26);
  ctx.fillStyle = scan.active ? '#bdf3ff' : '#9fd8e8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, target.x, ly + 13.5);
  ctx.restore();
}
