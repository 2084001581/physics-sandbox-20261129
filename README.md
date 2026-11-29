[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/2084001581/physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/2084001581/physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

# Skybridge — Physics Sandbox

A complete 2D physics sandbox game that runs offline in a desktop browser from static files. Build bridges, towers and castles from wood, steel and rope — then roll balls across them, fire the cannon, and blow them up. No build step, no network requests, no libraries: a hand-written verlet physics engine (particles, breakable beams, solid planks) with synthesized WebAudio sound.

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server, e.g. `node serve.ts`) and click to start building.

## How to play

- **Drag** on the scene to place beams, boxes and balls. The beam tool snaps each end onto the nearest joint; fresh joints are held by scaffolding while you build, and cliff-top ends anchor themselves so a bridge stays put.
- **Tools (keys 1–9):** Wood beam (1), Steel beam (2), Rope (3), Wood box (4), Ball (5), Pin joint (6), Bomb (7), Erase (8), Cannon (9). The toolbar on the left shows them all.
- **World controls:** gravity modes (button or `G`: Normal → Low → Zero-G → Flipped), wind slider, pause (`P`), sound toggle, Roll Ball (`R`), Reset, Clear (`C`).
- **Challenges (top right):** Free Sandbox, Bridge the Gap (span the canyon within 26 beams, roll the ball to the flag — fewer beams, more stars), Reach the Star (build a tower to the golden star and hold it 5 seconds), Knockdown Castle (topple 70% of the box castle with 3 bombs). Earn up to 9 stars; your best score is kept in the browser.

## Physics

- Verlet particles joined by breakable distance constraints: wood snaps under strain, steel holds longer, ropes only pull.
- Beams are solid planks — balls roll along them — while steep truss members let a rolling ball pass through the frame the way a car drives through a bridge.
- Boxes are four-corner bodies, balls bounce, bombs blast beams apart, wind pushes everything sideways, and gravity can be flipped.
- Structures sag, sway and snap: a chain bridge hangs in a catenary, a tower leans until its braces give way.

## Files

- `game/index.html` — the page: canvas, toolbar, challenge panel, HUD.
- `game/src/config.js` — all tuning numbers, materials and colours.
- `game/src/physics.js` — the verlet engine: particles, constraints, collisions, explosions.
- `game/src/world.js` — tools, challenges, scoring and the demo scenes.
- `game/src/input.js` — keyboard and pointer input.
- `game/src/render.js` — all drawing: sky, cliffs, water, beams, boxes, balls, effects.
- `game/src/ui.js` — the DOM toolbar, top bar and challenge panel.
- `game/src/audio.js` — synthesized sound effects (WebAudio, no audio files).
- `game/src/shots.js` — the staged screenshot scenes (`?shot=start|play|flight|build`).
- `game/src/main.js` — boot, game loop, and a scripted self-test (`?selftest=1`).
- `game/src/random.js` — seeded random, so a seed replays the same scene.
- `screenshots/` — four real renders of the game running in a browser.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play (`node serve.ts` → http://localhost:8080).

## Screenshots

The cover shows a sagging bridge the moment its ball reaches the flag — 3 stars, +300 points. The others show the title over the showcase scene, cannon balls arcing over the canyon, and a player-built tower with a ball balanced on top.

## License

MIT — see `LICENSE`.
