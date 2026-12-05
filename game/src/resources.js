// resources.js — fuel, hull, minerals, artifacts and survey bookkeeping.
// One object holds the run's numbers; every change goes through here so the
// HUD, the log and the win/lose checks always agree.

import { TUNING } from './config.js';

/** Fresh run resources. */
export function createResources() {
  return {
    fuel: TUNING.fuelMax,
    hull: TUNING.hullMax,
    minerals: 0,
    artifacts: [],        // recovered artifact names, in order
    missionTime: 0,       // seconds since launch
    outcome: null,        // null | 'won' | 'adrift' | 'destroyed'
    outcomeReason: '',
  };
}

/** Mission clock as T+HH:MM:SS. */
export function formatClock(seconds) {
  const s = Math.floor(seconds);
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `T+${hh}:${mm}:${ss}`;
}

/** Burn fuel; returns false when the tank ran dry this frame. */
export function burnFuel(res, amount) {
  if (res.outcome) return false;
  res.fuel = Math.max(0, res.fuel - amount);
  if (res.fuel <= 0) {
    res.outcome = 'adrift';
    res.outcomeReason = 'Fuel exhausted — SS Meridian drifts dark in the Emberline.';
    return false;
  }
  return true;
}

/** Damage the hull; returns false when the ship was destroyed. */
export function damageHull(res, amount) {
  if (res.outcome) return false;
  res.hull = Math.max(0, res.hull - amount);
  if (res.hull <= 0) {
    res.outcome = 'destroyed';
    res.outcomeReason = 'Hull breached — SS Meridian is lost with all hands.';
    return false;
  }
  return true;
}

/** Docked refuel + repair, called while slow at a station. */
export function refuelAndRepair(res, dt) {
  res.fuel = Math.min(TUNING.fuelMax, res.fuel + TUNING.refuelPerSecond * dt);
  res.hull = Math.min(TUNING.hullMax, res.hull + TUNING.repairPerSecond * dt);
}

/** Mining yield while drifting slowly through the belt. */
export function mineOre(res, dt) {
  res.minerals += TUNING.mineralsPerSecond * dt;
}

/** Whole minerals for the HUD (fractional ore accrues underneath). */
export function mineralCount(res) {
  return Math.floor(res.minerals);
}

/** Record a recovered artifact. */
export function recoverArtifact(res, wreck) {
  wreck.recovered = true;
  res.artifacts.push(wreck.artifact);
}

/** Total survey %: the mean scan of the six planets. */
export function surveyPercent(planets) {
  if (!planets.length) return 0;
  let sum = 0;
  for (const p of planets) sum += p.scanProgress || 0;
  return sum / planets.length;
}

/** Win check: every planet surveyed and every artifact home. */
export function checkWin(res, planets) {
  if (res.outcome) return false;
  if (surveyPercent(planets) >= 100 && res.artifacts.length >= 3) {
    res.outcome = 'won';
    res.outcomeReason = 'Survey complete — every world mapped, every artifact home.';
    return true;
  }
  return false;
}
