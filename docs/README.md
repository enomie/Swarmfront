# Documentation guide

Start here. Each piece of information has one home; other documents point to it instead of repeating it.

## Documents

| Document | What for | Read when | Change when |
|---|---|---|---|
| [REQUIREMENTS.md](../REQUIREMENTS.md) | what the owner wants; it applies over everything else | before every task | the owner says how something should be |
| [CLAUDE.md](../CLAUDE.md) | rules for working in this repository | before every task | a rule changes |
| [status.md](status.md) | what is built, missing, proposed or open | you want to know the state or what to do next | something is built, proposed or decided |
| [decisions.md](decisions.md) | why it is this way and what was rejected | before changing an approach | a decision is made or replaced |
| [planet.md](planet.md) | the world: detail levels, sky, clouds | planet, sky, streaming | that changes |
| [performance.md](performance.md) | rates, the frame loop, budgets, how to measure | adding a system, anything about speed | rates, budgets or measuring change |
| [terrain.md](terrain.md) | ground, caves, blasts, boulders | terrain or rocks | that changes |
| [plants.md](plants.md) | alien trees and shrubs | plants or fruits | that changes |
| [soldier.md](soldier.md) | movement, weapons, aiming, helmet, controls | soldier or weapons | that changes |
| [effects.md](effects.md) | impacts, explosions, dust, footprints | effects | that changes |
| [audio.md](audio.md) | sounds, voices, synced copies | audio | that changes |
| [spider.md](spider.md) | what comes from the `spider` project and how | plants, sun or creatures from `spider` | the sharing or the creature plan changes |
| [README.md](../README.md), [README.de.md](../README.de.md) | what the game is and how to run it (English, German) | setting up | commands or the short description change |

## I want to work on X, so I read Y

| Topic | Read | Code starts at |
|---|---|---|
| Planet, sky, clouds | [planet.md](planet.md) | `src/planet/`, `src/game/planet-world.ts` |
| Terrain, caves, craters, rocks | [terrain.md](terrain.md) | `src/terrain/`, `src/planet/density.ts` |
| Plants | [plants.md](plants.md), then [spider.md](spider.md) | `src/world/plant-species.ts`, `src/world/plants.ts` |
| Weapons | [soldier.md](soldier.md) | `src/weapon/`, `src/shared/config.ts` |
| Effects | [effects.md](effects.md) | `src/world/impacts.ts`, `src/world/fire.ts` |
| Storm and wind | [effects.md](effects.md#storm) | `src/game/storm.ts`, `src/world/wind.ts` |
| Audio | [audio.md](audio.md) | `src/audio/` |
| Speed, ticks, measuring | [performance.md](performance.md) | `src/main.ts`, `src/measure/vendor/`, `src/game/benchmark.ts` |
| Taking over from `spider` | [spider.md](spider.md) | `scripts/sync-spider.mjs` |

## Folders

| Folder | Content |
|---|---|
| `src/planet/` | the planet: ground with levels of detail built in workers, its look, sky and time of day |
| `src/flat/` | the demo of the flat landscape (`flat.html`), for walking, flying and looking |
| `src/game/` | puts the game together: stage, ground, planet world, soldier; joined in `src/main.ts` |
| `src/terrain/` | density, meshing, blasts and dents |
| `src/world/` | what lies, grows and flies on the ground: boulder shapes, plants, footprints, dust, fire, impacts |
| `src/player/` | walking, jetpack, landing, first person view of weapon and hands |
| `src/weapon/` | weapons, magazines, shots and rockets |
| `src/hud/` | helmet visor and screen dust |
| `src/app/` | input, toolbar, menu, view link, audio switch, texts |
| `src/shared/` | settings (`config.ts`), vocabulary, the tick |
| `src/audio/`, `src/clouds/`, `src/spider-vendor/` | game audio and generated copies of shared projects; copies are never edited here |

All files: [src/src-tree.txt](../src/src-tree.txt). Names of concepts: [src/shared/vocabulary.ts](../src/shared/vocabulary.ts). Values: [src/shared/config.ts](../src/shared/config.ts). `src/architecture.test.ts` guards which parts may know each other.

General project rules: https://github.com/enomie/General-Project-Guidelines (private repository).
