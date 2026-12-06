// sites.js — wrecks, refuel stations, the asteroid belt and radiation
// storms. All decoration is seeded, so the belt and the wrecks look the same
// on every load of the same seed.

import { mulberry32, hashString } from './planets.js';
import { BELT } from './config.js';

/** Build the belt's rocks once from the seed: irregular shaded polygons. */
export function buildBelt(seed) {
  const rng = mulberry32(seed ^ hashString('belt'));
  const rocks = [];
  for (let i = 0; i < BELT.count; i++) {
    const a = rng() * Math.PI * 2;
    const rad = BELT.radius + (rng() - 0.5) * BELT.halfWidth * 2;
    const size = BELT.rockMin + rng() * (BELT.rockMax - BELT.rockMin);
    const verts = [];
    const n = 7 + Math.floor(rng() * 4);
    for (let v = 0; v < n; v++) {
      const va = (v / n) * Math.PI * 2;
      const vr = size * (0.65 + rng() * 0.6);
      verts.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr });
    }
    const tone = 0.5 + rng() * 0.5;
    rocks.push({
      x: Math.cos(a) * rad, y: Math.sin(a) * rad,
      size, verts, rot: rng() * Math.PI * 2,
      tone,
      // warm ore flecks on some rocks, the miner's tell
      ore: rng() < 0.35,
    });
  }
  return rocks;
}

/** Draw one asteroid rock: faceted body, lit edge, ore flecks. */
export function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rot);
  ctx.beginPath();
  rock.verts.forEach((v, i) => (i === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y)));
  ctx.closePath();
  const shade = Math.floor(70 + rock.tone * 60);
  ctx.fillStyle = `rgb(${shade + 18}, ${shade + 4}, ${shade - 12})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 12, 8, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Lit facet on the star-facing side: strong enough to read at a glance.
  ctx.fillStyle = 'rgba(255, 210, 150, 0.38)';
  ctx.beginPath();
  ctx.moveTo(rock.verts[0].x, rock.verts[0].y);
  ctx.lineTo(rock.verts[1].x, rock.verts[1].y);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  if (rock.ore) {
    ctx.fillStyle = 'rgba(255, 190, 80, 0.95)';
    ctx.beginPath();
    ctx.arc(rock.size * 0.2, -rock.size * 0.15, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-rock.size * 0.25, rock.size * 0.3, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draw the whole belt, culling rocks far outside the view. */
export function drawBelt(ctx, rocks, view) {
  for (const rock of rocks) {
    if (view && (rock.x < view.x0 - 60 || rock.x > view.x1 + 60 ||
                 rock.y < view.y0 - 60 || rock.y > view.y1 + 60)) continue;
    drawRock(ctx, rock);
  }
}

/** Draw a derelict wreck: broken angular hulk, girders, blinking beacon. */
export function drawWreck(ctx, wreck, time) {
  ctx.save();
  ctx.translate(wreck.x, wreck.y);
  ctx.rotate(wreck.angleRad ?? -0.5);
  const recovered = wreck.recovered;
  // Broken hull plates — pale enough to read against dark space.
  ctx.fillStyle = recovered ? '#5a6a66' : '#8a7050';
  ctx.strokeStyle = '#241a10';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-34, -10);
  ctx.lineTo(6, -18);
  ctx.lineTo(30, -6);
  ctx.lineTo(12, 6);
  ctx.lineTo(-8, 16);
  ctx.lineTo(-36, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // A torn-off second plate drifting beside the hull.
  ctx.fillStyle = '#6a5638';
  ctx.beginPath();
  ctx.moveTo(34, 14);
  ctx.lineTo(52, 4);
  ctx.lineTo(58, 16);
  ctx.lineTo(40, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Exposed girders.
  ctx.strokeStyle = 'rgba(230, 200, 140, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-20, -12); ctx.lineTo(4, -20);
  ctx.moveTo(-14, 4); ctx.lineTo(16, -8);
  ctx.moveTo(0, 12); ctx.lineTo(24, 2);
  ctx.stroke();
  // Dead portholes.
  ctx.fillStyle = 'rgba(10, 14, 18, 0.9)';
  for (const [px, py] of [[-18, -4], [-6, -8], [8, -2]]) {
    ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  // Beacon: steady amber blink while the artifact waits, green once taken.
  const blink = Math.sin(time * 5) > -0.2;
  const color = recovered ? '#4aff8a' : '#ffb347';
  if (blink) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(-2, -20, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Scan-range hint ring, faint, so the player can see where to sit.
  ctx.strokeStyle = 'rgba(120, 230, 255, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 105, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** Draw a ring refuel station: hub, spokes, docking lights. */
export function drawStation(ctx, station, time) {
  ctx.save();
  ctx.translate(station.x, station.y);
  // Docking-range hint.
  ctx.strokeStyle = 'rgba(90, 220, 160, 0.16)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const spin = time * 0.12;
  ctx.rotate(spin);
  // Ring.
  ctx.strokeStyle = '#9fb8c4';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#2fbfae';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  // Spokes.
  ctx.strokeStyle = '#7d98a6';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
    ctx.lineTo(Math.cos(a) * station.radius, Math.sin(a) * station.radius);
    ctx.stroke();
  }
  // Docking lights around the ring.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const on = Math.sin(time * 3 + i * 1.7) > -0.4;
    ctx.fillStyle = on ? '#7dffb0' : 'rgba(125, 255, 176, 0.25)';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * station.radius, Math.sin(a) * station.radius, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(-spin);
  // Hub.
  ctx.fillStyle = '#dfe9ee';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2fbfae';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#12333d';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw one radiation storm: translucent red-orange wash, flickering edge. */
export function drawStorm(ctx, storm, time) {
  ctx.save();
  ctx.translate(storm.x, storm.y);
  const r = storm.radius;
  const flick = 0.75 + Math.sin(time * 7 + storm.x * 0.01) * 0.12 +
    Math.sin(time * 13.7) * 0.08;
  const g = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
  g.addColorStop(0, `rgba(255, 90, 40, ${0.16 * flick})`);
  g.addColorStop(0.7, `rgba(255, 60, 30, ${0.24 * flick})`);
  g.addColorStop(1, 'rgba(255, 60, 30, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  // Flickering dashed edge.
  ctx.strokeStyle = `rgba(255, 120, 60, ${0.65 * flick})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -time * 26;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Hot core wisps.
  ctx.strokeStyle = `rgba(255, 150, 80, ${0.38 * flick})`;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const a = time * 0.4 + i * 2.1;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, r * 0.22, a, a + 2.4);
    ctx.stroke();
  }
  ctx.restore();
}
