// config.js — EMBERLINE SURVEY: constants, system layout, tuning numbers.
// Every position is fixed and deterministic; decoration randomness comes from
// a seeded generator (see render.js) so ?shot= states reproduce exactly.

export const GAME = {
  title: 'EMBERLINE SURVEY',
  shipName: 'SS Meridian',
  systemName: 'Emberline',
  starName: 'Emberline Prime',
};

export const WORLD = {
  // World units are pixels at camera zoom 1. The system spans about 7,200 units.
  starRadius: 95,
  maxOrbit: 3450,
  // Camera: fraction of the view kept as margin around the ship.
  cameraZoom: 0.92,
  cameraZoomShot: 0.8,
  // Visual scale of the ship sprite (physics radii are untouched): the ship
  // is the hero of every frame, so it draws twice as large as in v2.
  shipScale: 2,
};

// ---------------------------------------------------------------- tuning
export const TUNING = {
  thrustAccel: 150,        // world units / s^2 at full thrust
  maxSpeed: 340,           // soft cap; drag eases the ship toward it
  drag: 0.12,              // per-second velocity damping (drift never fully dies)
  brakeAccel: 260,         // Space: retro-thrust toward zero velocity
  turnRate: 3.4,           // radians / s while steering with A/D (kept for feel)
  fuelMax: 100,
  fuelBurnPerSecond: 3.4,  // H4: fuel is a real budget now — full thrust
  // burns a tank in ~30 s, so a full survey needs 3+ tanks and every
  // refuel detour is a decision, not a pit stop. A long crossing costs
  // ~25-30 fuel; the priced leg on the route line now matters.
  fuelBurnBrake: 0.9,
  hullMax: 100,
  stormHullDrainPerSecond: 5.5,
  collisionDamage: 9,
  asteroidBumpDamage: 4,
  // H4: the return window. The survey must be finished before it closes
  // (45:00); after that the mission ends with whatever is mapped. Route
  // ORDER is now a decision: near safe worlds first, or far rich ones?
  windowSeconds: 2700,
  windowWarnSeconds: 300,   // countdown turns urgent under 5:00 left
  // H4: salvage + refine economy.
  salvageFuel: 20,          // fuel salvaged from a wreck with its artifact
  refineOreBatch: 10,       // ore per refine batch
  refineFuelGain: 6,        // fuel gained per batch refined
  // H4: fuel-range ring on the chart — one fuel unit buys this many world
  // units of conservative cruise (with manoeuvring). Shown with a "~".
  fuelRangePerUnit: 40,
  scanRangePad: 150,       // scan allowed within target radius + this
  scanMaxSpeed: 70,        // must be slower than this to hold a scan
  scanRatePerSecond: 9,    // % per second while in range and slow
  dockRange: 110,          // distance from station centre that counts as docked
  dockMaxSpeed: 55,
  refuelPerSecond: 7,   // H4: refuelling is slower too — a dock stop
  // costs mission time as well as the detour, so it is a real decision.
  repairPerSecond: 7,
  mineRange: 2100,         // belt band: |dist from star - beltRadius| < mineRange/2
  mineMaxSpeed: 85,
  mineralsPerSecond: 1.6,
  lowFuelWarn: 25,
  lowHullWarn: 25,
  // Route planning: estimated fuel per world unit of a leg, at cruise
  // (burn 2.4/s at ~200 u/s average). Shown with a "~" — an estimate, and
  // the leg label says so by rounding to whole fuel.
  legFuelPerUnit: 0.012,
};

