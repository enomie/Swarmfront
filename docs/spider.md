# Sharing with `spider`

Plants, the sun and later creatures and animals come from the separate `spider` project and keep being developed there. Wishes: [REQUIREMENTS.md](../REQUIREMENTS.md). State: [status.md](status.md). `spider` has its own documentation index, `src/docs/README.md`; behavior and attacks for Swarmfront are planned there in `BEHAVIOR.md`, getting up in `GETTING_UP.md`, the soldier outfit in `SWARMFRONT_UNIFORM.md`.

## Who owns what

| Part | Lives in |
|---|---|
| Creature motion and data | `spider`, `src/core/`, `src/shared/` |
| Creature drawing | `spider`, `src/render/` |
| Animals | `spider`, `src/core/skeleton/`, `src/shared/skeleton/` |
| Plant system, new plant shapes | `spider`, `src/plants/` |
| Sun disc, sun rays, god rays | `spider`, `src/sky/` |
| Alien plant species, where things spawn and grow, AI, damage, sounds | Swarmfront |
| Copy of the shared parts | Swarmfront, `src/spider-vendor/`, generated, never edited |

`npm run sync:spider` copies the shared parts from the committed state of `main` in `spider` and notes the commit in `versions.json`. Work on a branch there arrives after its merge.

## Rules

- Changes to shared parts are made in `spider` only, then synced.
- Shared parts import nothing from the host; a test there enforces it for plants.
- Splitting and merging keeps behavior: existing tests stay green, missing ones are written first.
- No second system beside the old one.
- No splitting of files in `spider` while a feature branch there changes them (`git worktree list`).

## Plants and sun

In the game, see [plants.md](plants.md) and [planet.md](planet.md).

## First creature: the sci-fi warrior on display

Planned, on hold ([status.md](status.md)); no code before the owner says so. The warrior is the sci-fi spider preset of that name (`src/shared/scifi-bugs.ts` in `spider`), not a human soldier. It is shown near the spawn point, ahead of the other creature steps.

1. **Copy.** `scripts/sync-spider.mjs` also copies what the warrior needs: creature motion, ragdoll and getting up, drawing and the shared data they import. Follow the imports; do not copy the demo actors in `src/app/`. `src/app/creature-actor.ts` shows how the parts are used together. The drawing also imports from `src/plants/render/`.
2. **Own folder.** `src/spider-demo/` places, moves and draws the warrior. The game includes it in one place.
3. **Round planet.** The creature code takes +y as up. It runs in its own small flat physics world, with the ground sampled around the spawn point, and its drawing is placed onto the planet. `spider` needs no change.
4. **Check.** Look, light, feet on the ground, draw calls against the limit, camera distance level.

Remove: delete `src/spider-demo/`, the line that includes it and the added part of the sync script, then sync again.

Before the start: check how the warrior gets up then, `git worktree list` in `spider` and the imports.

## Creature steps after that

Sync of the creature kit, instanced drawing, one spider in the canyon, then more kinds, behaviors and attacks. Each step ends runnable, tested and committed and is shown to the owner. Common building blocks of plants and creatures (segment geometry, hit test, collision capsule, perhaps drawing) are merged in `spider` along the way; the two keep their own data.

Risks: the frame rate with many creatures is unknown, creatures need solid ground far from the player, the draw call limit leaves them little room.

## Open findings in `spider`

From a code review by reading, made before `spider` was reorganized. Fixed findings are dropped.

Seen again in `main` of `spider` (commit `c0d9fbe`):

- A shot reports only legs; a body hit looks like a miss (`core/severing.ts`).
- World up is fixed for creatures (`core/creature/context.ts`).
- Creatures have no level of detail beyond their fur (`render/creature/distance-level.ts`).
- Tests of the creature core need fixtures from the demo world.

Not re-checked since, verify before acting:

- Debug rays of the animals may grow without limit.
- A free jump or fall of an animal may check only the ground and pass through walls.
- Spawning of animals may land on top of a cave ceiling.
- Animal poses depend on the frame rate.
- Resting creatures may still compute sensing nobody reads.
- Nothing transmits creature or plant state to coop clients.
- Broken pieces pile up and some parts cannot be disposed.
- The tiger may be built into the animal code instead of passed in.
- Jump, charge, turning and trail code and the ray against a tapered segment may be written twice.
