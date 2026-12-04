// Hazards: the asteroid belt and the radiation storms. The richest sites sit
// deepest in them, so every route weighs pay against hull.

import { HAZARD, SHIP } from './config.js';
import { distance } from './navigation.js';
import { damageShip } from './ship.js';

/** Drift the rocks slowly around the star; they never sit still. */
export function updateAsteroids(asteroids, dt) {
  for (const rock of asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
  }
}

/**
 * Collisions, once a tick. A slow brush mines (see resources.js); a fast hit
 * costs hull and bounces the ship off. Returns the hit, if any.
 */
export function checkAsteroidCollision(ship, asteroids) {
  const speed = Math.hypot(ship.vx, ship.vy);
  for (const rock of asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    if (d >= rock.radius + SHIP.radius) continue;
    if (speed <= HAZARD.asteroidDamageSpeed) return null;
    const damage = (speed - HAZARD.asteroidDamageSpeed) * HAZARD.asteroidDamageScale;
    const lost = damageShip(ship, damage);
    // Bounce away from the rock so one hit cannot chain into the next.
    const nx = (ship.x - rock.x) / (d || 1);
    const ny = (ship.y - rock.y) / (d || 1);
    ship.x = rock.x + nx * (rock.radius + SHIP.radius + 2);
    ship.y = rock.y + ny * (rock.radius + SHIP.radius + 2);
    const along = ship.vx * nx + ship.vy * ny;
    if (along < 0) {
      ship.vx -= 1.7 * along * nx;
      ship.vy -= 1.7 * along * ny;
    }
    return { rock, damage, lost };
  }
  return null;
}

/** Radiation: inside a storm the hull ticks down and the alarm sounds. */
export function checkRadiation(ship, zones, dt) {
  for (const zone of zones) {
    if (distance(ship.x, ship.y, zone.x, zone.y) <= zone.radius) {
      const lost = damageShip(ship, HAZARD.radiationDrainPerSecond * dt);
      return { zone, lost };
    }
  }
  return null;
}

/** True when the ship sits inside any storm. */
export function inRadiation(ship, zones) {
  return zones.some((z) => distance(ship.x, ship.y, z.x, z.y) <= z.radius);
}
