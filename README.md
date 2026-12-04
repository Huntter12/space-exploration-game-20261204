# STARWARD SURVEY

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Huntter12/space-exploration-game-20261204/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Huntter12/space-exploration-game-20261204/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

A survey ship charting the procedurally-named Veyra star system. Fly between
six named planets and three derelict wrecks, scan them, mine the asteroid belt,
scoop fuel from the ringed gas giant Kestrel, and recover three lost artifacts —
all before the hull gives out or the tank runs dry.

## Play

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. It plays offline, keyboard + mouse, no network, no build step.

```
node serve.ts        # then open http://localhost:8080
```

## Controls

| Key | Action |
| --- | --- |
| W / ↑ | Thrust |
| A / D, ← / → | Turn |
| S / ↓, Space | Brake |
| E | Scan a site in range / recover its artifact |
| M | Full system map (click a site to set a nav beacon) |
| Click | Set a nav beacon |
| P / Esc | Pause |
| R | Restart |

## The mission

- **Survey** all 6 planets and 3 derelicts (E in range) — the discovery log
  records every find with a mission timestamp.
- **Artifacts**: each derelict holds one of three lost relics. The wrecks sit
  deep in the asteroid belt and inside radiation storms — the richest sites
  are the most dangerous ones.
- **Fuel** is the route's price: thrust burns it, scooping Kestrel's upper air
  or docking slow at a station refills it. Run dry beyond rescue and the
  survey ends adrift.
- **Minerals**: brush a rock slowly to crack it open; hit one fast and it
  costs hull.
- **Win**: 100% survey with all 3 artifacts home. **Lose**: hull 0, or adrift
  out of fuel.

## Structure

`game/src/` splits the game by one clear job per file: `config.js` (tuning),
`system.js` (procedural system + names), `ship.js` (thrust/drift physics),
`navigation.js` (beacon + map), `scan.js` (scanning + discovery log),
`resources.js` (fuel/minerals/artifacts), `hazards.js` (asteroids, radiation),
`audio.js` (synthesised WebAudio), `render.js` (camera, space, planets, ship),
`hud.js` (HUD + log + panels), `main.js` (loop, states, win/lose),
`shots.js` (`?shot=` staging for the screenshots).

## Screenshots

`?shot=cover|scan|discovery|map&seed=1` stages the four screenshots from the
real rules: the cover at Kestrel, a scan in the belt, an artifact recovered,
and the full system chart.

## License

MIT — see LICENSE.
