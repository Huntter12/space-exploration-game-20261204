// main.js — EMBERLINE SURVEY boot, game loop and input wiring.
// Owns the game state; every other module does one job on it.

import { GAME, WORLD, TUNING, stormCentres, systemBodies, systemStations, spawnPoint } from './config.js';
import { stepShip, collideCircle, shipSpeed, dist, clamp, wrapAngle } from './physics.js';
import { createShip, updateTrail } from './ship.js';
import { buildPlanetDetail } from './planets.js';
import { buildBelt } from './sites.js';
import { createScan, stepScan } from './scan.js';
import { createResources, burnFuel, damageHull, refuelAndRepair, mineOre, mineralCount, recoverArtifact, salvageFuel, refineOre, surveyPercent, checkWin, checkWindow, efficiencyScore, formatClock } from './resources.js';
import { bindHud, logLine, showBanner, updateBanner, updateHud, refreshLog } from './hud.js';
import { drawChart } from './chart.js';
import { buildBackground, cameraFor, renderWorld } from './render.js';
import { ensureAudio, resumeAudio, scanTick, discoveryChime, surveyChime, dockSound, warningPulse, setThrustHum } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const SEED = Math.max(1, parseInt(params.get('seed') || '1', 10) || 1);
const SHOT = params.get('shot');

/** Build the whole game state from the seed. */
function createState() {
  const planets = systemBodies()
    .filter((b) => b.scanKind === 'planet')
    .map((p) => ({ ...p, scanProgress: 0, detail: buildPlanetDetail(p) }));
  const wrecks = systemBodies()
    .filter((b) => b.scanKind === 'wreck')
    .map((w) => ({ ...w, scanProgress: 0, recovered: false, angleRad: -0.5 + (w.orbit % 7) * 0.3 }));
  const stations = systemStations();
  const spawn = spawnPoint();
  return {
    seed: SEED,
    time: 0,              // render clock (seconds, always advances)
    planets,
    wrecks,
    stations,
    rocks: buildBelt(SEED),
    background: buildBackground(SEED),
    ship: createShip(spawn),
    res: createResources(),
    scan: createScan(),
    storms: stormCentres(0),
    log: [],
    banner: null,
    stagedBanner: null,
    chartOpen: false,
    shotCamera: null,
    staged: false,
    inStorm: false,
    docked: null,
    mining: false,
    miningRock: null,
    outcomeShown: false,
    collisionCooldown: 0,
    minedLoggedAt: 0,
    dockLogged: false,
    input: { thrust: false, left: false, right: false, reverse: false, brake: false, scan: false },
  };
}

const state = createState();
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const hud = bindHud(document);
document.title = `${GAME.title} — ${GAME.shipName}`;

// ---------------------------------------------------------------- input
const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyS: 'reverse', ArrowDown: 'reverse',
  Space: 'brake',
  KeyE: 'scan',
};

function onKey(e, down) {
  if (e.code === 'KeyM' && down && !e.repeat) {
    state.chartOpen = !state.chartOpen;
    return;
  }
  const action = KEYMAP[e.code];
  if (action) {
    state.input[action] = down;
    if (down) resumeAudio();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  }
}
window.addEventListener('keydown', (e) => onKey(e, true));
window.addEventListener('keyup', (e) => onKey(e, false));
window.addEventListener('pointerdown', resumeAudio);

