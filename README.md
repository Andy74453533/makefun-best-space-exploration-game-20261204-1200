# STARWARD — A Survey of the Veridia Reach

[![make.fun — best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Andy74453533/makefun-best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Andy74453533/makefun-best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Entry for the [make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200) — a $175 prize pool shared by the top 50 entries.

## The game

**STARWARD** is an original 2D space exploration game that runs entirely from static files — no build step, no network requests. You are the surveyor of the *Kestrel*, mapping the Veridia Reach:

- **Explore a living star system** — eight planets on slow real orbits around the star Veridia, plus Wayfarer Station, the derelict colony ship *SS Meridian*, and a bending-light anomaly called the Shimmer.
- **Scan to discover** — hold Space near an uncharted world to reveal it; every discovery lands in the ship's log with its own story.
- **Harvest and trade** — dock (E) to take ore, ice and xenodata from the worlds you chart, then sell the cargo at Wayfarer Station.
- **Fuel is the real puzzle** — the drive drinks fuel with every burn. Refuel at the station for credits, or skim the gas giant Kargath's clouds to scoop it free. Run dry between the stars and the survey ends.
- **Hazards** — a drifting asteroid belt between Ferrum and Glaciem will tear the hull open; the star itself burns.
- **Win the survey** — scan all ten wonders, then return to Wayfarer Station and file the chart. Score rewards discoveries, credits kept, and a fast survey.

Keyboard + mouse. `W` thrust, `S` brake, `A`/`D` steer, click a world to set an autopilot course, `Space` scan, `E` dock / harvest / sell / refuel, `P` pause, `R` restart, `M` mute. Sound is synthesised with Web Audio — no audio files.

## How it runs

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Serve `game/` with any static server and open `game/index.html` in desktop Chrome to play. `node serve.ts` serves it on http://localhost:8080.

## Layout

- `game/index.html` — page shell: canvas and the screen-reader status line
- `game/src/config.js` — world constants, the planet catalog, stations and sites, key bindings
- `game/src/random.js` — seeded RNG, so a screenshot seed always stages the same sky
- `game/src/world.js` — the simulation: ship physics, orbits, scanning, docking, cargo, fuel, win/lose
- `game/src/input.js` — keyboard and mouse
- `game/src/render.js` — canvas renderer: the star system, the Kestrel, HUD, discovery log, minimap, screens
- `game/src/sound.js` — synthesised Web Audio effects (no audio files)
- `game/src/shots.js` — the staged screenshot scenes: an autopilot plays the real rules forward
- `game/src/main.js` — boot and the one loop, screens, shot mode
- `shots.json` — the four screenshots and the `?shot=` scene behind each
