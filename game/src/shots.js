// shots.js — deterministic staged states for ?shot=<name>&seed=1.
// Each shot is a real render of the game's own code at a chosen mid- to
// late-game moment: progress is always visible (minerals above zero,
// artifacts 1-3 of 3, survey 40-100%). Nothing here is a mock or an image;
// it sets the same state live play would have reached.
//
// v3 staging: every shot camera is the real 1280x720 frame (v2 carried
// 1280x480, which left the bottom band unpainted and the additive nebula
// washes accumulated to white there), the ship draws 2x, and the in-flight
// shots set a beacon so the priced route line is visible.

import { WORLD } from './config.js';

function setSurvey(state, percents) {
  // percents: { veyra, keth, ilya, sarn, pyros, nhal } — must average as noted.
  for (const p of state.planets) {
    p.scanProgress = percents[p.id] ?? 0;
  }
}

function recover(state, wreckId, artifactName) {
  const w = state.wrecks.find((x) => x.id === wreckId);
  if (w) w.recovered = true;
  if (!state.res.artifacts.includes(artifactName)) state.res.artifacts.push(artifactName);
}

function placeShip(state, x, y, angle, thrusting) {
  state.ship.x = x;
  state.ship.y = y;
  state.ship.vx = thrusting ? Math.cos(angle) * 60 : 0;
  state.ship.vy = thrusting ? Math.sin(angle) * 60 : 0;
  state.ship.angle = angle;
  state.ship.flame = thrusting ? 1 : 0;
  // A short pre-seeded exhaust trail so the thrust reads in a still frame.
  // The 2x hull puts the tail 34*scale units behind the nose.
  state.ship.trail = [];
  if (thrusting) {
    for (let i = 1; i <= 10; i++) {
      state.ship.trail.push({
        x: x - Math.cos(angle) * (34 + i * 9) * WORLD.shipScale,
        y: y - Math.sin(angle) * (34 + i * 9) * WORLD.shipScale,
        life: 0.9 - i * 0.08,
        max: 0.9,
      });
    }
  }
}

function setLog(state, lines) {
  state.log = lines.slice();
}

