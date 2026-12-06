// hud.js — HUD panels, discovery log and banners (DOM, not canvas).
// The log wraps whole words and never truncates a line mid-word; every line
// carries its mission timestamp.

import { formatClock, formatWindowLeft, mineralCount, surveyPercent, efficiencyScore, windowLeft } from './resources.js';
import { shipSpeed } from './physics.js';
import { dist } from './physics.js';
import { nextTarget } from './route.js';

const LOG_MAX_LINES = 6;

/** Grab the HUD elements once. */
export function bindHud(doc) {
  const $ = (id) => doc.getElementById(id);
  return {
    clock: $('hud-clock'),
    window: $('hud-window'),
    objective: $('hud-objective'),
    fuelBar: $('hud-fuel-bar'),
    fuelText: $('hud-fuel-text'),
    hullBar: $('hud-hull-bar'),
    hullText: $('hud-hull-text'),
    minerals: $('hud-minerals'),
    artifacts: $('hud-artifacts'),
    survey: $('hud-survey'),
    efficiency: $('hud-efficiency'),
    log: $('hud-log'),
    targetName: $('hud-target-name'),
    targetKind: $('hud-target-kind'),
    targetDist: $('hud-target-dist'),
    next: $('hud-next'),
    refuelName: $('hud-refuel-name'),
    refuelDist: $('hud-refuel-dist'),
    speed: $('hud-speed'),
    banner: $('hud-banner'),
    bannerTitle: $('hud-banner-title'),
    bannerSub: $('hud-banner-sub'),
    warn: $('hud-warn'),
    dock: $('hud-dock'),
  };
}

/** Append a complete line to the discovery log, newest last. */
export function logLine(hud, state, text) {
  const stamp = formatClock(state.res.missionTime);
  const line = `${stamp}  ${text}`;
  state.log.push(line);
  if (state.log.length > LOG_MAX_LINES) state.log.splice(0, state.log.length - LOG_MAX_LINES);
  hud.log.innerHTML = state.log
    .map((l) => `<div class="log-line">${escapeHtml(l)}</div>`)
    .join('');
  // Newest lines stay visible: the log is newest-last.
  hud.log.scrollTop = hud.log.scrollHeight;
}

