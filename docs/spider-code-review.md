# Code review of `spider` (step 1 of the [integration plan](spider-integration-plan.md))

State: `main` of `spider` after the tiger merge; tests, type check and lint passed on the state just before it. Found by reading the code; frame cost in a game is not measured. "Checked" means re-read by a second pass. Paths are relative to `spider/src/`.

## Verdict

The base is sound: small focused solvers, deterministic plant core, clean data definitions, no imports out of the creature core. It is not ready to be shared yet: it was built for one creature in a demo world.

## A. Errors

| # | Finding | Where |
|---|---|---|
| A1 | Debug rays of the animals grow without limit (checked) | `animals/core/locomotion.ts` |
| A2 | Moving the world origin forgets jump and flight state of the animals (checked) | `animals/core/locomotion.ts`, `shift` |
| A3 | A free jump or fall of an animal checks only the ground, so it can pass through walls | `animals/core/locomotion.ts` |
| A4 | Fixed: Skin material cache ignores the body shape without a marking; looks depend on creation order (checked) | `render/creature-visual.ts`, `render/decoration.ts` |
| A5 | Fixed for creatures, open for animals: spawning searches from far above and can land on top of a cave ceiling | `core/creature.ts` |
| A6 | Animal poses depend on the frame rate | `animals/core/locomotion.ts` |

## B. Blocks a shooter

| # | Finding | Where |
|---|---|---|
| B1 | Fixed: Every collider counts as ground: creatures would stand on players and debris (checked) | `core/surface.ts` |
| B2 | Partly fixed: resting creatures cast few rays; sensing nobody reads is still computed | `core/creature.ts` |
| B3 | Every body part is its own mesh and every creature builds its own materials and textures | `render/creature-visual.ts` |
| B4 | No level of detail for creatures | `core/creature.ts` |
| B5 | Nothing to transmit creature or plant state to coop clients | `core/`, `world/` |
| B6 | A shot reports only legs; body hits look like misses; hit points are not on the surface | `core/severing.ts`, `plants/core/breaking.ts` |
| B7 | World up and gravity are fixed; plants do not react when their ground is destroyed | `core/`, `plants/`, `world/` |
| B8 | Broken pieces pile up forever; several hosts parts cannot be disposed | `world/` |
| B9 | The tiger is built into the animal code instead of being passed in; no interface shared with creatures | `animals/core/` |

## C. Cleanliness

| # | Finding | Where |
|---|---|---|
| C1 | One very large closure each; split into state, ground motion, gait, jumping, flight, pose | `core/creature.ts`, `animals/core/locomotion.ts` |
| C2 | Jump, charge, fixed-step loop, turning and trail code is written twice | `core/`, `animals/core/` |
| C3 | Ray against tapered segment is written twice | `core/severing.ts`, `plants/core/breaking.ts` |
| C4 | Instanced "tapered segment and ball" drawing would serve plants and creatures (also solves B3) | `plants/render/`, `render/` |
| C5 | Fixed: creature drawing is tied to the demo sky and sun | `render/` |
| C6 | Tests of the creature core need fixtures from the demo world | `core/` |

Kept separate on purpose: plant and creature data, leg and leg-pair hit logic, the two body-path models, cat footwork.

## Proposed order

1. A: errors, each with a failing test first.
2. C1 to C3 and C6: split and merge without changing behavior.
3. B1, B2, B6, B7, B9: what the game needs from the interface.
4. C4, C5, B3, B4: shared instanced drawing and cost.
5. B5 and B8 when coop and plants reach Swarmfront.
