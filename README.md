# driftlight

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Grace556/driftlight/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Grace556/driftlight/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

## DRIFTLIGHT — an open-world island in the browser

DRIFTLIGHT is a complete top-down open-world game in plain HTML5 canvas and JavaScript, with no libraries and no network requests. You arrive at Harbor's Rest on an island called the Driftlight: an old lighthouse that has gone dark. Follow the Tide Trail across the whole island — talk to Keeper Mira at the fountain, wake the windmill on the north road, read the standing stones, climb to the old observatory, and light the lighthouse at Beacon Point. Where the road ends, a boat waits at the dock: row out past the Sea Arch to Gull Rock and bring the beacon shard home. Travel on foot, in the red roadster or in the skiff, read the island map (M), watch the day pass, and bring the light back to the harbor. The game is tiny and self-contained: worldgen, terrain, buildings, a full day-to-night cycle, HUD, quest chain, minimap-style world map and an ending card are all in `game/src/`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

The game is static: `game/index.html` plus ES modules, so any static file server works (for example `python3 -m http.server 8080 --directory game`). No install, no build step, no network. The make.fun entry program is `main.ts` (`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/` to the output and writes `out/dossier.json`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
