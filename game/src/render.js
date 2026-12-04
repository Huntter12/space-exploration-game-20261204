// Rendering: camera, starfield, the star, planets that read as places, the ship,
// thruster flame, scan rings, the beacon and the full-system map overlay.

import { COLOURS, VIEW, WORLD } from './config.js';
import { inRadiation } from './hazards.js';
import { surveyPercent } from './system.js';

/** Camera: follows the ship, clamped so the chart edge never shows void. */
export function cameraFor(ship) {
  return { x: ship.x - VIEW.width / 2, y: ship.y - VIEW.height / 2 };
}

export function drawSpace(ctx, system, camera, time) {
  ctx.fillStyle = COLOURS.space;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Parallax starfield: far layers move least.
  for (const star of system.stars) {
    const px = star.x - camera.x * (0.15 + star.layer * 0.12);
    const py = star.y - camera.y * (0.15 + star.layer * 0.12);
    const sx = ((px % 2600) + 2600) % 2600 - 660;
    const sy = ((py % 2000) + 2000) % 2000 - 640;
    const twinkle = 0.55 + 0.45 * Math.sin(time * 1.7 + star.tw);
    ctx.globalAlpha = twinkle * (1 - star.layer * 0.25);
    ctx.fillStyle = star.layer === 0 ? '#ffffff' : '#bcd8ff';
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawStar(ctx, camera) {
  const sx = -camera.x;
  const sy = -camera.y;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, WORLD.starRadius * 3.2);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.55)');
  glow.addColorStop(0.4, 'rgba(255, 150, 60, 0.18)');
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - WORLD.starRadius * 3.2, sy - WORLD.starRadius * 3.2, WORLD.starRadius * 6.4, WORLD.starRadius * 6.4);
  const body = ctx.createRadialGradient(sx - 40, sy - 40, 20, sx, sy, WORLD.starRadius);
  body.addColorStop(0, '#fff8dc');
  body.addColorStop(0.55, COLOURS.starCore);
  body.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, WORLD.starRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VEYRA', sx, sy + WORLD.starRadius + 22);
  ctx.textAlign = 'left';
}