canvas.addEventListener('click', (e) => {
  resumeAudio();
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const cam = cameraFor(state, canvas.width, canvas.height);
  const wx = cam.x + (sx - cam.w / 2) / cam.zoom;
  const wy = cam.y + (sy - cam.h / 2) / cam.zoom;
  state.ship.beacon = { x: wx, y: wy };
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- update
function update(dt) {
  const { ship, res, input } = state;
  if (res.outcome) {
    // Adrift or destroyed: the ship keeps drifting, nothing else answers.
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    return;
  }
  res.missionTime += dt;
  state.storms = stormCentres(res.missionTime);

  // Beacon assist: while thrusting with a beacon set, steer toward it.
  if (ship.beacon && input.thrust) {
    const want = Math.atan2(ship.beacon.y - ship.y, ship.beacon.x - ship.x);
    const diff = wrapAngle(want - ship.angle);
    const step = clamp(diff, -TUNING.turnRate * 0.8 * dt, TUNING.turnRate * 0.8 * dt);
    ship.angle += step;
    if (dist(ship.x, ship.y, ship.beacon.x, ship.beacon.y) < 70) ship.beacon = null;
  }

  // Reverse thrust (S / Down) is a weak backward burn.
  const step = stepShip(ship, {
    thrust: input.thrust && res.fuel > 0,
    left: input.left,
    right: input.right,
    brake: input.brake,
  }, dt);
  if (input.reverse && res.fuel > 0) {
    ship.vx -= Math.cos(ship.angle) * TUNING.thrustAccel * 0.45 * dt;
    ship.vy -= Math.sin(ship.angle) * TUNING.thrustAccel * 0.45 * dt;
    step.burned += TUNING.fuelBurnPerSecond * 0.45 * dt;
  }
  if (step.burned > 0) burnFuel(res, step.burned);
  setThrustHum(step.thrusting && res.fuel > 0);
  updateTrail(ship, step.thrusting && res.fuel > 0, dt);
  state.collisionCooldown = Math.max(0, state.collisionCooldown - dt);

  // Collisions: star and planets are solid.
  const solids = [{ x: 0, y: 0, radius: WORLD.starRadius, name: GAME.starName }, ...state.planets];
  for (const s of solids) {
    const hit = collideCircle(ship, s.x, s.y, s.radius);
    if (hit && state.collisionCooldown <= 0 && hit.impact > 30) {
      state.collisionCooldown = 0.9;
      damageHull(res, 9);
      logLine(hud, state, `Impact with ${s.name} — hull ${Math.floor(res.hull)}%.`);
    }
  }
  // Asteroid bumps.
  for (const rock of state.rocks) {
    if (Math.abs(rock.x - ship.x) > 60 || Math.abs(rock.y - ship.y) > 60) continue;
    const d = dist(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.size + 18) {
      const hit = collideCircle(ship, rock.x, rock.y, rock.size);
      if (hit && state.collisionCooldown <= 0) {
        state.collisionCooldown = 0.7;
        damageHull(res, 4);
        logLine(hud, state, 'Clipped an asteroid — hull scratched.');
      }
      break;
    }
  }

  // Radiation storms drain hull while the ship is inside one.
  state.inStorm = false;
  for (const s of state.storms) {
    if (dist(ship.x, ship.y, s.x, s.y) < s.radius) {
      state.inStorm = true;
      damageHull(res, TUNING.stormHullDrainPerSecond * dt);
      break;
    }
  }
  if (res.hull <= TUNING.lowHullWarn) warningPulse(state.time);

  // Docking: slow and close to a station refuels and repairs.
  state.docked = null;
  const speed = shipSpeed(ship);
  for (const st of state.stations) {
    if (dist(ship.x, ship.y, st.x, st.y) < TUNING.dockRange && speed < TUNING.dockMaxSpeed) {
      state.docked = st;
      if (!state.dockLogged) {
        state.dockLogged = true;
        dockSound();
        logLine(hud, state, `Docked at ${st.name} — refuelling and repairing.`);
      }
      refuelAndRepair(res, dt);
      break;
    }
  }
  if (!state.docked) state.dockLogged = false;

  // Mining: slow drift through the belt grows the ore count.
  const starDist = Math.hypot(ship.x, ship.y);
  state.mining = false;
  state.miningRock = null;
  if (Math.abs(starDist - 2050) < 190 && speed < TUNING.mineMaxSpeed) {
    state.mining = true;
    mineOre(res, dt);
    // H4: ore refines into fuel — the belt is a fuel decision with hull
    // risk, not a free counter. Every 10 ore becomes +6 fuel.
    const batches = refineOre(res);
    if (batches > 0) {
      logLine(hud, state, `Refined ${batches * 10} ore → +${batches * 6} fuel — tanks topped from the belt.`);
    }
    let best = null;
    let bestD = Infinity;
    for (const rock of state.rocks) {
      const d = dist(ship.x, ship.y, rock.x, rock.y);
      if (d < bestD) { bestD = d; best = rock; }
    }
    // The beam only reaches a rock that is actually close by.
    state.miningRock = bestD < 260 ? best : null;
    const whole = mineralCount(res) + res.refinedBatches * 10;
    if (whole >= state.minedLoggedAt + 10) {
      state.minedLoggedAt = whole;
      logLine(hud, state, `Mined ${whole} ore in the belt — hold filling.`);
    }
  }

  // Scanning: hold E near a site and slow.
  const bodies = [...state.planets, ...state.wrecks];
  const event = stepScan(state.scan, ship, bodies, input.scan, speed, dt, scanTick);
  if (event) {
    if (event.type === 'artifact') {
      const wreck = event.body;
      recoverArtifact(res, wreck);
      // H4: a wreck's tanks are salvage — the artifact pays fuel too,
      // so a wreck detour is a fuel decision, not a checklist item.
      const salvaged = salvageFuel(res);
      discoveryChime();
      showBanner(hud, state, 'ARTIFACT RECOVERED', `${wreck.artifact} — ${wreck.artifactLine}`, 'win');
      logLine(hud, state, `Artifact recovered: ${wreck.artifact} — ${wreck.artifactLine}`);
      if (salvaged > 0) {
        logLine(hud, state, `Salvaged +${salvaged} fuel from ${wreck.name} — tanks refilled from the wreck.`);
      }
    } else {
      surveyChime();
      logLine(hud, state, `Surveyed ${event.body.name} — ${event.body.blurb}`);
      // H4: a rich world pays a bonus and re-ranks the route.
      if ((event.body.value || 1) >= 3) {
        logLine(hud, state, `RICH WORLD — ${event.body.name} runs deep. Efficiency up.`);
      }
    }
  }

  // H4: the return window — the mission ends when it closes.
  if (checkWindow(res, state.planets)) {
    showBanner(hud, state, 'RETURN WINDOW CLOSED', res.outcomeReason, 'bad');
    logLine(hud, state, 'RETURN WINDOW CLOSED — the survey ends where it stands.');
  }

  // Win check.
  if (checkWin(res, state.planets)) {
    showBanner(hud, state, 'SURVEY COMPLETE', res.outcomeReason, 'win');
    logLine(hud, state, `SURVEY COMPLETE — every world mapped, every artifact home. Efficiency ${efficiencyScore(res, state.planets)}%.`);
  }

  // Outcome banner, once.
  if (res.outcome && !state.outcomeShown) {
    state.outcomeShown = true;
    if (res.outcome !== 'won') {
      const title = res.outcome === 'adrift' ? 'ADRIFT'
        : res.outcome === 'window' ? 'RETURN WINDOW CLOSED' : 'SHIP LOST';
      showBanner(hud, state, title, res.outcomeReason, 'bad');
      logLine(hud, state, res.outcomeReason);
    }
  }
}

// ---------------------------------------------------------------- render
function render() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  document.body.classList.toggle('chart-open', state.chartOpen);
  document.body.classList.toggle('has-banner', !!state.banner);
  const cam = cameraFor(state, w, h);
  renderWorld(ctx, state, cam, state.time);
  if (state.chartOpen) drawChart(ctx, state, w, h);
  updateBanner(hud, state);
  updateHud(hud, state);
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  state.time += dt;
  if (!state.staged) update(dt);
  render();
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
logLine(hud, state, 'Launched from Haven Ring — survey the Emberline system.');
logLine(hud, state, 'Six worlds to map, three wrecks to search — and 45:00 to come home.');

if (SHOT) {
  const ok = applyShot(state, SHOT);
  if (ok) {
    state.staged = true;
    state.time = state.res.missionTime;
    state.storms = stormCentres(state.res.missionTime);
    refreshLog(hud, state);
    if (state.stagedBanner) {
      showBanner(hud, state, state.stagedBanner.title, state.stagedBanner.sub, state.stagedBanner.kind, true);
    }
  }
}

ensureAudio();
requestAnimationFrame(frame);

// Test hook: the play-test driver reads and drives the game through this.
window.__emberline = { state, input: state.input, version: 'emberline-4.0' };
