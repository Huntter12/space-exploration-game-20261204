// planets.js — planet drawing: banded gas giants, cratered deserts, cracked
// ice, cloud-swirl oceans, lava-cracked volcanics and ringed ice giants.
// Each planet gets deterministic surface detail from a seeded generator keyed
// on its id, so every render of the same planet looks the same.

/** Mulberry32: small deterministic PRNG. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable numeric hash of a short string. */
export function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Precompute a planet's surface detail once: craters, cracks, cloud arcs,
 * lava veins and band wobble, all from the planet's own seed.
 */
export function buildPlanetDetail(planet) {
  const rng = mulberry32(hashString(planet.id));
  const detail = { craters: [], cracks: [], clouds: [], veins: [], bands: [] };
  const r = planet.radius;
  if (planet.type === 'desert' || planet.type === 'ice' || planet.type === 'volcanic') {
    const n = planet.type === 'desert' ? 26 : 14;
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * (r - 8);
      detail.craters.push({
        x: Math.cos(a) * d, y: Math.sin(a) * d,
        rad: 3 + rng() * (planet.type === 'desert' ? 13 : 8),
        shade: rng(),
      });
    }
  }
  if (planet.type === 'ice' || planet.type === 'icegiant') {
    for (let i = 0; i < 12; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * r * 0.8;
      const len = 18 + rng() * 46;
      const ang = rng() * Math.PI * 2;
      detail.cracks.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, len, ang });
    }
  }
  if (planet.type === 'ocean') {
    for (let i = 0; i < 16; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * r * 0.85;
      detail.clouds.push({
        x: Math.cos(a) * d, y: Math.sin(a) * d,
        rad: 8 + rng() * 26, arc: 0.8 + rng() * 1.8, rot: rng() * Math.PI * 2,
      });
    }
  }
  if (planet.type === 'volcanic') {
    for (let i = 0; i < 14; i++) {
      const a = rng() * Math.PI * 2;
      const d = Math.sqrt(rng()) * r * 0.75;
      const len = 26 + rng() * 52;
      const ang = rng() * Math.PI * 2;
      detail.veins.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, len, ang });
    }
  }
  if (planet.type === 'gas' || planet.type === 'icegiant') {
    const bands = planet.type === 'gas' ? 9 : 7;
    for (let i = 0; i < bands; i++) {
      detail.bands.push({
        y: -r + ((i + 0.5) / bands) * r * 2,
        h: (r * 2) / bands * (0.7 + rng() * 0.6),
        wobble: 2 + rng() * 6,
        phase: rng() * Math.PI * 2,
        color: planet.palette[i % planet.palette.length],
      });
    }
  }
  return detail;
}

/** Atmosphere glow: a soft halo just outside the disc. */
function drawAtmosphere(ctx, planet) {
  const r = planet.radius;
  const g = ctx.createRadialGradient(0, 0, r * 0.82, 0, 0, r * 1.28);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.72, planet.atmosphere);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
  ctx.fill();
}