export function drawZones(ctx, system, camera) {
  for (const zone of system.zones) {
    const zx = zone.x - camera.x;
    const zy = zone.y - camera.y;
    const g = ctx.createRadialGradient(zx, zy, zone.radius * 0.3, zx, zy, zone.radius);
    g.addColorStop(0, 'rgba(255, 60, 80, 0.05)');
    g.addColorStop(0.8, 'rgba(255, 60, 80, 0.10)');
    g.addColorStop(1, 'rgba(255, 60, 80, 0.22)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(zx, zy, zone.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 90, 110, 0.5)';
    ctx.setLineDash([8, 10]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(zx, zy, zone.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 150, 160, 0.85)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`RADIATION — ${zone.name}`, zx, zy - zone.radius - 8);
  }
}

function drawPlanet(ctx, site, camera, time) {
  const px = site.x - camera.x;
  const py = site.y - camera.y;
  if (px < -site.radius * 3 || px > VIEW.width + site.radius * 3 || py < -site.radius * 3 || py > VIEW.height + site.radius * 3) return;
  if (site.rings) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(232, 201, 138, 0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, site.radius * 1.75, site.radius * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240, 217, 160, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, site.radius * 1.45, site.radius * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  const g = ctx.createRadialGradient(px - site.radius * 0.35, py - site.radius * 0.4, site.radius * 0.1, px, py, site.radius);
  g.addColorStop(0, site.light);
  g.addColorStop(0.55, site.base);
  g.addColorStop(1, site.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(px, py, site.radius, 0, Math.PI * 2);
  ctx.fill();
  // Bands: gas giant stripes, volcanic cracks.
  ctx.save();
  ctx.beginPath();
  ctx.arc(px, py, site.radius, 0, Math.PI * 2);
  ctx.clip();
  for (const band of site.bands) {
    ctx.fillStyle = site.name === 'Pyra' ? 'rgba(255, 122, 60, 0.75)' : 'rgba(255, 240, 200, 0.28)';
    const h = site.radius * band.w;
    ctx.fillRect(px - site.radius, py + site.radius * band.y - h / 2, site.radius * 2, h);
  }
  for (const crater of site.craters) {
    const cx = px + Math.cos(crater.a) * crater.d * site.radius;
    const cy = py + Math.sin(crater.a) * crater.d * site.radius;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, crater.r * site.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, crater.r * site.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Terminator shadow: night falls on the far side from the star.
  const night = ctx.createLinearGradient(px - site.radius, py - site.radius, px + site.radius, py + site.radius);
  night.addColorStop(0, 'rgba(2, 4, 12, 0)');
  night.addColorStop(1, 'rgba(2, 4, 12, 0.45)');
  ctx.fillStyle = night;
  ctx.fillRect(px - site.radius, py - site.radius, site.radius * 2, site.radius * 2);
  ctx.restore();
  // Atmosphere rim for the worlds that have one.
  if (site.name === 'Brine' || site.name === 'Thessaly' || site.name === 'Kestrel') {
    ctx.strokeStyle = site.name === 'Brine' ? 'rgba(190, 225, 255, 0.5)' : 'rgba(140, 220, 170, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, site.radius + 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawSiteLabel(ctx, site, px, py);
}

function drawDerelict(ctx, site, camera, time) {
  const px = site.x - camera.x;
  const py = site.y - camera.y;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.sin(time * 0.3 + site.x) * 0.06);
  ctx.strokeStyle = '#9aa8b8';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#2a3442';
  // Broken hull: two hull plates and a spar, drifting.
  ctx.beginPath();
  ctx.moveTo(-26, -8);
  ctx.lineTo(4, -14);
  ctx.lineTo(10, 6);
  ctx.lineTo(-18, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(12, -4);
  ctx.lineTo(30, 2);
  ctx.lineTo(24, 10);
  ctx.lineTo(10, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Artifact glint: a slow pulse the eye can find.
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.2);
  ctx.fillStyle = `rgba(232, 182, 255, ${0.55 + 0.45 * pulse})`;
  ctx.beginPath();
  ctx.arc(2, -2, 3.5 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Dashed survey ring while unscanned.
  if (!site.scanned) {
    ctx.strokeStyle = 'rgba(232, 182, 255, 0.55)';
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, site.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawSiteLabel(ctx, site, px, py);
}

function drawStation(ctx, site, camera, time) {
  const px = site.x - camera.x;
  const py = site.y - camera.y;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#cfe8ff';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#1c2f45';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16);
    ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
    ctx.stroke();
  }
  ctx.restore();
  // Docking beacon light.
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(94, 230, 168, ${0.5 + 0.5 * blink})`;
  ctx.beginPath();
  ctx.arc(px, py - 30, 3, 0, Math.PI * 2);
  ctx.fill();
  drawSiteLabel(ctx, site, px, py);
}

function drawSiteLabel(ctx, site, px, py) {
  const labelY = py + (site.radius || 30) + 20;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const scanned = site.scanned;
  ctx.fillStyle = scanned ? 'rgba(160, 220, 180, 0.9)' : 'rgba(207, 232, 255, 0.95)';
  ctx.fillText(site.scanned && site.type !== 'station' ? `✓ ${site.name}` : site.name, px, labelY);
  if (site.type !== 'station') {
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(127, 168, 204, 0.9)';
    ctx.fillText(site.kind, px, labelY + 14);
  }
  ctx.textAlign = 'left';
}

export function drawSites(ctx, system, camera, time) {
  for (const site of system.sites) {
    if (site.type === 'planet') drawPlanet(ctx, site, camera, time);
    else if (site.type === 'derelict') drawDerelict(ctx, site, camera, time);
    else drawStation(ctx, site, camera, time);
  }
}

export function drawAsteroids(ctx, system, camera) {
  ctx.fillStyle = '#8d7f74';
  for (const rock of system.asteroids) {
    const rx = rock.x - camera.x;
    const ry = rock.y - camera.y;
    if (rx < -40 || rx > VIEW.width + 40 || ry < -40 || ry > VIEW.height + 40) continue;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(rock.angle);
    ctx.fillStyle = `rgb(${Math.round(141 * rock.shade)}, ${Math.round(127 * rock.shade)}, ${Math.round(116 * rock.shade)})`;
    ctx.beginPath();
    for (let i = 0; i < rock.points.length; i += 1) {
      const a = (i / rock.points.length) * Math.PI * 2;
      const r = rock.radius * rock.points[i];
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawBeacon(ctx, beacon, camera) {
  if (!beacon) return;
  const bx = beacon.x - camera.x;
  const by = beacon.y - camera.y;
  ctx.strokeStyle = COLOURS.beacon;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(bx, by, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(bx - 18, by);
  ctx.lineTo(bx + 18, by);
  ctx.moveTo(bx, by - 18);
  ctx.lineTo(bx, by + 18);
  ctx.stroke();
}

/** The ship: a survey vessel — dish forward, solar wings, thruster flame behind. */
export function drawShip(ctx, ship, camera, time) {
  const sx = ship.x - camera.x;
  const sy = ship.y - camera.y;
  // Drift trail.
  for (const p of ship.trail) {
    const tx = p.x - camera.x;
    const ty = p.y - camera.y;
    ctx.globalAlpha = Math.max(0, p.life) * 0.8;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    flame.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
    flame.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Solar wings.
  ctx.fillStyle = '#2a4d8f';
  ctx.fillRect(-6, -20, 12, 7);
  ctx.fillRect(-6, 13, 12, 7);
  ctx.strokeStyle = '#7fb2ff';
  ctx.lineWidth = 1;
  ctx.strokeRect(-6, -20, 12, 7);
  ctx.strokeRect(-6, 13, 12, 7);
  // Hull.
  ctx.fillStyle = '#dfe9f2';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-14, -4);
  ctx.lineTo(-14, 4);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a7288';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Survey dish forward.
  ctx.strokeStyle = '#cfe8ff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(14, 0, 5, -Math.PI / 2.4, Math.PI / 2.4);
  ctx.stroke();
  ctx.fillStyle = '#5ee6a8';
  ctx.beginPath();
  ctx.arc(16, 0, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Low-fuel / low-hull warning ring.
  if (ship.fuel < 20 || ship.hull < 25) {
    const pulse = 0.35 + 0.3 * Math.sin(time * 5);
    ctx.strokeStyle = `rgba(255, 93, 93, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 30, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** The scan ring closing on a site, with a progress arc the eye can read. */
export function drawScan(ctx, scan, ship, camera, time) {
  if (!scan) return;
  const site = scan.site;
  const px = site.x - camera.x;
  const py = site.y - camera.y;
  const r = site.radius + 26 + Math.sin(time * 4) * 3;
  ctx.strokeStyle = COLOURS.scanRing;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(px, py, r, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(127, 231, 255, 0.25)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(px, py, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#7fe7ff';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${site.name.toUpperCase()} — ${Math.round(scan.progress * 100)}%`, px, py - r - 10);
  ctx.textAlign = 'left';
}

/** Radiation vignette while the ship sits inside a storm. */
export function drawRadiationVignette(ctx, ship, system) {
  if (!inRadiation(ship, system.zones)) return;
  const g = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.32,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.75,
  );
  g.addColorStop(0, 'rgba(255, 40, 60, 0)');
  g.addColorStop(1, 'rgba(255, 40, 60, 0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

/** Full-system map overlay (M): the whole chart, named, with survey progress. */
export function drawMap(ctx, state) {
  ctx.fillStyle = '#03060e';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Chart area: left of the legend, centred on the star.
  const chart = { x: 40, y: 84, w: 950, h: 580 };
  const scale = Math.min(chart.w, chart.h) / 2 / (3500 * 1.08);
  const toScreen = (x, y) => [chart.x + chart.w / 2 + x * scale, chart.y + chart.h / 2 + y * scale];
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SYSTEM CHART — VEYRA', 40, 44);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#7fa8cc';
  ctx.fillText(`Survey ${surveyPercent(state.system.sites)}%  •  Artifacts ${state.ship.artifacts}/3  •  Minerals ${state.ship.minerals}`, 40, 66);
  // Star.
  const [starX, starY] = toScreen(0, 0);
  const sg = ctx.createRadialGradient(starX, starY, 2, starX, starY, 22);
  sg.addColorStop(0, '#fff3c4');
  sg.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(starX, starY, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(starX, starY, 6, 0, Math.PI * 2);
  ctx.fill();
  // Belt ring.
  ctx.strokeStyle = 'rgba(160, 140, 120, 0.35)';
  ctx.setLineDash([3, 6]);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(starX, starY, ((state.system.belt.inner + state.system.belt.outer) / 2) * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Radiation zones.
  for (const zone of state.system.zones) {
    const [zx, zy] = toScreen(zone.x, zone.y);
    ctx.strokeStyle = 'rgba(255, 90, 110, 0.5)';
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(zx, zy, zone.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Sites.
  for (const site of state.system.sites) {
    const [sx, sy] = toScreen(site.x, site.y);
    const r = Math.max(3, site.radius * scale);
    ctx.fillStyle = site.type === 'planet' ? site.base : site.type === 'derelict' ? '#b48ec8' : '#5ee6a8';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    if (site.type !== 'station' && !site.scanned) {
      ctx.strokeStyle = 'rgba(232, 182, 255, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = site.scanned ? '#a0dcb4' : '#cfe8ff';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${site.scanned && site.type !== 'station' ? '✓ ' : ''}${site.name}`, sx + r + 5, sy + 4);
  }
  // Ship.
  const [shx, shy] = toScreen(state.ship.x, state.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shx, shy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shx, shy, 8, 0, Math.PI * 2);
  ctx.stroke();
  // Beacon.
  if (state.beacon) {
    const [bx, by] = toScreen(state.beacon.x, state.beacon.y);
    ctx.strokeStyle = COLOURS.beacon;
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(shx, shy);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  // Legend, right side.
  const lx = VIEW.width - 250;
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('LEGEND', lx, 110);
  ctx.font = '12px system-ui, sans-serif';
  const rows = [
    ['#c9a86a', 'Planet — fly close, press E to scan'],
    ['#b48ec8', 'Derelict — scan to recover an artifact'],
    ['#5ee6a8', 'Station — dock slow to refuel & repair'],
    ['#ff5d5d', 'Radiation — drains hull, artifacts inside'],
    ['#8d7f74', 'Asteroid belt — slow brush mines ore'],
  ];
  rows.forEach(([c, text], i) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(lx + 6, 134 + i * 24, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfe8ff';
    ctx.fillText(text, lx + 18, 138 + i * 24);
  });
  ctx.fillStyle = '#7fa8cc';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('M or click closes the chart. Click a site to set', lx, 280);
  ctx.fillText('a nav beacon; the HUD points the way.', lx, 298);
}
