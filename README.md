# Tideglass Chart

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/shim76688/best-maze-game-20261212-1200/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/shim76688/best-maze-game-20261212-1200/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

The harbour master's best chart sank with the tide. You are the brass
compass that still remembers it.

Sail reef corridors that start as dark, uncharted water and turn to gold
parchment as you explore — the little chart at the right fills in with
every turn you take. Somewhere far from harbour the tide gate burns gold:
reach it before the water turns. A barred brass gate blocks the true
route, and its key hides in a dead end, so the fastest line on the map is
never the one you can simply sail. Star shards reward detours, whirlpools
steal five seconds from the careless, reef sentinels patrol the later
charts and sweep you back to harbour, and a sonar ping — three per chart,
no more — stamps fresh knowledge onto the map and points its needle at
the gate.

Every chart is procedurally carved from a seed (same seed, same sea), and
each next chart is wider with more teeth: more shards to chase, more
whirlpools to gamble on, sentinels on patrol, and eventually a second
brass gate. Runs are timed and counted against par time and par steps,
and the score pays for speed, a tight route, shards, and how much of the
chart you bothered to fill in.

## How to play

- **Arrows / WASD** — sail one corridor at a time (hold to keep going)
- **Click a cell** — chart a route there and sail it; a locked gate stops
  you at its bars
- **Space** — sonar ping: reveals the water around you, needle to the gate
- **R** — restart the chart · **M** — mute · **Enter** — start / next chart

## Running it

No build step and no network: serve `game/` with any static file server
and open `index.html`, or open the file directly in a desktop browser.
Add `?seed=12345` for a different sea. The `?shot=play|deep|title|win`
parameters fast-forward real play into the states used for the
screenshots in `screenshots/`.

`node main.ts` (Node 22+) copies `game/` and `screenshots/` to
`MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` there.

## Source layout

- `game/src/maze.js` — carving the grid, flood distances, route finding
- `game/src/game.js` — the rules: gates, keys, shards, whirlpools,
  sentinels, sonar, scoring
- `game/src/levels.js` — how each chart grows
- `game/src/render.js` — painting the sunken chart on canvas
- `game/src/minimap.js` — the Charted Waters panel that fills as you go
- `game/src/input.js` — keyboard and click-to-sail
- `game/src/audio.js` — WebAudio blips, no audio files
- `game/src/rng.js` — the seeded random source
- `game/src/main.js` — screens, HUD, timing, the frame loop

MIT licensed; see `LICENSE`.
