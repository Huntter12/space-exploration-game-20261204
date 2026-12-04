// Tuning for STARWARD SURVEY: every number that shapes how the ship flies,
// how much a route costs and how fast a survey answers lives here, in one place.

export const WORLD = {
  size: 6800,
  starRadius: 180,
  starName: 'Veyra',
};

export const SHIP = {
  radius: 14,
  thrust: 165,
  turn: 3.6,
  brake: 240,
  maxSpeed: 300,
  fuelCapacity: 100,
  hullMax: 100,
  thrustFuelPerSecond: 5.0,
  brakeFuelPerSecond: 1.2,
  startFuel: 100,
  startHull: 100,
  driftDrag: 0.02,
};

export const SCAN = {
  range: 330,
  seconds: 1.6,
};

export const FUEL = {
  scoopRange: 520,
  scoopRate: 9,
  scoopMaxSpeed: 70,
  stationRange: 150,
  stationRate: 30,
  stationMaxSpeed: 55,
  repairRate: 6,
};

export const HAZARD = {
  radiationDrainPerSecond: 2.6,
  asteroidDamageSpeed: 95,
  asteroidDamageScale: 0.09,
  mineralPerRock: 6,
  mineRange: 70,
};

export const SURVEY = {
  planetCount: 6,
  derelictCount: 3,
};

export const VIEW = {
  width: 1280,
  height: 720,
};

export const COLOURS = {
  space: '#04060f',
  starCore: '#fff3c4',
  starGlow: '#ffb347',
  hudPanel: 'rgba(6, 14, 28, 0.72)',
  hudBorder: 'rgba(120, 190, 255, 0.45)',
  hudText: '#cfe8ff',
  hudDim: '#7fa8cc',
  fuel: '#ffb347',
  hull: '#5ee6a8',
  danger: '#ff5d5d',
  artifact: '#e8b6ff',
  mineral: '#9fd8ff',
  scanRing: '#7fe7ff',
  beacon: '#ffd166',
};
