// STARWARD SURVEY — main loop, input, mission states and win/lose.
// The game is a survey ship charting the Veyra system: scan every world,
// recover three artifacts from the wrecks, and bring the ship home on the fuel.

import { COLOURS, VIEW, SHIP } from './config.js';
import { createSystem, surveyPercent, surveySites } from './system.js';
import { createShip, stepShip, shipSpeed, damageShip } from './ship.js';
import { startScan, updateScan, addLogEntry, surveyLogLine, scannableSite, missionClock } from './scan.js';
import { updateRefuel, tryMine, recoverArtifact } from './resources.js';
import { updateAsteroids, checkAsteroidCollision, checkRadiation } from './hazards.js';
import { nearestRefuel, distance, mapTransform } from './navigation.js';
import { AudioEngine } from './audio.js';
import {
  cameraFor, drawSpace, drawStar, drawZones, drawSites, drawAsteroids,
  drawBeacon, drawShip, drawScan, drawRadiationVignette, drawMap,
} from './render.js';
import { drawHud, drawBanner, drawTitle, drawEnd, drawPaused } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
const shotName = params.get('shot');
const audio = new AudioEngine();

/** A fresh mission: system, ship parked at home station, empty log. */
export function createWorld(seedValue) {
  const system = createSystem(seedValue);
  const home = system.sites.find((s) => s.id === 'station-home');
  const ship = createShip(home.x + 60, home.y + 60);
  const state = {
    seed: seedValue, system, ship, time: 0, status: 'title',
    log: [], scan: null, scanTarget: null, beacon: null,
    showMap: false, banner: null, loseReason: '', adriftTimer: 0,
    particles: [], refuelNote: null, lastHitAt: -10,
  };
  addLogEntry(state.log, 0, 'Launched from Veyra Station. Survey the system.');
  return state;
}

function setBanner(state, title, sub, colour, seconds = 4) {
  state.banner = { title, sub, colour, until: state.time + seconds };
}

function spawnSparks(state, x, y, colour, count) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    state.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.4, colour });
  }
}

/** One fixed simulation tick: physics, hazards, fuel, scan, win/lose. */
export function stepWorld(state, input, dt) {
  const { ship, system } = state;
  if (state.status !== 'playing') return;
  state.time += dt;

  stepShip(ship, input, dt);
  updateAsteroids(system.asteroids, dt);

  // The star burns: flying into it is a short, expensive mistake.
  const starDist = Math.hypot(ship.x, ship.y);
  if (starDist < 180 + SHIP.radius) {
    const lost = damageShip(ship, 30 * dt);
    if (lost) return endMission(state, false, 'The SS Meridian fell into Veyra itself.');
    if (state.time - state.lastHitAt > 1) {
      state.lastHitAt = state.time;
      addLogEntry(state.log, state.time, 'WARNING — hull burning in the corona.');
      audio.thud();
    }
  }

  const hit = checkAsteroidCollision(ship, system.asteroids);
  if (hit) {
    audio.thud();
    spawnSparks(state, ship.x, ship.y, '#ffb347', 14);
    addLogEntry(state.log, state.time, `Hull strike — asteroid impact, −${Math.round(hit.damage)} hull.`);
    if (hit.lost) return endMission(state, false, 'The SS Meridian was broken on the rocks.');
  }

  const mined = tryMine(ship, system.asteroids);
  if (mined) {
    audio.scanPing();
    spawnSparks(state, ship.x, ship.y, '#9fd8ff', 10);
    addLogEntry(state.log, state.time, `Mined ${mined.gained} minerals from a slow rock.`);
  }

  const radiation = checkRadiation(ship, system.zones, dt);
  if (radiation) {
    audio.alarm(dt);
    if (radiation.lost) return endMission(state, false, `Lost in the ${radiation.zone.name} storm.`);
  }

  const refuel = updateRefuel(ship, system.sites, dt);
  if (refuel) {
    if (refuel.kind === 'docked' && state.refuelNote !== 'docked') {
      addLogEntry(state.log, state.time, `Docked at ${refuel.site.name} — refuelling and repairs.`);
      state.refuelNote = 'docked';
    } else if (refuel.kind === 'scooping' && state.refuelNote !== 'scooping') {
      addLogEntry(state.log, state.time, 'Scooping Kestrel — tanks filling.');
      state.refuelNote = 'scooping';
    }
  } else if (state.refuelNote) {
    state.refuelNote = null;
  }

  // Scanning: E starts one; drifting out of range cancels it.
  state.scanTarget = scannableSite(ship, system.sites);
  if (input.scan && !state.scan && state.scanTarget) {
    state.scan = startScan(ship, system.sites);
    if (state.scan) audio.scanPing();
  }
  if (state.scan) {
    const result = updateScan(state.scan, ship, dt);
    if (result === 'done') {
      const site = state.scan.site;
      state.scan = null;
      addLogEntry(state.log, state.time, surveyLogLine(site));
      if (site.type === 'derelict') {
        const artifact = recoverArtifact(ship, site);
        audio.artifactChime();
        setBanner(state, 'ARTIFACT RECOVERED', `${artifact} — ${site.hint}.`, '#e8b6ff', 5);
        addLogEntry(state.log, state.time, `Artifact recovered: ${artifact}.`);
      } else {
        audio.discoveryChime();
        setBanner(state, `${site.name.toUpperCase()} SURVEYED`, `${site.kind} — logged in the discovery log.`, '#7fe7ff', 3.5);
      }
      if (surveyPercent(system.sites) === 100) {
        return endMission(state, true, '');
      }
    } else if (result === 'cancelled') {
      state.scan = null;
    }
  }

  // Out of fuel and adrift: no thrust, no reachable fuel, the clock runs out.
  if (ship.fuel <= 0 && shipSpeed(ship) < 8) {
    const refuelAt = nearestRefuel(ship, system.sites);
    if (refuelAt.dist > 600) {
      state.adriftTimer += dt;
      if (state.adriftTimer > 6) {
        return endMission(state, false, 'Out of fuel, adrift beyond rescue — the survey ends here.');
      }
    } else {
      state.adriftTimer = 0;
    }
  } else {
    state.adriftTimer = 0;
  }

  // Particles fade.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  audio.setEngine(ship.thrusting, shipSpeed(ship));
}