/** Re-render the whole log from state.log (staged shots set it directly). */
export function refreshLog(hud, state) {
  hud.log.innerHTML = state.log
    .map((l) => `<div class="log-line">${escapeHtml(l)}</div>`)
    .join('');
  hud.log.scrollTop = hud.log.scrollHeight;
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Show a centred banner. `persistent` keeps it up (staged screenshots). */
export function showBanner(hud, state, title, sub, kind, persistent) {
  state.banner = {
    title, sub, kind: kind || 'info',
    until: state.time + (persistent ? 1e9 : 5),
    persistent: !!persistent,
  };
  hud.banner.classList.remove('hidden');
  hud.banner.classList.toggle('banner-win', kind === 'win');
  hud.banner.classList.toggle('banner-bad', kind === 'bad');
  hud.bannerTitle.textContent = title;
  hud.bannerSub.textContent = sub;
}

/** Hide the banner once its time is up (unless persistent). */
export function updateBanner(hud, state) {
  if (!state.banner) return;
  if (!state.banner.persistent && state.time > state.banner.until) {
    state.banner = null;
    hud.banner.classList.add('hidden');
  }
}

/** Refresh every HUD number and bar from the live state. */
export function updateHud(hud, state) {
  const { res, ship } = state;
  hud.clock.textContent = formatClock(res.missionTime);
  // H4: the return window countdown — the clock that makes route order
  // a decision. Turns urgent (red) under 5:00 left.
  const left = windowLeft(res);
  hud.window.textContent = `WINDOW ${formatWindowLeft(res)} LEFT`;
  hud.window.classList.toggle('urgent', left <= 300 && !res.outcome);
  hud.fuelBar.style.width = `${res.fuel.toFixed(1)}%`;
  hud.fuelBar.classList.toggle('low', res.fuel <= 25);
  hud.fuelText.textContent = `FUEL ${Math.floor(res.fuel)}%`;
  hud.hullBar.style.width = `${res.hull.toFixed(1)}%`;
  hud.hullBar.classList.toggle('low', res.hull <= 25);
  hud.hullText.textContent = `HULL ${Math.floor(res.hull)}%`;
  hud.minerals.textContent = `MINERALS ${mineralCount(res)}`;
  hud.artifacts.textContent = `ARTIFACTS ${res.artifacts.length}/3`;
  const survey = surveyPercent(state.planets);
  hud.survey.textContent = `SURVEY ${Math.floor(survey)}%`;
  // H4: efficiency — the score that rewards a fast, thrifty, complete route.
  hud.efficiency.textContent = `EFFICIENCY ${efficiencyScore(res, state.planets)}%`;
  hud.speed.textContent = `SPEED ${Math.round(shipSpeed(ship))} u/s`;

  // Nearest scannable target and nearest refuel point.
  const t = state.scan.target;
  if (t) {
    hud.targetName.textContent = t.name.toUpperCase();
    hud.targetKind.textContent = t.kind;
    hud.targetDist.textContent = `${Math.round(Math.max(0, dist(ship.x, ship.y, t.x, t.y) - t.radius))} u`;
  } else {
    hud.targetName.textContent = '—';
    hud.targetKind.textContent = 'no site in range';
    hud.targetDist.textContent = '';
  }
  let nearest = null;
  let nearestD = Infinity;
  for (const s of state.stations) {
    const d = dist(ship.x, ship.y, s.x, s.y);
    if (d < nearestD) { nearestD = d; nearest = s; }
  }
  if (nearest) {
    hud.refuelName.textContent = nearest.name.toUpperCase();
    hud.refuelDist.textContent = `${Math.round(nearestD)} u`;
  }

  // Next move: the highest-value unscanned world or unrecovered wreck.
  const nx = nextTarget(state);
  hud.next.textContent = nx
    ? `${nx.name.toUpperCase()}${'★'.repeat(nx.value || 1)} — ${Math.round(nx.dist).toLocaleString('en-US')}u`
    : '—';

  // Objective line follows progress.
  if (res.outcome === 'won') {
    hud.objective.textContent = `✓ SURVEY COMPLETE — Efficiency ${efficiencyScore(res, state.planets)}% · ${res.artifacts.length}/3 artifacts`;
  } else if (res.outcome === 'window') {
    hud.objective.textContent = '✗ RETURN WINDOW CLOSED — the survey ends where it stands';
  } else if (res.artifacts.length >= 3) {
    hud.objective.textContent = `OBJECTIVE: finish the survey — ${Math.floor(survey)}% mapped · window ${formatWindowLeft(res)} left`;
  } else {
    hud.objective.textContent = `OBJECTIVE: survey 6 worlds + recover 3 artifacts — ${Math.floor(survey)}% · ${res.artifacts.length}/3`;
  }

  // Warnings: low fuel, low hull, inside a storm, window closing.
  const warnings = [];
  if (res.fuel <= 25 && !res.outcome) warnings.push('⚠ LOW FUEL — dock at a station');
  if (res.hull <= 25 && !res.outcome) warnings.push('⚠ HULL CRITICAL');
  if (state.inStorm) warnings.push('⚠ RADIATION STORM — hull draining');
  if (left <= 300 && !res.outcome) warnings.push('⚠ RETURN WINDOW CLOSING');
  if (warnings.length) {
    hud.warn.textContent = warnings.join('   ');
    hud.warn.classList.remove('hidden');
  } else {
    hud.warn.classList.add('hidden');
  }

  // Docked indicator.
  if (state.docked) {
    hud.dock.textContent = `DOCKED — ${state.docked.name.toUpperCase()} · refuelling + repairing`;
    hud.dock.classList.remove('hidden');
  } else {
    hud.dock.classList.add('hidden');
  }
}