// ---------------------------------------------------------------- planets
// angle: degrees around the star. radius: world units (large on screen).
// value (H4): survey value 1-3 — a rich world pays more toward the mission
// and outranks a nearer poor one in the NEXT hint, so discoveries change
// the next move. Keth's rust plains run deep with ore; Pyros's lava cracks
// hide rare minerals. The value shows as stars on the chart once known.
export const PLANETS = [
  {
    id: 'veyra', name: 'Veyra', kind: 'Banded gas giant', type: 'gas',
    orbit: 950, angle: -35, radius: 230, value: 2,
    palette: ['#c98a4b', '#e8c07a', '#8a5a2e', '#f2d89a', '#a06a35'],
    atmosphere: 'rgba(232, 192, 122, 0.35)',
    blurb: 'A banded giant whose storms never sleep.',
  },
  {
    id: 'keth', name: 'Keth', kind: 'Rust desert world', type: 'desert',
    orbit: 1350, angle: 140, radius: 150, value: 3,
    palette: ['#a34a28', '#c96a3a', '#7c3418', '#d98a52'],
    atmosphere: 'rgba(201, 106, 58, 0.28)',
    blurb: 'Cratered rust plains under a thin amber sky.',
  },
  {
    id: 'ilya', name: 'Ilya', kind: 'Ice world', type: 'ice',
    orbit: 1750, angle: 55, radius: 130, value: 1,
    palette: ['#bfe3ee', '#7fb8cc', '#e8f6fa', '#5a93a8'],
    atmosphere: 'rgba(150, 205, 230, 0.35)',
    blurb: 'A cracked ice shell over a black ocean.',
  },
  {
    id: 'sarn', name: 'Sarn', kind: 'Ocean world', type: 'ocean',
    orbit: 2250, angle: -120, radius: 170, value: 2,
    palette: ['#1f6fb2', '#2f9e8f', '#174e80', '#7cc7b8', '#e8f2ee'],
    atmosphere: 'rgba(90, 170, 220, 0.4)',
    blurb: 'One endless ocean, stitched with cloud.',
  },
  {
    id: 'pyros', name: 'Pyros', kind: 'Volcanic world', type: 'volcanic',
    orbit: 2750, angle: 20, radius: 140, value: 3,
    palette: ['#2b2320', '#4a3226', '#ff6a2a', '#ffb347', '#8a2a12'],
    atmosphere: 'rgba(255, 110, 50, 0.3)',
    blurb: 'Lava cracks glow through the dark basalt.',
  },
  {
    id: 'nhal', name: 'Nhal', kind: 'Ringed ice giant', type: 'icegiant',
    orbit: 3300, angle: -160, radius: 200, value: 1,
    palette: ['#8fb8c9', '#5f8fa3', '#cfe6ee', '#3f6a7d'],
    atmosphere: 'rgba(160, 200, 220, 0.35)',
    blurb: 'A pale giant wearing a thin bright ring.',
  },
];

// ---------------------------------------------------------------- sites
export const STATIONS = [
  {
    id: 'haven', name: 'Haven Ring', kind: 'Refuel station',
    orbit: 2250, angle: -96, radius: 46,
    blurb: 'Ring station. Dock slow to refuel and repair.',
  },
  {
    id: 'emberdock', name: 'Ember Dock', kind: 'Refuel station',
    orbit: 3300, angle: 100, radius: 46,
    blurb: 'Outer refuel dock, cold lights, warm tanks.',
  },
];

export const WRECKS = [
  {
    id: 'halcyon', name: 'SS Halcyon', kind: 'Derelict wreck',
    orbit: 1150, angle: -30, radius: 40,
    artifact: 'Ember Astrolabe',
    artifactLine: 'It still points at a star no chart remembers.',
  },
  {
    id: 'icarus', name: 'Icarus Relay', kind: 'Derelict wreck',
    orbit: 2050, angle: 205, radius: 40,
    artifact: 'Icarus Core',
    artifactLine: 'Warm after forty years cold — it remembers the route home.',
  },
  {
    id: 'vigil', name: 'The Long Vigil', kind: 'Derelict wreck',
    orbit: 3050, angle: -74, radius: 40,
    artifact: "Vigil's Last Log",
    artifactLine: '"We held the line so someone else could map it."',
  },
];

export const BELT = {
  radius: 2050,      // centreline of the asteroid belt
  halfWidth: 170,    // belt band thickness
  count: 380,        // asteroids (seeded) — dense enough to read at a glance
  rockMin: 9,
  rockMax: 30,
};

export const STORMS = [
  { id: 'storm-a', name: 'Storm Aurek', orbit: 2050, angle: 20, radius: 330, drift: 0.0011 },
  { id: 'storm-b', name: 'Storm Besh', orbit: 3050, angle: -78, radius: 300, drift: -0.0009 },
];

// ---------------------------------------------------------------- derived
/** Polar (orbit, degrees) -> world {x, y}. y is down, angle 0 = east. */
export function polarToWorld(orbit, angleDeg) {
  const a = (angleDeg * Math.PI) / 180;
  return { x: Math.cos(a) * orbit, y: Math.sin(a) * orbit };
}

/** Every scannable body with a world position attached. */
export function systemBodies() {
  const bodies = [];
  for (const p of PLANETS) {
    bodies.push({ ...p, ...polarToWorld(p.orbit, p.angle), scanKind: 'planet' });
  }
  for (const w of WRECKS) {
    bodies.push({ ...w, ...polarToWorld(w.orbit, w.angle), scanKind: 'wreck' });
  }
  return bodies;
}

/** Refuel stations with world positions. */
export function systemStations() {
  return STATIONS.map((s) => ({ ...s, ...polarToWorld(s.orbit, s.angle) }));
}

/** Storm centres at mission time t (seconds): they drift slowly around the star. */
export function stormCentres(t) {
  return STORMS.map((s) => {
    const pos = polarToWorld(s.orbit, s.angle + s.drift * t);
    return { ...s, ...pos };
  });
}

/** Ship spawn: just off Haven Ring, facing open space. */
export function spawnPoint() {
  const haven = polarToWorld(2250, -96);
  return { x: haven.x + 260, y: haven.y - 190, angle: -0.6 };
}