function endMission(state, won, reason) {
  state.status = won ? 'won' : 'lost';
  state.loseReason = reason;
  state.scan = null;
  if (won) {
    audio.discoveryChime();
    addLogEntry(state.log, state.time, 'SURVEY COMPLETE — all sites charted, all artifacts home.');
  } else {
    addLogEntry(state.log, state.time, `MISSION FAILED — ${reason}`);
  }
}

function drawFrame(state) {
  const camera = cameraFor(state.ship);
  drawSpace(ctx, state.system, camera, state.time);
  drawStar(ctx, camera);
  drawZones(ctx, state.system, camera);
  drawSites(ctx, state.system, camera, state.time);
  drawAsteroids(ctx, state.system, camera);
  drawBeacon(ctx, state.beacon, camera);
  drawShip(ctx, state.ship, camera, state.time);
  drawScan(ctx, state.scan, state.ship, camera, state.time);
  // Impact and mining sparks.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life * 1.6);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawRadiationVignette(ctx, state.ship, state.system);
  if (state.status === 'title') {
    drawTitle(ctx, state);
    return;
  }
  if (state.showMap) {
    drawMap(ctx, state);
    return;
  }
  drawHud(ctx, state);
  drawBanner(ctx, state.banner, state.time);
  if (state.status === 'won' || state.status === 'lost') drawEnd(ctx, state);
  if (state.status === 'paused') drawPaused(ctx);
}

// ---- Input: keyboard + mouse, the only controls the game needs. ----

const keys = new Set();
let scanQueued = false;

function readInput() {
  const turn = (keys.has('KeyA') || keys.has('ArrowLeft') ? -1 : 0)
    + (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
  const input = {
    turn,
    thrust: keys.has('KeyW') || keys.has('ArrowUp'),
    brake: keys.has('KeyS') || keys.has('ArrowDown') || keys.has('Space'),
    scan: scanQueued,
  };
  scanQueued = false;
  return input;
}

function screenToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = ((clientX - rect.left) / rect.width) * VIEW.width;
  const sy = ((clientY - rect.top) / rect.height) * VIEW.height;
  const camera = cameraFor(state.ship);
  return { x: sx + camera.x, y: sy + camera.y };
}

function screenToMapWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = ((clientX - rect.left) / rect.width) * VIEW.width;
  const sy = ((clientY - rect.top) / rect.height) * VIEW.height;
  const t = mapTransform(VIEW.width - 320, VIEW.height - 140, 3500);
  const cx = 160;
  const cy = 70;
  const mx = sx - cx + (VIEW.width - 320) / 2;
  const my = sy - cy + (VIEW.height - 140) / 2;
  return { x: (mx - (VIEW.width - 320) / 2) / t.scale, y: (my - (VIEW.height - 140) / 2) / t.scale };
}

const state = createWorld(seed);
window.__game = { state, createWorld, stepWorld };

if (shotName) {
  // Staged screenshot: play the real rules forward, then hold the frame.
  state.status = 'playing';
  const staged = stageShot(shotName, state, stepWorld, audio);
  if (staged === 'map') state.showMap = true;
  drawFrame(state);
} else {
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    audio.ensure();
    if (e.code === 'Enter' && state.status === 'title') {
      state.status = 'playing';
      return;
    }
    if (e.code === 'KeyR') {
      const fresh = createWorld(seed);
      Object.assign(state, fresh);
      state.status = 'playing';
      return;
    }
    if ((e.code === 'KeyP' || e.code === 'Escape') && (state.status === 'playing' || state.status === 'paused')) {
      state.status = state.status === 'playing' ? 'paused' : 'playing';
      return;
    }
    if (e.code === 'KeyM' && state.status === 'playing') {
      state.showMap = !state.showMap;
      return;
    }
    if (e.code === 'KeyE' && state.status === 'playing') scanQueued = true;
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('mousedown', (e) => {
    audio.ensure();
    if (state.status === 'title') {
      state.status = 'playing';
      return;
    }
    if (state.status !== 'playing') return;
    if (state.showMap) {
      const w = screenToMapWorld(e.clientX, e.clientY);
      state.beacon = w;
      state.showMap = false;
      return;
    }
    state.beacon = screenToWorld(e.clientX, e.clientY);
  });

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    stepWorld(state, readInput(), dt);
    drawFrame(state);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
