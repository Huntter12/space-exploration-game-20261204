// render.js — canvas orchestration: the layered nebula, the starfield, the
// star, and the draw order of the whole scene. The background is never a
// flat black void: three soft colour washes, 200+ stars, distant spirals.

import { mulberry32, hashString } from './planets.js';
import { drawPlanet } from './planets.js';
import { drawBelt, drawWreck, drawStation, drawStorm } from './sites.js';
import { drawShip, drawTrail, drawBeacon } from './ship.js';
import { drawScan } from './scan.js';
import { drawRoute } from './route.js';
import { WORLD } from './config.js';

/** Build the background once from the seed: stars, spirals and nebula washes. */
export function buildBackground(seed) {
  // Stars live in a repeating tile so the sky is equally dense everywhere:
  // one tile holds 110 stars; each tile's seed is hashed from its grid
  // position, so neighbouring tiles differ but every tile is reproducible.
  const tile = { w: 1500, h: 900, stars: 110 };
  const spirals = [];
  const rng = mulberry32(seed ^ hashString('sky'));
  for (let i = 0; i < 8; i++) {
    spirals.push({
      x: (rng() - 0.5) * 7200,
      y: (rng() - 0.5) * 7200,
      r: 90 + rng() * 160,
      rot: rng() * Math.PI,
      tint: rng(),
    });
  }
  // Nebula washes: fixed world anchors spread across the whole system, so
  // every region of space has colour behind it — never a flat black void.
  const washes = [
    { x: -1400, y: -900, r: 2400, color: '112, 60, 180' },   // deep violet
    { x: 1700, y: 1100, r: 2200, color: '30, 140, 130' },    // teal
    { x: 600, y: -1900, r: 2000, color: '170, 70, 40' },     // rust
    { x: -2200, y: 1600, r: 1900, color: '60, 80, 170' },    // indigo
    { x: -2600, y: -2400, r: 2100, color: '140, 50, 120' },  // magenta dusk
    { x: 2600, y: -2200, r: 2000, color: '40, 130, 110' },   // emerald
    { x: 2900, y: 2400, r: 2100, color: '160, 90, 50' },     // ember
    { x: -600, y: 2600, r: 1900, color: '80, 60, 160' },     // violet deep
  ];
  return { seed, tile, spirals, washes };
}

/** Stars of one tile: deterministic from the tile's grid position. */
function tileStars(seed, tx, ty, tile) {
  const rng = mulberry32((seed ^ Math.imul(tx + 100, 73856093) ^ Math.imul(ty + 100, 19349663)) >>> 0);
  const stars = [];
  for (let i = 0; i < tile.stars; i++) {
    stars.push({
      x: rng() * tile.w,
      y: rng() * tile.h,
      r: 0.6 + rng() * rng() * 2.2,
      a: 0.35 + rng() * 0.65,
      tint: rng(),
      twinkle: rng() * Math.PI * 2,
    });
  }
  return stars;
}

/** Camera: world centre + zoom for this frame. */
export function cameraFor(state, w, h) {
  if (state.shotCamera) {
    // A staged shot keeps its centre and zoom, but always takes the real
    // viewport size: v2's shots carried w/h 1280x480 into a 1280x720 frame,
    // so the background only ever painted the top band and the additive
    // nebula washes accumulated to white below it (verified by pixel reads).
    return { ...state.shotCamera, w, h };
  }
  return {
    x: state.ship.x,
    y: state.ship.y,
    zoom: WORLD.cameraZoom,
    w, h,
  };
}

/** World -> screen transform helpers. */
export function worldToScreen(cam, wx, wy) {
  return {
    x: (wx - cam.x) * cam.zoom + cam.w / 2,
    y: (wy - cam.y) * cam.zoom + cam.h / 2,
  };
}

