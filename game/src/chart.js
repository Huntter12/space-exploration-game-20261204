// chart.js — the system chart (M key): the whole Emberline system on one
// screen, filling the frame. The chart circle takes the left two-thirds;
// the right third holds the survey-by-world bars and the artifact ledger;
// the legend sits in the left strip. Labels are one line each, placed by
// site kind (planets above, wrecks below, stations right) so none overlap.

import { WORLD, PLANETS, BELT, TUNING, stormCentres } from './config.js';
import { surveyPercent, mineralCount, windowLeft, formatWindowLeft } from './resources.js';
import { nextTarget } from './route.js';

// Placed label boxes for this chart frame: label() nudges a new label down
// until it clears every label already placed, so no two labels print on
// top of each other. Reset at the start of every drawChart.
let placedLabels = [];

/** The chart's geometry for a 1280x480 frame (scales with the canvas). */
function layout(w, h) {
  const cx = Math.round(w * 0.3125);       // chart circle centre (400 @ 1280)
  const cy = Math.round(h * 0.546);        // 262 @ 480
  const outer = Math.min((h - 88) / 2, (cx - 24)); // orbit radius on screen
  const scale = outer / WORLD.maxOrbit;
  return { cx, cy, outer, scale, rightX: cx + outer + 52, rightW: w - (cx + outer + 52) - 24 };
}

/**
 * Draw the chart over the whole canvas. `state` carries planets, wrecks,
 * stations, ship, resources and mission time.
 */
