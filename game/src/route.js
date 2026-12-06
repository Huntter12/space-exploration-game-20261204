// route.js — route planning: the priced leg from the ship to its beacon,
// and the next unscanned target. This is the feature that makes the route
// decision visible: a dashed course line with a fuel-priced leg label, and
// a NEXT line in the HUD. The leg cost is an honest cruise estimate
// (TUNING.legFuelPerUnit), always shown with a "~".

import { TUNING } from './config.js';
import { dist } from './physics.js';

/** Estimated fuel for a leg of `d` world units at cruise. */
export function legFuel(d) {
  return Math.max(1, Math.round(d * TUNING.legFuelPerUnit));
}

/**
 * H4: the next move, ranked by VALUE, not just distance. A rich world
 * (value 3) outranks a nearer poor one, so each discovery re-ranks the
 * route: score = value * 1500 - distance. The HUD's NEXT line and the
 * chart's NEXT callout both read this, so the next move is always named.
 * Returns { name, kind, dist, pct, value } or null when complete.
 */
export function nextTarget(state) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of state.planets) {
    if (p.scanProgress >= 100) continue;
    const d = Math.max(0, dist(state.ship.x, state.ship.y, p.x, p.y) - p.radius);
    const score = (p.value || 1) * 1500 - d;
    if (score > bestScore) {
      bestScore = score;
      best = { name: p.name, kind: p.kind, dist: d, pct: p.scanProgress, value: p.value || 1 };
    }
  }
  for (const w of state.wrecks) {
    if (w.recovered) continue;
    const d = Math.max(0, dist(state.ship.x, state.ship.y, w.x, w.y) - w.radius);
    // A wreck pays an artifact AND salvage fuel, so it ranks like a
    // value-2 world: worth a detour when it is close.
    const score = 2 * 1500 - d;
    if (score > bestScore) {
      bestScore = score;
      best = { name: w.name, kind: w.kind, dist: d, pct: w.scanProgress, value: 2 };
    }
  }
  return best;
}

/**
 * Clip a segment to the viewport rectangle, returning its visible endpoints
 * (or null when it never enters the frame). Parametric clipping, so the leg
 * label can sit on the part of the course the player can actually see.
 */
function clipToView(x0, y0, x1, y1, w, h) {
  let t0 = 0;
  let t1 = 1;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const edges = [
    [-dx, x0], [dx, w - x0], [-dy, y0], [dy, h - y0],
  ];
  for (const [p, q] of edges) {
    if (p === 0) { if (q < 0) return null; continue; }
    const r = q / p;
    if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
    else { if (r < t0) return null; if (r < t1) t1 = r; }
  }
  if (t0 > t1) return null;
  return [x0 + dx * t0, y0 + dy * t0, x0 + dx * t1, y0 + dy * t1];
}

/**
 * Draw the plotted course ship -> beacon in screen space, with a leg label
 * at the middle of the visible stretch: `LEG 412u · ~5 FUEL`. The label is
 * clamped into the central band of the frame, clear of the DOM HUD panels,
 * and pushed below the banner zone when it would land on a banner.
 * `toScreen` converts world to screen coordinates for this camera.
 */
export function drawRoute(ctx, ship, beacon, toScreen, w, h, time) {
  if (!beacon) return;
  const a = toScreen(ship.x, ship.y);
  const b = toScreen(beacon.x, beacon.y);
  const leg = Math.round(dist(ship.x, ship.y, beacon.x, beacon.y));
  const label = `LEG ${leg.toLocaleString('en-US')}u  ·  ~${legFuel(leg)} FUEL`;

  ctx.save();
  // Course line: dashed cyan, drawn over the world so the route reads even
  // where it crosses a planet's face.
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -time * 24;
  ctx.strokeStyle = 'rgba(120, 230, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Label on the middle of the visible stretch of the course.
  const vis = clipToView(a.x, a.y, b.x, b.y, w, h);
  if (vis) {
    let lx = (vis[0] + vis[2]) / 2;
    let ly = (vis[1] + vis[3]) / 2;
    lx = Math.max(90, Math.min(w - 90, lx));
    ly = Math.max(165, Math.min(h - 120, ly));
    // A banner owns the centre of the frame; never print on top of it.
    if (lx > 400 && lx < 880 && ly > 170 && ly < 340) ly = 365;
    ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(label).width + 22;
    ctx.fillStyle = 'rgba(4, 12, 20, 0.82)';
    ctx.fillRect(lx - tw / 2, ly - 14, tw, 28);
    ctx.strokeStyle = 'rgba(120, 230, 255, 0.65)';
    ctx.lineWidth = 1;
    ctx.strokeRect(lx - tw / 2, ly - 14, tw, 28);
    ctx.fillStyle = '#bdf3ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx, ly + 1);
  }
  ctx.restore();
}