/** The four staged shots, keyed by ?shot=. Returns true when applied. */
export function applyShot(state, name) {
  const R = state.res;
  if (name === 'cover') {
    // Mid-game: thrusting toward the Halcyon wreck with banded Veyra huge
    // beside it, and the plotted course running on toward Sarn — the next
    // world still to map. The ship is the hero: 2x sprite, tight camera.
    const veyra = state.planets.find((p) => p.id === 'veyra');
    const sarn = state.planets.find((p) => p.id === 'sarn');
    const halcyon = state.wrecks.find((w) => w.id === 'halcyon');
    setSurvey(state, { veyra: 100, keth: 82, ilya: 100, sarn: 0, pyros: 0, nhal: 0 }); // 47%
    recover(state, 'icarus', 'Icarus Core');
    R.fuel = 58; R.hull = 88; R.minerals = 12; R.missionTime = 1347;
    placeShip(state, 860, -460, -0.7, true);
    // The route onward: Sarn, the nearest unscanned world, 2,497u away.
    state.ship.beacon = { x: sarn.x, y: sarn.y };
    state.scan.target = halcyon;
    state.scan.progress = 62;
    state.scan.active = true;
    halcyon.scanProgress = 62;
    state.shotCamera = { x: 880, y: -500, zoom: 1.15, w: 1280, h: 720 };
    setLog(state, [
      'T+00:04:11  Surveyed Veyra — banded giant mapped.',
      'T+00:09:38  Icarus Core — warm after forty years cold.',
      'T+00:15:02  Mined 12 ore — refined +6 fuel from the belt.',
      'T+00:22:27  Scanning SS Halcyon — beacon still blinking.',
    ]);
    return true;
  }

  if (name === 'scan') {
    // Deep in the belt, scanning the Icarus Relay with rocks all around,
    // the mining beam biting the nearest rock, and the course plotted on
    // toward Nhal — the last unmapped giant.
    const icarus = state.wrecks.find((w) => w.id === 'icarus');
    const nhal = state.planets.find((p) => p.id === 'nhal');
    setSurvey(state, { veyra: 100, keth: 100, ilya: 100, sarn: 86, pyros: 40, nhal: 0 }); // 71%
    recover(state, 'halcyon', 'Ember Astrolabe');
    recover(state, 'vigil', "Vigil's Last Log");
    R.fuel = 44; R.hull = 72; R.minerals = 18; R.missionTime = 2105;
    // Parked just clear of the wreck's own site label: the 2x hull must
    // not print over the "Icarus Relay · Derelict wreck" line.
    placeShip(state, -1700, -760, -2.55, false);
    state.ship.beacon = { x: nhal.x, y: nhal.y };
    state.scan.target = icarus;
    state.scan.progress = 78;
    state.scan.active = true;
    icarus.scanProgress = 78;
    state.mining = true;
    state.miningRock = nearestRock(state, -1700, -760);
    state.shotCamera = { x: -1790, y: -800, zoom: 1.25, w: 1280, h: 720 };
    setLog(state, [
      'T+00:11:04  Surveyed Ilya — ice over a black ocean.',
      'T+00:19:47  Ember Astrolabe — a star no chart remembers.',
      'T+00:26:31  Vigil\'s Last Log — "We held the line."',
      'T+00:31:12  Mined 18 ore — refined +6 fuel, tanks holding.',
      'T+00:33:40  Salvaged +20 fuel from SS Halcyon.',
      'T+00:35:05  Scanning Icarus Relay — signal strong.',
    ]);
    return true;
  }

  if (name === 'discovery') {
    // The final artifact, over a brighter volcanic Pyros, Storm Aurek at
    // the frame edge. No beacon: the survey is complete, and the banner
    // owns the centre of this frame.
    const pyros = state.planets.find((p) => p.id === 'pyros');
    const vigil = state.wrecks.find((w) => w.id === 'vigil');
    setSurvey(state, { veyra: 100, keth: 100, ilya: 100, sarn: 100, pyros: 100, nhal: 100 }); // 100%
    recover(state, 'halcyon', 'Ember Astrolabe');
    recover(state, 'icarus', 'Icarus Core');
    recover(state, 'vigil', "Vigil's Last Log");
    R.fuel = 36; R.hull = 61; R.minerals = 31; R.missionTime = 2479;
    R.outcome = 'won';
    R.outcomeReason = 'Survey complete — every world mapped, every artifact home.';
    placeShip(state, 2330, 1000, -0.9, true);
    state.ship.beacon = null;
    vigil.scanProgress = 100;
    state.shotCamera = { x: 2450, y: 950, zoom: 1.2, w: 1280, h: 720 };
    setLog(state, [
      'T+00:29:10  Mined 31 ore — hold is full.',
      'T+00:33:47  Surveyed Nhal — ringed giant charted.',
      'T+00:38:02  Surveyed Pyros — lava cracks mapped.',
      'T+00:41:19  Vigil\'s Last Log — "We held the line."',
      'T+00:41:19  SURVEY COMPLETE — every world mapped. Efficiency 84%.',
    ]);
    // The artifact banner, held up for the still frame.
    state.stagedBanner = {
      title: 'ARTIFACT RECOVERED',
      sub: "Vigil's Last Log — \"We held the line so someone else could map it.\"",
      kind: 'win',
    };
    return true;
  }

  if (name === 'map') {
    // The chart, full of labels, with a strong mid-late game behind it.
    // The ship parks in the clear bottom-left quadrant, away from every
    // label, and the header names the next world to map.
    setSurvey(state, { veyra: 100, keth: 100, ilya: 100, sarn: 92, pyros: 100, nhal: 0 }); // 82%
    recover(state, 'halcyon', 'Ember Astrolabe');
    recover(state, 'icarus', 'Icarus Core');
    R.fuel = 51; R.hull = 79; R.minerals = 24; R.missionTime = 1800;
    placeShip(state, -2400, 1800, 0.4, false);
    state.chartOpen = true;
    state.shotCamera = { x: -2400, y: 1800, zoom: 1.0, w: 1280, h: 720 };
    setLog(state, [
      'T+00:12:40  Surveyed Keth — rust plains mapped.',
      'T+00:18:22  Ember Astrolabe — a star no chart remembers.',
      'T+00:24:05  Mined 24 ore — refuel at Haven Ring.',
      'T+00:28:14  Nhal lies outside fuel range — refuel at Ember Dock first.',
    ]);
    return true;
  }

  return false;
}

/** Nearest belt rock to a point, for the staged mining beam. */
function nearestRock(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const r of state.rocks) {
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}
