// Resources: fuel, minerals and artifacts. Fuel is the route's price,
// minerals are the belt's pay, artifacts are the wrecks' prize.

import { FUEL, HAZARD, SHIP } from './config.js';
import { distance } from './navigation.js';
import { refuelShip, repairShip } from './ship.js';

/**
 * Refuelling, once a tick. Scooping skim the gas giant's upper air at low speed;
 * docking sits beside a station at low speed. Returns what happened, if anything.
 */
export function updateRefuel(ship, sites, dt) {
  for (const site of sites) {
    if (!site.fuelSource) continue;
    const d = distance(ship.x, ship.y, site.x, site.y);
    if (site.type === 'station') {
      const gap = d - site.radius;
      if (gap <= FUEL.stationRange && Math.hypot(ship.vx, ship.vy) <= FUEL.stationMaxSpeed) {
        refuelShip(ship, FUEL.stationRate * dt);
        repairShip(ship, FUEL.repairRate * dt);
        return { kind: 'docked', site };
      }
    } else if (site.fuelSource) {
      // Gas-giant scoop: inside the scoop band, slow enough to skim.
      const gap = d - site.radius;
      if (gap <= FUEL.scoopRange && Math.hypot(ship.vx, ship.vy) <= FUEL.scoopMaxSpeed) {
        refuelShip(ship, FUEL.scoopRate * dt);
        return { kind: 'scooping', site };
      }
    }
  }
  return null;
}

/**
 * Mining: a slow brush against a rock cracks it open. Fast hits are hazards,
 * handled in hazards.js; this is the gentle, profitable contact.
 */
export function tryMine(ship, asteroids) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > HAZARD.asteroidDamageSpeed) return null;
  for (let i = 0; i < asteroids.length; i += 1) {
    const rock = asteroids[i];
    if (distance(ship.x, ship.y, rock.x, rock.y) < rock.radius + SHIP.radius + 4) {
      asteroids.splice(i, 1);
      ship.minerals += HAZARD.mineralPerRock;
      return { rock, gained: HAZARD.mineralPerRock };
    }
  }
  return null;
}

/** An artifact comes home with its wreck's survey. */
export function recoverArtifact(ship, site) {
  ship.artifacts += 1;
  return site.artifact;
}