export function drawChart(ctx, state, w, h) {
  const { ship, res } = state;
  placedLabels = [];
  const L = layout(w, h);
  const X = (wx) => L.cx + wx * L.scale;
  const Y = (wy) => L.cy + wy * L.scale;

  // Dim the game behind the chart.
  ctx.fillStyle = 'rgba(3, 8, 16, 0.90)';
  ctx.fillRect(0, 0, w, h);

  // Header: title + totals across the top, plus the next move.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#e8f2f4';
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('EMBERLINE SYSTEM — CHART', w / 2, 32);
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fd8e8';
  const survey = Math.floor(surveyPercent(state.planets));
  const nx = nextTarget(state);
  const nextLine = nx ? `    ·    NEXT: ${nx.name.toUpperCase()}${nx.value >= 3 ? ' ★★★' : nx.value === 2 ? ' ★★' : ' ★'} — ${Math.floor(nx.pct)}% — ${Math.round(nx.dist).toLocaleString('en-US')}u` : '    ·    SURVEY COMPLETE';
  ctx.fillText(
    `SURVEY ${survey}%    ·    ARTIFACTS ${res.artifacts.length}/3    ·    MINERALS ${mineralCount(res)}    ·    FUEL ${Math.floor(res.fuel)}%    ·    HULL ${Math.floor(res.hull)}%    ·    WINDOW ${formatWindowLeft(res)} LEFT${nextLine}`,
    w / 2, 56,
  );
  ctx.strokeStyle = 'rgba(120, 200, 230, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(24, 68);
  ctx.lineTo(w - 24, 68);
  ctx.stroke();

  // Asteroid belt band.
  ctx.strokeStyle = 'rgba(180, 150, 110, 0.30)';
  ctx.lineWidth = Math.max(3, BELT.halfWidth * 2 * L.scale);
  ctx.beginPath();
  ctx.arc(L.cx, L.cy, BELT.radius * L.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(200, 170, 120, 0.85)';
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  // Lower-left stretch of the belt, clear of the ship label and the legend.
  const beltA = (Math.PI * 3) / 4;
  ctx.fillText('ASTEROID BELT',
    L.cx + Math.cos(beltA) * BELT.radius * L.scale + 6,
    L.cy + Math.sin(beltA) * BELT.radius * L.scale - 4);

  // Orbit rings.
  ctx.strokeStyle = 'rgba(140, 190, 220, 0.22)';
  ctx.lineWidth = 1;
  for (const p of PLANETS) {
    ctx.beginPath();
    ctx.arc(L.cx, L.cy, p.orbit * L.scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Radiation zones.
  for (const s of stormCentres(res.missionTime)) {
    ctx.fillStyle = 'rgba(255, 80, 40, 0.18)';
    ctx.strokeStyle = 'rgba(255, 120, 60, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(X(s.x), Y(s.y), s.radius * L.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Label to the left of the circle so it never sits on a wreck inside.
    label(ctx, X(s.x) - s.radius * L.scale - 6, Y(s.y) + 4, `☢ ${s.name.toUpperCase()}`, '#ffb08a', 'right');
  }

  // The star.
  const starR = Math.max(9, WORLD.starRadius * L.scale);
  const g = ctx.createRadialGradient(L.cx, L.cy, 0, L.cx, L.cy, starR * 3);
  g.addColorStop(0, 'rgba(255, 190, 90, 0.9)');
  g.addColorStop(0.35, 'rgba(255, 120, 50, 0.45)');
  g.addColorStop(1, 'rgba(255, 120, 50, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(L.cx, L.cy, starR * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(L.cx, L.cy, starR, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, L.cx, L.cy + starR + 16, 'EMBERLINE PRIME', '#2a1a08', 'center', '#ffd9a0');

  // Planets: marker dot, one-line label above the marker.
  for (const p of state.planets) {
    const px = X(p.x);
    const py = Y(p.y);
    const pr = Math.max(6, p.radius * L.scale * 0.9);
    ctx.fillStyle = p.palette[1];
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8f2f4';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (p.type === 'gas' || p.type === 'icegiant') {
      ctx.strokeStyle = 'rgba(232, 200, 140, 0.8)';
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.8, pr * 0.5, -0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
    const align = px < 260 ? 'left' : px < L.cx ? 'right' : 'left';
    const ax = align === 'right' ? px - pr - 6 : px + pr + 6;
    label(ctx, ax, py - pr - 2, `${p.name} — ${Math.floor(p.scanProgress)}%`, '#e8f2f4', align);
  }

  // Wrecks: amber diamonds, one-line label below the marker.
  for (const wr of state.wrecks) {
    const px = X(wr.x);
    const py = Y(wr.y);
    const mark = wr.recovered ? '#4aff8a' : '#ffb347';
    ctx.fillStyle = mark;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
    ctx.strokeStyle = mark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.stroke();
    const text = wr.recovered ? `${wr.name} ✓ ${wr.artifact}` : `${wr.name} — derelict`;
    const align = px < L.cx ? 'right' : 'left';
    const ax = align === 'right' ? px - 12 : px + 12;
    label(ctx, ax, py + 22, text, '#ffd9a0', align);
  }

  // Stations: teal rings, one-line label below the marker.
  for (const st of state.stations) {
    const px = X(st.x);
    const py = Y(st.y);
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#7dffb0';
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Label below the marker, flipping above it near the chart's bottom edge
    // so it never runs into the footer.
    const below = py < L.cy + L.outer - 40;
    label(ctx, px, below ? py + 22 : py - 14, `${st.name} — refuel`, '#bdf3d8', 'center');
  }

  // Ship marker: white triangle, label below.
  // H4: the fuel-range ring first — a dashed circle around the ship
  // showing how far the tank still reaches (~fuel x 40u of cruise). The
  // route decision is now a spatial constraint on the chart itself: a
  // target outside the ring costs a refuel stop first.
  const rangeR = Math.max(0, res.fuel) * TUNING.fuelRangePerUnit * L.scale;
  if (rangeR > 4) {
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = 'rgba(125, 232, 200, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(X(ship.x), Y(ship.y), rangeR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    const rangeLabel = `FUEL RANGE ~${Math.round(Math.max(0, res.fuel) * TUNING.fuelRangePerUnit).toLocaleString('en-US')}u`;
    const rlw = ctx.measureText(rangeLabel).width;
    // Label at the TOP of the ring, centred on the ship: the 45-degree
    // spot lands on the star's label when the ship sits far out, but the
    // top of the ring stays clear of the centre.
    const rx = Math.max(24, Math.min(w - rlw - 28, X(ship.x) - rlw / 2));
    const ry = Math.max(80, Math.min(h - 30, Y(ship.y) - rangeR - 8));
    ctx.fillStyle = 'rgba(3, 8, 16, 0.65)';
    ctx.fillRect(rx - 3, ry - 11, rlw + 6, 15);
    ctx.fillStyle = '#7de8c8';
    ctx.fillText(rangeLabel, rx, ry);
    ctx.restore();
  }
  const sx = X(ship.x);
  const sy = Y(ship.y);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2fbfae';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-9, -8);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(sx, sy, 17, 0, Math.PI * 2);
  ctx.stroke();
  // Label on the clear side: above the marker in the upper half, below it
  // in the lower half, so it never sits on the belt text or a planet label.
  label(ctx, sx, sy + (sy < L.cy ? -30 : 30), 'SS MERIDIAN — YOU', '#ffffff', 'center');

  // Legend, left strip under the header.
  const lx = 24;
  const ly = 92;
  ctx.fillStyle = 'rgba(4, 12, 20, 0.8)';
  ctx.fillRect(lx - 8, ly - 20, 172, 148);
  ctx.strokeStyle = 'rgba(120, 200, 230, 0.4)';
  ctx.strokeRect(lx - 8, ly - 20, 172, 148);
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#e8f2f4';
  ctx.textAlign = 'left';
  ctx.fillText('LEGEND', lx, ly - 4);
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  legendRow(ctx, lx, ly + 14, '#e8f2f4', '●', 'Planet — scan %');
  legendRow(ctx, lx, ly + 32, '#ffb347', '◆', 'Wreck — artifact');
  legendRow(ctx, lx, ly + 50, '#7dffb0', '○', 'Refuel station');
  legendRow(ctx, lx, ly + 68, '#ff7a3c', '☢', 'Radiation storm');
  legendRow(ctx, lx, ly + 86, '#ffffff', '▲', 'SS Meridian — you');
  ctx.fillStyle = '#8fb8c4';
  ctx.fillText('M — close chart', lx, ly + 108);
  ctx.fillText('click — set beacon', lx, ly + 124);

  // Right panels: survey by world, then artifacts and stations.
  drawSurveyPanel(ctx, state, L, 84, 196);
  drawLedgerPanel(ctx, state, L, 292, 148);

  // Footer.
  ctx.fillStyle = '#8fb8c4';
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('one ring = one orbit  ·  belt in amber  ·  storms in red  ·  dashed ring = fuel range  ·  ★ = survey value', L.cx, h - 16);
  ctx.textAlign = 'right';
  ctx.fillText('EMBERLINE SURVEY', w - 24, h - 16);
}

/** Right panel 1: a survey bar per world. */
function drawSurveyPanel(ctx, state, L, y, height) {
  const x = L.rightX;
  const w = L.rightW;
  panel(ctx, x, y, w, height, 'SURVEY BY WORLD');
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  let rowY = y + 30;
  for (const p of state.planets) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8f2f4';
    // H4: survey value as stars — a rich world is worth the detour.
    ctx.fillText(`${p.name} ${'★'.repeat(p.value || 1)}`, x + 14, rowY);
    ctx.fillStyle = '#8fb8c4';
    ctx.fillText(p.kind, x + 108, rowY);
    const barX = x + 268;
    const barW = w - 268 - 52;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(barX, rowY - 10, barW, 9);
    ctx.fillStyle = p.scanProgress >= 100 ? '#7dffb0' : '#5fb8d8';
    ctx.fillRect(barX, rowY - 10, barW * (p.scanProgress / 100), 9);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(`${Math.floor(p.scanProgress)}%`, x + w - 12, rowY);
    rowY += 26;
  }
}

/** Right panel 2: artifacts recovered and stations. */
function drawLedgerPanel(ctx, state, L, y, height) {
  const x = L.rightX;
  const w = L.rightW;
  panel(ctx, x, y, w, height, 'ARTIFACTS & STATIONS');
  ctx.font = '13px "Segoe UI", system-ui, sans-serif';
  let rowY = y + 30;
  const artifacts = ['Ember Astrolabe', 'Icarus Core', "Vigil's Last Log"];
  for (const name of artifacts) {
    const got = state.res.artifacts.includes(name);
    ctx.textAlign = 'left';
    ctx.fillStyle = got ? '#7dffb0' : '#8fb8c4';
    ctx.fillText(got ? `✓ ${name}` : `○ ${name}`, x + 14, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = got ? '#7dffb0' : '#5a7a88';
    ctx.fillText(got ? 'RECOVERED' : 'ABOARD A WRECK', x + w - 12, rowY);
    rowY += 24;
  }
  rowY += 4;
  for (const st of state.stations) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#bdf3d8';
    ctx.fillText(`○ ${st.name}`, x + 14, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8fb8c4';
    ctx.fillText('refuel + repair', x + w - 12, rowY);
    rowY += 24;
  }
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(4, 12, 20, 0.8)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(120, 200, 230, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fd8e8';
  ctx.textAlign = 'left';
  ctx.fillText(title, x + 14, y + 18);
}

function label(ctx, x, y, text, color, align, bg) {
  ctx.font = '12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  const tw = ctx.measureText(text).width;
  let bx = x;
  if (align === 'center') bx = x - tw / 2;
  if (align === 'right') bx = x - tw;
  // Nudge down until this label's box clears every label already placed.
  let by = y;
  for (let n = 0; n < 5; n++) {
    const hit = placedLabels.some((r) =>
      bx - 3 < r.x + r.w + 4 && bx + tw + 3 > r.x - 4 &&
      by - 11 < r.y + r.h + 4 && by + 4 > r.y - 4);
    if (!hit) break;
    by += 16;
  }
  placedLabels.push({ x: bx - 3, y: by - 11, w: tw + 6, h: 15 });
  ctx.fillStyle = bg || 'rgba(3, 8, 16, 0.65)';
  ctx.fillRect(bx - 3, by - 11, tw + 6, 15);
  ctx.fillStyle = color;
  ctx.fillText(text, x, by);
}

function legendRow(ctx, x, y, color, mark, text) {
  ctx.fillStyle = color;
  ctx.fillText(mark, x, y);
  ctx.fillStyle = '#c8dde4';
  ctx.fillText(text, x + 16, y);
}

