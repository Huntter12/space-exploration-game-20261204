// ship.js — the survey ship SS Meridian: state, drawing, engine flame,
// thrust trail and beacon. The silhouette is a swept delta, light hull with
// teal trim, drawn ~70 px long at zoom 1 so it reads as a ship, not a speck.

/** Fresh ship state at the spawn point. */
export function createShip(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    angle: spawn.angle,
    // beacon: {x, y} world target set by mouse click, or null
    beacon: null,
    trail: [], // {x, y, life} fading exhaust particles
    flame: 0,  // 0..1 animated flame size, eased toward thrusting
  };
}

import { WORLD } from './config.js';

/** Push exhaust particles while thrusting; age and drop the old ones. */
export function updateTrail(ship, thrusting, dt) {
  if (thrusting) {
    // Trail starts at the tail of the (2x) hull, so it reads as one plume.
    const bx = ship.x - Math.cos(ship.angle) * 34 * WORLD.shipScale;
    const by = ship.y - Math.sin(ship.angle) * 34 * WORLD.shipScale;
    for (let i = 0; i < 3; i++) {
      ship.trail.push({
        x: bx + (Math.random() - 0.5) * 10,
        y: by + (Math.random() - 0.5) * 10,
        life: 0.9,
        max: 0.9,
      });
    }
  }
  for (let i = ship.trail.length - 1; i >= 0; i--) {
    const p = ship.trail[i];
    p.life -= dt;
    if (p.life <= 0) ship.trail.splice(i, 1);
  }
  if (ship.trail.length > 140) ship.trail.splice(0, ship.trail.length - 140);
  ship.flame += ((thrusting ? 1 : 0) - ship.flame) * Math.min(1, dt * 10);
}

/** Draw the thrust trail (world space, additive). */
export function drawTrail(ctx, ship) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of ship.trail) {
    const a = (p.life / p.max) * 0.6;
    ctx.fillStyle = `rgba(90, 220, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (2.5 + (1 - p.life / p.max) * 4) * WORLD.shipScale * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draw the ship at its position and heading (world space). */
export function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // The whole sprite scales: hull, flame and lights together, so the ship
  // reads as one vessel ~140 px long at zoom 1 instead of a 70 px speck.
  ctx.scale(WORLD.shipScale, WORLD.shipScale);

  // Engine flame: flickering teal-orange tongue behind the hull.
  if (ship.flame > 0.05) {
    const flick = 1 + Math.sin(time * 47) * 0.18 + Math.sin(time * 31) * 0.12;
    const len = 34 * ship.flame * flick;
    const grad = ctx.createLinearGradient(-30, 0, -30 - len, 0);
    grad.addColorStop(0, 'rgba(255, 200, 120, 0.95)');
    grad.addColorStop(0.45, 'rgba(80, 220, 255, 0.75)');
    grad.addColorStop(1, 'rgba(80, 220, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-28, -7);
    ctx.lineTo(-30 - len, 0);
    ctx.lineTo(-28, 7);
    ctx.closePath();
    ctx.fill();
  }

  // Swept-delta hull: light panels, teal trim, dark keel line.
  ctx.beginPath();
  ctx.moveTo(38, 0);      // nose
  ctx.lineTo(-12, -26);   // port wingtip
  ctx.lineTo(-26, -12);   // port trailing edge
  ctx.lineTo(-18, 0);     // tail notch
  ctx.lineTo(-26, 12);
  ctx.lineTo(-12, 26);
  ctx.closePath();
  ctx.fillStyle = '#dfe9ee';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#2fbfae';
  ctx.stroke();
  // Panel lines and spine.
  ctx.strokeStyle = 'rgba(30, 70, 80, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(-16, 0);
  ctx.moveTo(6, -14);
  ctx.lineTo(-10, -20);
  ctx.moveTo(6, 14);
  ctx.lineTo(-10, 20);
  ctx.stroke();
  // Cockpit canopy.
  ctx.fillStyle = '#12333d';
  ctx.beginPath();
  ctx.ellipse(16, 0, 10, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(140, 235, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(18, 0, 6, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  // Running lights: red port, green starboard, blinking white tail.
  ctx.fillStyle = '#ff5a4a';
  ctx.beginPath(); ctx.arc(-12, -26, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4aff8a';
  ctx.beginPath(); ctx.arc(-12, 26, 2.4, 0, Math.PI * 2); ctx.fill();
  if (Math.sin(time * 6) > 0) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-18, 0, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Draw the navigation beacon (world space): pulsing diamond + line. */
export function drawBeacon(ctx, beacon, time) {
  if (!beacon) return;
  const pulse = 1 + Math.sin(time * 4) * 0.15;
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 230, 255, 0.85)';
  ctx.fillStyle = 'rgba(120, 230, 255, 0.25)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(beacon.x, beacon.y - 12 * pulse);
  ctx.lineTo(beacon.x + 12 * pulse, beacon.y);
  ctx.lineTo(beacon.x, beacon.y + 12 * pulse);
  ctx.lineTo(beacon.x - 12 * pulse, beacon.y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(beacon.x, beacon.y, 20 * pulse, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(120, 230, 255, 0.35)';
  ctx.stroke();
  ctx.restore();
}
