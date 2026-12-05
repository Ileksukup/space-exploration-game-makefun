# Starlight Salvage

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Ileksukup/space-exploration-game-makefun/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Ileksukup/space-exploration-game-makefun/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space exploration game, entered in make.fun's
[Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
bounty. It plays offline in a desktop browser from its own files — no network
requests, no libraries, all art and sound made in code.

## The game

Year 2187. You are Captain Rhea Voss of the survey ship **SS Kestrel**,
charting the **Vireo Belt** around the red dwarf Ember. Four sites need
surveying — the ice moon **Thessa**, the volcanic world **Kargath**, the
derelict station **Hollow Spire**, and the ocean world **Mirelle** — then
bring the survey home to **Ember Gate**.

Fly with real inertia: thrust, drift, brake. Scan the dark to chart sites,
dock and hold steady to survey them, gather Helium-3, Titanium,
Xenocrystals and Bio-samples, and mind your fuel and hull — the asteroids
do not forgive. Every discovery lands in the ship's log.

## How to play

| Key | Action |
| --- | --- |
| W / ↑ | Main engine thrust |
| A / D or ← / → | Turn the ship |
| S / ↓ | Retro brake |
| Space / E | Scan ping (charts nearby sites) |
| F (hold) | Survey a docked site |
| Click | Set a waypoint, or inspect a site |
| P | Pause |
| M | Mute |
| R | Fly again |

Win by surveying all four sites and docking at Ember Gate. Lose the ship
and the belt keeps it.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Screenshot scenes (the same real rules, steered by an autopilot):

- `?shot=cover` — mid-flight beside Thessa, scan done
- `?shot=scan` — the ping halfway out beside Kargath
- `?shot=dock` — just surveyed the Hollow Spire
- `?shot=victory` — all four sites surveyed, home at Ember Gate

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library.

## License

MIT — see [LICENSE](LICENSE).
