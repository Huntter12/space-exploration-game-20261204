// Screenshot staging (?shot=cover|scan|discovery|map): each scene plays the real
// rules forward from a fresh world, steered by a simple autopilot — turn toward
// the target, burn when aligned, brake when close, hold still and scan in range —
// so the frame is what a short game really looks like, and the seed fixes it.

import { SCAN } from './config.js';
import { distance } from './navigation.js';

const DT = 1 / 60;
const MAX_SECONDS = 150;

function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Steer toward `target`: align, burn, brake, and scan when in range. */
export function autopilot(state, target) {
  const ship = state.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const gap = Math.hypot(dx, dy) - (target.radius || 0);
  const speed = Math.hypot(ship.vx, ship.vy);
  const diff = angleDiff(ship.angle, Math.atan2(dy, dx));
  const turn = diff > 0.08 ? 1 : diff < -0.08 ? -1 : 0;
  let thrust = false;
  let brake = false;
  let scan = false;
  const surveyable = (target.type === 'planet' || target.type === 'derelict') && !target.scanned;
  if (surveyable && gap <= SCAN.range) {
    if (speed > 25) brake = true;
    scan = true;
  } else if (gap > 140) {
    thrust = Math.abs(diff) < 0.45 && speed < 240;
  } else if (speed > 40) {
    brake = true;
  }
  return { turn, thrust, brake, scan };
}

/** Run the sim toward `target` until `done(state)` is true or time runs out. */
function flyTo(state, stepWorld, target, done, maxSeconds = MAX_SECONDS) {
  const steps = Math.floor(maxSeconds / DT);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(state, autopilot(state, target), DT);
    if (state.status !== 'playing') return false;
    if (done(state)) return true;
    if (state.ship.fuel <= 0 && Math.hypot(state.ship.vx, state.ship.vy) < 10) return false;
  }
  return false;
}

function siteByName(state, name) {
  return state.system.sites.find((s) => s.name === name);
}

/**
 * Set the world to the named scene and return 'map' when the map overlay
 * should be open for the frame, anything else when it should not.
 */
export function stageShot(name, state, stepWorld) {
  const ashar = siteByName(state, 'Ashar');
  const kestrel = siteByName(state, 'Kestrel');
  const derelict = state.system.sites.find((s) => s.id === 'derelict-0');

  if (name === 'scan') {
    // Mid-flight in the belt, scan ring closing on the wreck, rocks close by.
    flyTo(state, stepWorld, derelict, (s) => s.scan && s.scan.progress >= 0.4 && s.scan.progress <= 0.75);
    return null;
  }
  if (name === 'discovery') {
    // The artifact coming home: scan the wreck through, hold the banner.
    flyTo(state, stepWorld, derelict, (s) => s.ship.artifacts >= 1);
    for (let i = 0; i < 30; i += 1) stepWorld(state, { turn: 0, thrust: false, brake: true, scan: false }, DT);
    return null;
  }
  if (name === 'map') {
    // Two worlds surveyed, then the whole chart open.
    flyTo(state, stepWorld, ashar, (s) => ashar.scanned, 60);
    flyTo(state, stepWorld, kestrel, (s) => kestrel.scanned, 90);
    return 'map';
  }
  // Cover: survey Ashar, then close on the ringed giant with the log full.
  flyTo(state, stepWorld, ashar, (s) => ashar.scanned, 60);
  flyTo(state, stepWorld, kestrel, (s) => distance(state.ship.x, state.ship.y, kestrel.x, kestrel.y) - kestrel.radius < 300, 90);
  return null;
}
