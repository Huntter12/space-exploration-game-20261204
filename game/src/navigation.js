// Navigation: the nav beacon, distances, and what the full-system map shows.
// The beacon is the player's plan drawn on the sky; the map is the whole survey.

/** Distance between two points in world units. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest survey site to the ship, and how far it is. */
export function nearestSite(ship, sites) {
  let best = null;
  let bestDist = Infinity;
  for (const site of sites) {
    const d = distance(ship.x, ship.y, site.x, site.y) - site.radius;
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return { site: best, dist: Math.max(0, bestDist) };
}

/** The nearest place that sells fuel: a station, or the gas giant Kestrel. */
export function nearestRefuel(ship, sites) {
  let best = null;
  let bestDist = Infinity;
  for (const site of sites) {
    if (!site.fuelSource) continue;
    const d = distance(ship.x, ship.y, site.x, site.y);
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return { site: best, dist: bestDist };
}

/** Format a distance for the HUD: whole units, grouped. */
export function formatDistance(d) {
  return `${Math.round(d).toLocaleString('en-US')} u`;
}

/** Map the world onto the map overlay: centre the system, fit the chart. */
export function mapTransform(viewWidth, viewHeight, worldRadius) {
  const scale = Math.min(viewWidth, viewHeight) / 2 / (worldRadius * 1.08);
  return {
    scale,
    toScreen: (x, y) => [viewWidth / 2 + x * scale, viewHeight / 2 + y * scale],
  };
}
