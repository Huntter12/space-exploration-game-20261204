// Scanning and the discovery log: a scan answers, and every answer is written
// down with the mission clock, so the log is the survey's own record.

import { SCAN } from './config.js';
import { distance } from './navigation.js';

/** A mission-clock stamp: MM:SS since launch. */
export function missionClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Append a timestamped line to the discovery log (newest last, capped). */
export function addLogEntry(log, time, text) {
  log.push({ t: missionClock(time), text });
  if (log.length > 40) log.splice(0, log.length - 40);
  return log[log.length - 1];
}

/** The nearest unscanned survey site inside scan range, if any. */
export function scannableSite(ship, sites) {
  for (const site of sites) {
    if (site.scanned || (site.type !== 'planet' && site.type !== 'derelict')) continue;
    if (distance(ship.x, ship.y, site.x, site.y) - site.radius <= SCAN.range) return site;
  }
  return null;
}

/** Begin a scan; returns the scan state or null when nothing is in range. */
export function startScan(ship, sites) {
  const site = scannableSite(ship, sites);
  if (!site) return null;
  return { site, progress: 0 };
}

/**
 * Advance an active scan. The ship must stay in range; drifting out cancels it.
 * Returns 'done' when the survey lands, 'cancelled' when the ship leaves range,
 * 'scanning' while the ring is still closing.
 */
export function updateScan(scan, ship, dt) {
  if (!scan) return 'idle';
  const site = scan.site;
  const d = distance(ship.x, ship.y, site.x, site.y) - site.radius;
  if (d > SCAN.range + 40) return 'cancelled';
  scan.progress += dt / SCAN.seconds;
  if (scan.progress >= 1) {
    scan.progress = 1;
    site.scanned = true;
    return 'done';
  }
  return 'scanning';
}

/** The log line a finished survey writes, per site kind. */
export function surveyLogLine(site) {
  if (site.type === 'derelict') return `Wreck surveyed: ${site.name} — ${site.hint}.`;
  return `Surveyed ${site.name} (${site.kind}).`;
}
