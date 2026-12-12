# DROWNRING — 5 flood rings in 50s, 3 keys, 2 drains, 12 mazes, 1 center gate

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200?utm_source=badge&utm_medium=readme)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/msgoone/drownring-maze/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200/leaderboard?utm_source=badge&utm_medium=readme)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/msgoone/drownring-maze/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200/leaderboard?utm_source=badge&utm_medium=readme)

The maze drowns one ring at a time, outside-in. Bright cyan water eats the
outer rings on a visible clock while the dry heart shrinks around the exit
gate. Grab 3 gold keys, spend 2 drains to push the flood back a ring, and
reach the center gate before your ring goes under.

## How to play

- **WASD / arrows** — run the hooded lantern-bearer through the maze
- **Click a cell** — preview the route with its ETA against the flood ETA,
  then auto-follow it (Space re-follows)
- **Keys** — 3 gold keys unlock the center gate; splits are timed per key
- **Drains** — whirlpools that push the flood back one full ring
- **P** pause · **R** restart · **M** mute · **Enter** next maze

## What is counted, every frame

Ring, water %, keys, drains, time to 0.01s, flood ETA, your ETA, moves,
explored %, key splits, solver route length, and a minimap that fills as
you explore. The living system is the race itself: two ETA bars — flood
versus you — update as the water takes each ring.

## Depth

- 12 campaign mazes, ring clock tightening 11.0s → 7.4s, plus daily-seed
  and random-seed modes (`?daily=1`, `?seed=123`)
- Every maze is solver-validated: the start → 3 keys → gate route is
  proven to fit inside the flood clock before the run begins
- Braided mazes: a wrong turn costs seconds, not the whole run
- Win ranks S/A/B/C by dry-ring margin, best times saved per maze
- Procedural WebAudio: splashes, key chimes, drain whirlpools, alarms
- Screenshot presets: `?shot=hero|drain|map|win`, fuzz check `?fuzz=50`

Static files, no build step, no network. Open `game/index.html` in a
desktop browser, or serve the folder with any static HTTP server.
