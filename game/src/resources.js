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
    refinedBatches: 0,    // H4: ore batches already refined into fuel
    artifacts: [],        // recovered artifact names, in order
    missionTime: 0,       // seconds since launch
    outcome: null,        // null | 'won' | 'adrift' | 'destroyed' | 'window'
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

/** H4: seconds of the return window left, never below zero. */
export function windowLeft(res) {
  return Math.max(0, TUNING.windowSeconds - res.missionTime);
}

/** H4: the countdown as MM:SS. */
export function formatWindowLeft(res) {
  const s = Math.floor(windowLeft(res));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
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

/** H4: salvage fuel from a wreck's tanks with its artifact. Returns the
 *  fuel actually gained (0 when the tank is already full). */
export function salvageFuel(res) {
  if (res.outcome) return 0;
  const gain = Math.min(TUNING.salvageFuel, TUNING.fuelMax - res.fuel);
  res.fuel += gain;
  return Math.floor(gain);
}

/** H4: refine whole batches of ore into fuel. Called after mining; returns
 *  the number of batches refined this call (0 most frames). */
export function refineOre(res) {
  if (res.outcome) return 0;
  const batches = Math.floor(res.minerals / TUNING.refineOreBatch) - res.refinedBatches;
  if (batches <= 0) return 0;
  res.refinedBatches += batches;
  res.minerals -= batches * TUNING.refineOreBatch;
  res.fuel = Math.min(TUNING.fuelMax, res.fuel + batches * TUNING.refineFuelGain);
  return batches;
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
    res.outcomeReason = `Survey complete — every world mapped, every artifact home. Efficiency ${efficiencyScore(res, planets)}%.`;
    return true;
  }
  return false;
}

/** H4: the return window closed before the survey finished. */
export function checkWindow(res, planets) {
  if (res.outcome) return false;
  if (res.missionTime >= TUNING.windowSeconds) {
    res.outcome = 'window';
    res.outcomeReason = `Return window closed — the survey ends at ${Math.floor(surveyPercent(planets))}% mapped, ${res.artifacts.length}/3 artifacts home. Efficiency ${efficiencyScore(res, planets)}%.`;
    return true;
  }
  return false;
}

/**
 * H4: efficiency score 0-100 — the number that rewards an efficient route.
 * Half the survey, a third the artifacts, the rest fuel in the tank and
 * window left on the clock: a fast, thrifty, complete survey scores near
 * 100; a slow, wasteful one scores in the 50s even if it finishes.
 */
export function efficiencyScore(res, planets) {
  const survey = surveyPercent(planets);
  const artifacts = Math.min(3, res.artifacts.length) * 10;
  const fuel = (res.fuel / TUNING.fuelMax) * 10;
  const time = Math.max(0, (TUNING.windowSeconds - res.missionTime) / TUNING.windowSeconds) * 10;
  return Math.max(0, Math.min(100, Math.round(survey * 0.5 + artifacts + fuel + time)));
}