/** Draw the background inside the camera view. */
function drawBackground(ctx, bg, cam, time) {
  const w = cam.w;
  const h = cam.h;
  // Deep blue-black base with a subtle vertical gradient.
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#050914');
  base.addColorStop(0.5, '#03060f');
  base.addColorStop(1, '#070a18');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Nebula washes (world-anchored, screen-space gradient, additive).
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const wash of bg.washes) {
    const s = worldToScreen(cam, wash.x, wash.y);
    const r = wash.r * cam.zoom;
    if (s.x + r < 0 || s.x - r > w || s.y + r < 0 || s.y - r > h) continue;
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
    g.addColorStop(0, `rgba(${wash.color}, 0.24)`);
    g.addColorStop(0.6, `rgba(${wash.color}, 0.10)`);
    g.addColorStop(1, `rgba(${wash.color}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
  }
  // Screen-space colour floor: two faint washes with a slow parallax drift,
  // so no frame is ever a flat void even between the world washes.
  const px = -cam.x * 0.02;
  const py = -cam.y * 0.02;
  const floor = [
    { x: w * 0.22 + px, y: h * 0.2 + py, r: w * 0.42, color: '110, 70, 190' },
    { x: w * 0.8 + px, y: h * 0.85 + py, r: w * 0.4, color: '30, 130, 130' },
  ];
  for (const f of floor) {
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
    g.addColorStop(0, `rgba(${f.color}, 0.07)`);
    g.addColorStop(1, `rgba(${f.color}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
  }
  ctx.restore();

  // Distant spiral smudges.
  ctx.save();
  for (const sp of bg.spirals) {
    const s = worldToScreen(cam, sp.x, sp.y);
    const r = sp.r * cam.zoom;
    if (s.x + r < 0 || s.x - r > w || s.y + r < 0 || s.y - r > h) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(sp.rot);
    ctx.scale(1, 0.45);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    const tint = sp.tint < 0.5 ? '150, 170, 255' : '255, 200, 160';
    g.addColorStop(0, `rgba(${tint}, 0.10)`);
    g.addColorStop(1, `rgba(${tint}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Stars, tiled across the view so the sky is equally dense everywhere,
  // with a slow twinkle.
  const tile = bg.tile;
  const x0 = Math.floor((cam.x - w / 2 / cam.zoom) / tile.w);
  const x1 = Math.floor((cam.x + w / 2 / cam.zoom) / tile.w);
  const y0 = Math.floor((cam.y - h / 2 / cam.zoom) / tile.h);
  const y1 = Math.floor((cam.y + h / 2 / cam.zoom) / tile.h);
  for (let tx = x0; tx <= x1; tx++) {
    for (let ty = y0; ty <= y1; ty++) {
      for (const st of tileStars(bg.seed, tx, ty, tile)) {
        const s = worldToScreen(cam, tx * tile.w + st.x, ty * tile.h + st.y);
        if (s.x < -4 || s.x > w + 4 || s.y < -4 || s.y > h + 4) continue;
        const tw = 0.75 + Math.sin(time * 1.3 + st.twinkle) * 0.25;
        const a = st.a * tw;
        const col = st.tint < 0.55 ? '255, 255, 255'
          : st.tint < 0.75 ? '170, 210, 255'
          : st.tint < 0.9 ? '255, 220, 170' : '255, 180, 160';
        ctx.fillStyle = `rgba(${col}, ${a})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, st.r, 0, Math.PI * 2);
        ctx.fill();
        if (st.r > 2) {
          ctx.fillStyle = `rgba(${col}, ${a * 0.35})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, st.r * 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

/** Draw the star Emberline Prime with its glow and flare. */
function drawStar(ctx, cam, time) {
  const s = worldToScreen(cam, 0, 0);
  const r = WORLD.starRadius * cam.zoom;
  if (s.x + r * 4 < 0 || s.x - r * 4 > cam.w || s.y + r * 4 < 0 || s.y - r * 4 > cam.h) return;
  ctx.save();
  const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r * 3.2);
  g.addColorStop(0, 'rgba(255, 210, 130, 0.95)');
  g.addColorStop(0.25, 'rgba(255, 150, 60, 0.55)');
  g.addColorStop(1, 'rgba(255, 120, 50, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 3.2, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
  core.addColorStop(0, '#fff3d0');
  core.addColorStop(0.6, '#ffb347');
  core.addColorStop(1, '#ff7a2a');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Slow solar flare arcs.
  ctx.strokeStyle = 'rgba(255, 200, 120, 0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const a = time * 0.25 + i * 2.1;
    ctx.beginPath();
    ctx.arc(s.x, s.y, r * (1.15 + 0.1 * Math.sin(time + i)), a, a + 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Render one frame of the game world. `state` carries everything main.js
 * owns; `cam` is the camera for this frame. Chart rendering is separate.
 */
export function renderWorld(ctx, state, cam, time) {
  const w = cam.w;
  const h = cam.h;
  drawBackground(ctx, state.background, cam, time);
  drawStar(ctx, cam, time);

  // World-space drawing.
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const view = {
    x0: cam.x - w / 2 / cam.zoom - 100,
    x1: cam.x + w / 2 / cam.zoom + 100,
    y0: cam.y - h / 2 / cam.zoom - 100,
    y1: cam.y + h / 2 / cam.zoom + 100,
  };

  // Storms sit behind everything (they are regions, not objects).
  for (const s of state.storms) drawStorm(ctx, s, time);
  // Belt rocks.
  drawBelt(ctx, state.rocks, view);
  // Planets, far to near so nearer discs overlap nicely.
  const sorted = [...state.planets].sort((a, b) => {
    const da = Math.hypot(a.x - cam.x, a.y - cam.y);
    const db = Math.hypot(b.x - cam.x, b.y - cam.y);
    return db - da;
  });
  for (const p of sorted) {
    if (p.x + p.radius < view.x0 || p.x - p.radius > view.x1 ||
        p.y + p.radius < view.y0 || p.y - p.radius > view.y1) continue;
    drawPlanet(ctx, p, time);
  }
  // Stations and wrecks.
  for (const st of state.stations) drawStation(ctx, st, time);
  for (const wr of state.wrecks) drawWreck(ctx, wr, time);
  // Mining beam: ship to the nearest rock while mining.
  if (state.mining && state.miningRock) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255, 200, 90, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(state.miningRock.x, state.miningRock.y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 230, 150, 0.55)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(state.miningRock.x, state.miningRock.y);
    ctx.stroke();
    // Impact glow where the beam bites the rock.
    ctx.fillStyle = 'rgba(255, 210, 110, 0.9)';
    ctx.beginPath();
    ctx.arc(state.miningRock.x, state.miningRock.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  drawTrail(ctx, state.ship);
  drawShip(ctx, state.ship, time);
  drawBeacon(ctx, state.ship.beacon, time);
  // Scan ring and label.
  drawScan(ctx, state.scan, time);

  // World-space site labels: name + kind, small, only when near the view.
  ctx.save();
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const body of [...state.planets, ...state.wrecks, ...state.stations]) {
    if (body.x < view.x0 || body.x > view.x1 || body.y < view.y0 || body.y > view.y1) continue;
    const labelY = body.y + body.radius + 20;
    ctx.fillStyle = 'rgba(3, 8, 16, 0.6)';
    const text = `${body.name}  ·  ${body.kind}`;
    const tw = ctx.measureText(text).width;
    ctx.fillRect(body.x - tw / 2 - 5, labelY - 11, tw + 10, 16);
    ctx.fillStyle = '#c8dde4';
    ctx.fillText(text, body.x, labelY + 1);
  }
  ctx.restore();

  ctx.restore();

  // Plotted course (screen space, over the world): the route decision,
  // drawn. Needs the camera's screen transform, so it runs after the
  // world block restores the transform.
  if (state.ship.beacon) {
    drawRoute(ctx, state.ship, state.ship.beacon,
      (wx, wy) => worldToScreen(cam, wx, wy), w, h, time);
  }

  // Screen-space vignette: softens the frame edges.
  const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, h * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,10,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}
