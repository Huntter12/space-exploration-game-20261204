// physics.js — Newtonian thrust, drift, braking and collisions.
// The ship never stops on its own: thrust accelerates, drag only softens it.

import { TUNING } from './config.js';

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Clamp a value. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Wrap an angle to [-PI, PI]. */
export function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Step the ship one frame.
 * input: { thrust, left, right, brake } booleans.
 * Returns flags the caller uses for sound and trail particles.
 */
export function stepShip(ship, input, dt) {
  const out = { thrusting: false, braking: false, burned: 0 };
  if (input.left) ship.angle -= TUNING.turnRate * dt;
  if (input.right) ship.angle += TUNING.turnRate * dt;

  // Thrust steers with the mouse too: the ship points at the beacon while
  // thrusting with W / Up, which feels like flying toward a chosen heading.
  if (input.thrust) {
    const ax = Math.cos(ship.angle) * TUNING.thrustAccel;
    const ay = Math.sin(ship.angle) * TUNING.thrustAccel;
    ship.vx += ax * dt;
    ship.vy += ay * dt;
    out.thrusting = true;
    out.burned = TUNING.fuelBurnPerSecond * dt;
  }
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const nx = ship.vx / speed;
      const ny = ship.vy / speed;
      const dec = Math.min(speed, TUNING.brakeAccel * dt);
      ship.vx -= nx * dec;
      ship.vy -= ny * dec;
      out.braking = true;
      out.burned = TUNING.fuelBurnBrake * dt;
    }
  }
  // Gentle drag keeps top speed bounded without ever killing drift outright.
  const dragK = Math.exp(-TUNING.drag * dt);
  ship.vx *= dragK;
  ship.vy *= dragK;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > TUNING.maxSpeed) {
    ship.vx = (ship.vx / speed) * TUNING.maxSpeed;
    ship.vy = (ship.vy / speed) * TUNING.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return out;
}

/** Current speed in world units per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/**
 * Keep the ship out of a solid body (planet or star). Pushes the ship out
 * along the contact normal, kills the inward velocity and reports the hit.
 */
export function collideCircle(ship, cx, cy, radius) {
  const d = dist(ship.x, ship.y, cx, cy);
  const min = radius + 26; // ship nose radius
  if (d >= min || d === 0) return null;
  const nx = (ship.x - cx) / d;
  const ny = (ship.y - cy) / d;
  ship.x = cx + nx * min;
  ship.y = cy + ny * min;
  const inward = ship.vx * nx + ship.vy * ny;
  if (inward < 0) {
    ship.vx -= nx * inward * 1.6; // bounce, slightly damped
    ship.vy -= ny * inward * 1.6;
  }
  return { nx, ny, impact: Math.abs(inward) };
}

/** Point inside a circle test, used for storms and the belt. */
export function insideCircle(x, y, cx, cy, r) {
  return dist(x, y, cx, cy) < r;
}
