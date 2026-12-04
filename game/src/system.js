// The Veyra system: procedural generation from a seed — planet names, positions,
// the asteroid belt, derelict wrecks and radiation storms. Same seed, same system.

import { WORLD, SURVEY } from './config.js';

/** Small deterministic generator: mulberry32, so a seed rebuilds one system exactly. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PLANET_DEFS = [
  { name: 'Ashar', kind: 'rust desert', radius: 92, base: '#b4552d', light: '#e08a4e', dark: '#5e2413', accent: '#d9c08a' },
  { name: 'Kestrel', kind: 'ringed gas giant', radius: 158, base: '#c9a86a', light: '#f0d9a0', dark: '#8a6a35', accent: '#e8c98a', rings: true },
  { name: 'Brine', kind: 'ice world', radius: 82, base: '#a8c8e0', light: '#e8f4ff', dark: '#4a6a88', accent: '#ffffff' },
  { name: 'Thessaly', kind: 'jungle moon', radius: 72, base: '#3f7a4a', light: '#7fc98a', dark: '#173d24', accent: '#b8e6a0' },
  { name: 'Pyra', kind: 'volcanic world', radius: 86, base: '#3a2a2e', light: '#ff7a3c', dark: '#14090c', accent: '#ffb347' },
  { name: 'Gallow', kind: 'cratered rock', radius: 76, base: '#8a8a92', light: '#c8c8d0', dark: '#3c3c44', accent: '#e0e0e8' },
];

const DERELICT_DEFS = [
  { name: 'The Orrery of Tides', artifact: 'The Orrery of Tides', hint: 'a brass machine that still counts dead tides' },
  { name: 'Choir of Glass', artifact: 'The Glass Choir', hint: 'a hymn frozen in crystal panels' },
  { name: 'The Hollow Ark', artifact: 'The Hollow Ark', hint: 'an ark with no crew and full holds' },
];

const ORBIT_RADII = [760, 1180, 1680, 2180, 2720, 3220];
const BELT = { inner: 2350, outer: 2620 };

/** Build the whole system for a seed: sites, belt rocks, radiation storms. */
export function createSystem(seed) {
  const rng = makeRng(seed);
  const sites = [];
  const angles = [];
  for (let i = 0; i < SURVEY.planetCount; i += 1) {
    const angle = (i / SURVEY.planetCount) * Math.PI * 2 + rng() * 0.7;
    angles.push(angle);
    const def = PLANET_DEFS[i];
    const x = Math.cos(angle) * ORBIT_RADII[i];
    const y = Math.sin(angle) * ORBIT_RADII[i];
    const craters = [];
    const craterCount = def.name === 'Gallow' ? 14 : def.name === 'Ashar' ? 6 : 3;
    for (let c = 0; c < craterCount; c += 1) {
      craters.push({ a: rng() * Math.PI * 2, d: rng() * 0.62, r: 0.08 + rng() * 0.16 });
    }
    const bands = [];
    if (def.rings || def.name === 'Pyra') {
      const bandCount = def.rings ? 7 : 5;
      for (let b = 0; b < bandCount; b += 1) bands.push({ y: -0.8 + (b / bandCount) * 1.6, w: 0.05 + rng() * 0.12 });
    }
    sites.push({
      id: `planet-${i}`, type: 'planet', name: def.name, kind: def.kind,
      x, y, radius: def.radius, base: def.base, light: def.light, dark: def.dark,
      accent: def.accent, rings: Boolean(def.rings), craters, bands,
      scanned: false, fuelSource: def.name === 'Kestrel',
    });
  }

  // Derelicts: one deep in the belt, one inside a storm, one far beyond the last planet.
  const derelictSpots = [
    { angle: angles[3] + 0.9, radius: (BELT.inner + BELT.outer) / 2 },
    { angle: angles[5] + 1.1, radius: 3050 },
    { angle: angles[1] - 1.0, radius: 3450 },
  ];
  for (let i = 0; i < SURVEY.derelictCount; i += 1) {
    const spot = derelictSpots[i];
    const def = DERELICT_DEFS[i];
    sites.push({
      id: `derelict-${i}`, type: 'derelict', name: def.name, kind: 'derelict wreck',
      x: Math.cos(spot.angle) * spot.radius, y: Math.sin(spot.angle) * spot.radius,
      radius: 30, artifact: def.artifact, hint: def.hint, scanned: false,
    });
  }

  // Stations: home base beside Ashar, an outpost beside Pyra.
  const home = sites[0];
  const outpostPlanet = sites[4];
  sites.push({
    id: 'station-home', type: 'station', name: 'Veyra Station', kind: 'home station',
    x: home.x + 190, y: home.y - 130, radius: 34, scanned: true, fuelSource: true,
  });
  sites.push({
    id: 'station-outpost', type: 'station', name: 'Outpost Halcyon', kind: 'outpost',
    x: outpostPlanet.x - 210, y: outpostPlanet.y + 150, radius: 30, scanned: true, fuelSource: true,
  });

  // Radiation storms: one wraps the second derelict, one guards the far wreck.
  const zones = [
    { x: sites[7].x, y: sites[7].y, radius: 330, name: 'The Shroud' },
    { x: sites[8].x + 60, y: sites[8].y - 40, radius: 300, name: 'Ember Veil' },
  ];

  // Asteroid belt: a ring of rocks, denser near the derelict inside it.
  const asteroids = [];
  const beltDerelict = sites[6];
  for (let i = 0; i < 120; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = BELT.inner + rng() * (BELT.outer - BELT.inner);
    asteroids.push(makeRock(rng, Math.cos(a) * r, Math.sin(a) * r));
  }
  for (let i = 0; i < 26; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 60 + rng() * 320;
    asteroids.push(makeRock(rng, beltDerelict.x + Math.cos(a) * r, beltDerelict.y + Math.sin(a) * r));
  }
  for (let i = 0; i < 14; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 120 + rng() * 260;
    asteroids.push(makeRock(rng, sites[8].x + Math.cos(a) * r, sites[8].y + Math.sin(a) * r));
  }

  // Parallax starfield, three layers, fixed to the seed.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 90 - layer * 20;
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: (rng() - 0.5) * WORLD.size * 1.6, y: (rng() - 0.5) * WORLD.size * 1.6,
        r: 0.6 + rng() * (1.6 - layer * 0.4), layer, tw: rng() * Math.PI * 2,
      });
    }
  }

  return { sites, asteroids, zones, stars, belt: BELT, starName: WORLD.starName };
}

function makeRock(rng, x, y) {
  const points = [];
  const n = 7 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i += 1) points.push(0.72 + rng() * 0.5);
  return {
    x, y, radius: 9 + rng() * 15, spin: (rng() - 0.5) * 0.6, angle: rng() * Math.PI * 2,
    vx: (rng() - 0.5) * 6, vy: (rng() - 0.5) * 6, points, shade: 0.75 + rng() * 0.4,
  };
}

/** The survey sites only: planets and derelicts, the things the log must record. */
export function surveySites(sites) {
  return sites.filter((s) => s.type === 'planet' || s.type === 'derelict');
}

export function surveyPercent(sites) {
  const list = surveySites(sites);
  const done = list.filter((s) => s.scanned).length;
  return Math.round((done / list.length) * 100);
}
