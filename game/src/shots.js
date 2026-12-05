// shots.js — deterministic staged states for ?shot=<name>&seed=1.
// Each shot is a real render of the game's own code at a chosen mid- to
// late-game moment: progress is always visible (minerals above zero,
// artifacts 1-3 of 3, survey 40-100%). Nothing here is a mock or an image;
// it sets the same state live play would have reached.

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
  state.ship.trail = [];
  if (thrusting) {
    for (let i = 1; i <= 10; i++) {
      state.ship.trail.push({
        x: x - Math.cos(angle) * (34 + i * 9),
        y: y - Math.sin(angle) * (34 + i * 9),
        life: 0.55 - i * 0.045,
        max: 0.55,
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
    // Mid-game: thrusting past Veyra while scanning the Halcyon wreck.
    // Veyra (778,-545), Halcyon (996,-575): nearly level, ~220 apart.
    const veyra = state.planets.find((p) => p.id === 'veyra');
    const halcyon = state.wrecks.find((w) => w.id === 'halcyon');
    setSurvey(state, { veyra: 100, keth: 82, ilya: 100, sarn: 0, pyros: 0, nhal: 0 }); // 47%
    recover(state, 'icarus', 'Icarus Core');
    R.fuel = 58; R.hull = 88; R.minerals = 12; R.missionTime = 1347;
    placeShip(state, 918, -512, -0.35, true);
    state.ship.beacon = { x: veyra.x + 320, y: veyra.y - 260 };
    state.scan.target = halcyon;
    state.scan.progress = 62;
    state.scan.active = true;
    halcyon.scanProgress = 62;
    state.shotCamera = { x: 887, y: -560, zoom: 0.78, w: 1280, h: 480 };
    setLog(state, [
      'T+00:04:11  Surveyed Veyra — banded giant mapped, storms logged.',
      'T+00:09:38  Artifact recovered: Icarus Core — warm after forty years cold.',
      'T+00:15:02  Mined 12 ore in the belt — tanks holding, hull steady.',
      'T+00:22:27  Scanning SS Halcyon — derelict hull, beacon still blinking.',
    ]);
    return true;
  }

  if (name === 'scan') {
    // Deep in the belt, scanning the Icarus Relay with rocks all around.
    const icarus = state.wrecks.find((w) => w.id === 'icarus');
    setSurvey(state, { veyra: 100, keth: 100, ilya: 100, sarn: 86, pyros: 40, nhal: 0 }); // 71%
    recover(state, 'halcyon', 'Ember Astrolabe');
    recover(state, 'vigil', "Vigil's Last Log");
    R.fuel = 44; R.hull = 72; R.minerals = 18; R.missionTime = 2105;
    placeShip(state, -1790, -800, 2.6, false);
    state.scan.target = icarus;
    state.scan.progress = 78;
    state.scan.active = true;
    icarus.scanProgress = 78;
    state.mining = true;
    state.miningRock = nearestRock(state, -1790, -800);
    state.shotCamera = { x: -1790, y: -800, zoom: 1.0, w: 1280, h: 480 };
    setLog(state, [
      'T+00:11:04  Surveyed Ilya — ice shell cracked, black ocean below.',
      "T+00:19:47  Artifact recovered: Ember Astrolabe — it still points at a star no chart remembers.",
      'T+00:26:31  Artifact recovered: Vigil\'s Last Log — "We held the line so someone else could map it."',
      'T+00:31:12  Mined 18 ore in the belt — the rocks here run rich.',
      'T+00:35:05  Scanning Icarus Relay — signal strong, hull holding.',
    ]);
    return true;
  }

  if (name === 'discovery') {
    // The final artifact, over volcanic Pyros, Storm Aurek at the frame edge.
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
    state.ship.beacon = { x: pyros.x, y: pyros.y };
    vigil.scanProgress = 100;
    state.shotCamera = { x: 2492, y: 895, zoom: 0.85, w: 1280, h: 480 };
    setLog(state, [
      'T+00:29:10  Mined 31 ore — hold is full, time to finish the map.',
      'T+00:33:47  Surveyed Nhal — ringed giant charted in full.',
      'T+00:38:02  Surveyed Pyros — lava cracks mapped, heat shields holding.',
      "T+00:41:19  Artifact recovered: Vigil's Last Log — \"We held the line so someone else could map it.\"",
      'T+00:41:19  SURVEY COMPLETE — every world mapped, every artifact home.',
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
    setSurvey(state, { veyra: 100, keth: 100, ilya: 100, sarn: 92, pyros: 100, nhal: 0 }); // 82%
    recover(state, 'halcyon', 'Ember Astrolabe');
    recover(state, 'icarus', 'Icarus Core');
    R.fuel = 51; R.hull = 79; R.minerals = 24; R.missionTime = 1800;
    // Park the ship in open space in the top-right quadrant, clear of labels.
    placeShip(state, 2600, -2200, 0.4, false);
    state.chartOpen = true;
    setLog(state, [
      'T+00:12:40  Surveyed Keth — rust plains mapped, craters counted.',
      "T+00:18:22  Artifact recovered: Ember Astrolabe — it still points at a star no chart remembers.",
      'T+00:24:05  Mined 24 ore — refuel at Haven Ring, then on to Nhal.',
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