/** The planet's own shadow: night side darkening from the star's direction. */
function drawNightSide(ctx, planet) {
  const r = planet.radius;
  // The star sits toward world origin; the night side faces away from it.
  const ang = Math.atan2(planet.y, planet.x);
  const g = ctx.createLinearGradient(
    Math.cos(ang) * -r, Math.sin(ang) * -r,
    Math.cos(ang) * r, Math.sin(ang) * r,
  );
  g.addColorStop(0, 'rgba(2, 4, 12, 0.42)');
  g.addColorStop(0.55, 'rgba(2, 4, 12, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Rings for Veyra and Nhal: tilted ellipses behind and in front. */
function drawRings(ctx, planet, front) {
  const r = planet.radius;
  const tilt = planet.type === 'gas' ? -0.32 : 0.24;
  const inner = r * 1.25;
  const outer = r * (planet.type === 'gas' ? 1.95 : 1.7);
  ctx.save();
  ctx.rotate(tilt);
  ctx.scale(1, 0.24);
  ctx.beginPath();
  if (front) {
    // Front arc only: the lower half of the ring passes over the disc.
    ctx.arc(0, 0, (inner + outer) / 2, 0, Math.PI);
    ctx.lineWidth = outer - inner;
    ctx.strokeStyle = planet.type === 'gas'
      ? 'rgba(232, 200, 140, 0.5)' : 'rgba(200, 230, 240, 0.55)';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, inner + (outer - inner) * 0.32, 0, Math.PI);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.6)';
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, (inner + outer) / 2, Math.PI, Math.PI * 2);
    ctx.lineWidth = outer - inner;
    ctx.strokeStyle = planet.type === 'gas'
      ? 'rgba(210, 175, 120, 0.38)' : 'rgba(190, 220, 235, 0.4)';
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw one planet at its world position. planet.detail must be built. */
export function drawPlanet(ctx, planet, time) {
  const r = planet.radius;
  ctx.save();
  ctx.translate(planet.x, planet.y);

  if (planet.type === 'gas' || planet.type === 'icegiant') drawRings(ctx, planet, false);
  drawAtmosphere(ctx, planet);

  // Disc, clipped so every surface mark stays inside it.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();

  if (planet.type === 'gas' || planet.type === 'icegiant') {
    const base = planet.type === 'gas' ? '#8a5a2e' : '#3f6a7d';
    ctx.fillStyle = base;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    for (const b of planet.detail.bands) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      const steps = 24;
      for (let i = 0; i <= steps; i++) {
        const x = -r + (i / steps) * r * 2;
        const y = b.y + Math.sin(i / steps * Math.PI * 2 + b.phase) * b.wobble;
        if (i === 0) ctx.moveTo(x, y - b.h / 2);
        else ctx.lineTo(x, y - b.h / 2);
      }
      for (let i = steps; i >= 0; i--) {
        const x = -r + (i / steps) * r * 2;
        const y = b.y + Math.sin(i / steps * Math.PI * 2 + b.phase) * b.wobble;
        ctx.lineTo(x, y + b.h / 2);
      }
      ctx.closePath();
      ctx.fill();
    }
    if (planet.type === 'gas') {
      // The Great Ember Spot: a slow oval storm.
      const sx = Math.sin(time * 0.05) * 30;
      ctx.fillStyle = 'rgba(190, 80, 40, 0.75)';
      ctx.beginPath();
      ctx.ellipse(40 + sx, 52, 42, 20, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240, 170, 110, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(40 + sx, 52, 52, 27, -0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (planet.type === 'desert') {
    ctx.fillStyle = '#a34a28';
    ctx.fillRect(-r, -r, r * 2, r * 2);
    // Dune shading: broad soft patches.
    for (let i = 0; i < 7; i++) {
      const c = planet.detail.craters[i];
      if (!c) continue;
      ctx.fillStyle = i % 2 ? 'rgba(220, 140, 80, 0.25)' : 'rgba(90, 40, 15, 0.25)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.rad * 3.2, c.rad * 1.7, i, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const c of planet.detail.craters) {
      ctx.fillStyle = c.shade > 0.5 ? 'rgba(60, 22, 8, 0.55)' : 'rgba(30, 12, 5, 0.6)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(230, 160, 100, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.rad, Math.PI * 0.9, Math.PI * 1.9);
      ctx.stroke();
    }
  } else if (planet.type === 'ice') {
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#e8f6fa');
    g.addColorStop(0.5, '#bfe3ee');
    g.addColorStop(1, '#7fb8cc');
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    for (const c of planet.detail.cracks) {
      ctx.strokeStyle = 'rgba(40, 90, 120, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x + Math.cos(c.ang) * c.len, c.y + Math.sin(c.ang) * c.len);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(230, 250, 255, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(c.x + 2, c.y - 2);
      ctx.lineTo(c.x + Math.cos(c.ang) * c.len * 0.8, c.y + Math.sin(c.ang) * c.len * 0.8);
      ctx.stroke();
    }
    for (const c of planet.detail.craters) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.rad * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.type === 'ocean') {
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#2f9e8f');
    g.addColorStop(0.45, '#1f6fb2');
    g.addColorStop(1, '#174e80');
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    // Landmass hints: two dark teal continents.
    ctx.fillStyle = 'rgba(20, 90, 70, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, -r * 0.2, r * 0.42, r * 0.26, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.4, r * 0.42, r * 0.3, r * 0.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Cloud swirls.
    for (const c of planet.detail.clouds) {
      ctx.strokeStyle = 'rgba(240, 250, 250, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.rad, c.rot, c.rot + c.arc);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240, 250, 250, 0.3)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.rad * 0.7, c.rot + 0.4, c.rot + c.arc * 0.7);
      ctx.stroke();
    }
  } else if (planet.type === 'volcanic') {
    // Basalt kept light enough to read against dark space: the lava, not
    // the dark, is what the eye should find first.
    ctx.fillStyle = '#453129';
    ctx.fillRect(-r, -r, r * 2, r * 2);
    for (let i = 0; i < 6; i++) {
      const c = planet.detail.craters[i];
      if (!c) continue;
      ctx.fillStyle = 'rgba(94, 64, 46, 0.8)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.rad * 2.4, c.rad * 1.5, i * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Glowing lava veins, pulsing with the planet's heat.
    const pulse = 0.85 + Math.sin(time * 2.2) * 0.15;
    ctx.save();
    ctx.shadowColor = '#ff6a2a';
    ctx.shadowBlur = 18;
    for (const v of planet.detail.veins) {
      ctx.strokeStyle = `rgba(255, ${Math.floor(110 + 60 * pulse)}, 42, ${0.7 + 0.3 * pulse})`;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(v.x, v.y);
      ctx.lineTo(v.x + Math.cos(v.ang) * v.len, v.y + Math.sin(v.ang) * v.len);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 200, 100, 0.95)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(v.x, v.y);
      ctx.lineTo(v.x + Math.cos(v.ang) * v.len, v.y + Math.sin(v.ang) * v.len);
      ctx.stroke();
    }
    ctx.restore();
    for (const c of planet.detail.craters) {
      ctx.fillStyle = 'rgba(10, 6, 4, 0.7)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.rad * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawNightSide(ctx, planet);
  ctx.restore(); // unclip

  // Crisp rim light on the star-facing edge.
  const rimAng = Math.atan2(-planet.y, -planet.x);
  ctx.strokeStyle = 'rgba(255, 220, 170, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, rimAng - 1.1, rimAng + 1.1);
  ctx.stroke();

  if (planet.type === 'gas' || planet.type === 'icegiant') drawRings(ctx, planet, true);
  ctx.restore();
}
