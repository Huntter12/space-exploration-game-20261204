# EMBERLINE SURVEY

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Huntter12/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Huntter12/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An entry in [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200) on make.fun.

Fly the survey ship **SS Meridian** through the Emberline system: six planets
to map, three derelict wrecks holding lost artifacts, two refuelling stations,
an asteroid belt to mine and two radiation storms to brave. Win by reaching
**100% survey and recovering all 3 artifacts**. Lose if fuel or hull hits zero.

## Controls

- **W / ↑** — thrust (Newtonian: the ship drifts, thrust accelerates)
- **A / D / ← / →** — steer
- **S / ↓** — reverse thrust
- **Space** — brake (retro-thrust)
- **E** (hold) — scan the nearest site, when close and slow
- **M** — open / close the system chart
- **Mouse click** — set a navigation beacon (the ship steers toward it while thrusting)

## Systems

- **Fuel** — thrust burns it; a long crossing costs a visible chunk. Dock slow
  at a station to refuel and repair.
- **Survey** — hold E near a planet to scan it 0–100%. A surveyed planet adds
  to the total survey percentage.
- **Wrecks** — scanning a derelict to 100% recovers its artifact, shows a
  banner and writes a line to the discovery log.
- **Minerals** — drift slowly through the asteroid belt to mine ore.
- **Radiation storms** — drifting red-orange zones that drain hull; the last
  wreck hides inside one, so entering is a risk–reward choice.
- **Discovery log** — every find, with its mission timestamp.

## Run

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Open the page in desktop Chrome. No network, no build step: `game/` is plain
static files. Sound is small WebAudio bleeps (oscillators only).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into the output directory and writes `dossier.json` with `buildDossier`
from `vendor/makefun-game.ts`. Running it twice writes identical bytes.

## Screenshots

`shots.json` lists the four staged shots, each a deterministic render of the
game's own code at a mid/late-game moment (`?shot=<name>&seed=1`):

1. `1-cover.jpg` — thrusting past gas giant Veyra, scanning the SS Halcyon
2. `2-scan.jpg` — scanning the Icarus Relay deep in the asteroid belt
3. `3-discovery.jpg` — artifact recovered over volcanic Pyros, survey complete
4. `4-map.jpg` — the system chart, every site labelled
