# Emberfall Vale

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/xiaoxingxingo/emberfall-vale/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/xiaoxingxingo/emberfall-vale/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

An original open-world game for the make.fun bounty [Make the best open world game](https://make.fun/c/best-open-world-game-20261224-0000).

Cross the 4200x4200 Emberfall Vale before dusk: walk, drive the sail-cart, or take Finn's boat between the windmill village, Mirrorlake, Thornkeep Castle, Frostspire Peak, the Sunken Court and Gullwing Lighthouse. Follow the amber road on the minimap or the full map, run seven lantern errands, collect ember shards, and light all six beacons before the Dusk Festival.

## Play

Serve `game/` with any static file server and open `index.html` in a desktop browser. It plays offline with no network requests.

- WASD / arrow keys: move
- Shift: hurry
- E: board or leave the sail-cart and the boat
- Mouse click: set a waypoint and walk the road to it
- Mouse wheel: zoom
- M / Tab: full map
- P / Esc: pause
- R: restart

## Layout

- `game/` — the playable game, plain static files split by job under `game/src/`
- `screenshots/` — four real renders of the game
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the output and writes the dossier
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
