// The survey ship: Newtonian thrust and drift. Fuel pays for every burn,
// so a route is a decision, not a straight line.

import { SHIP } from './config.js';

/** A fresh ship, parked beside Veyra Station with a full tank. */
export function createShip(homeX, homeY) {
  return {
    x: homeX, y: homeY, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.startFuel, hull: SHIP.startHull, minerals: 0, artifacts: 0,
    thrusting: false, braking: false, trail: [],
  };
}

/**
 * Step the ship one tick. `input` carries turn (-1/0/1), thrust, brake booleans.
 * Returns the fuel burned this tick, so the caller can log a dry tank.
 */
export function stepShip(ship, input, dt) {
  let burned = 0;
  if (input.turn !== 0) ship.angle += input.turn * SHIP.turn * dt;
  ship.thrusting = false;
  ship.braking = false;
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    burned += SHIP.thrustFuelPerSecond * dt;
    ship.thrusting = true;
  }
  if (input.brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, SHIP.brake * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
      burned += SHIP.brakeFuelPerSecond * dt;
      ship.braking = true;
    }
  }
  // Gentle drag keeps drift honest without ever stopping the ship dead.
  const drag = Math.max(0, 1 - SHIP.driftDrag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The system edge is a hard wall: the survey ends at the chart's edge.
  const edge = 3400;
  const dist = Math.hypot(ship.x, ship.y);
  if (dist > edge) {
    ship.x = (ship.x / dist) * edge;
    ship.y = (ship.y / dist) * edge;
    ship.vx *= -0.4;
    ship.vy *= -0.4;
  }
  ship.fuel = Math.max(0, ship.fuel - burned);
  if (ship.thrusting) {
    ship.trail.push({ x: ship.x - Math.cos(ship.angle) * 18, y: ship.y - Math.sin(ship.angle) * 18, life: 0.5 });
  }
  for (let i = ship.trail.length - 1; i >= 0; i -= 1) {
    ship.trail[i].life -= dt;
    if (ship.trail[i].life <= 0) ship.trail.splice(i, 1);
  }
  return burned;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Damage the hull; returns true when the ship is lost. */
export function damageShip(ship, amount) {
  ship.hull = Math.max(0, ship.hull - amount);
  return ship.hull <= 0;
}

export function repairShip(ship, amount) {
  ship.hull = Math.min(SHIP.hullMax, ship.hull + amount);
}

export function refuelShip(ship, amount) {
  ship.fuel = Math.min(SHIP.fuelCapacity, ship.fuel + amount);
}
