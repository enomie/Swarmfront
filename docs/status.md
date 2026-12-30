# Status

The only place that says what is built, missing, proposed or open. Wishes: [REQUIREMENTS.md](../REQUIREMENTS.md).

## Built

- The planet with caves, levels of detail, day and night, sun with god rays, dawn and dusk, stars, clouds and one atmosphere
- Destructible terrain (rockets and shots) and boulders
- Alien trees and shrubs that break, fall and burst
- The soldier in first person: walking, jetpack, landing, three weapons, reloading, aiming, guided rockets, lamp, helmet display
- Effects, footprints, sounds and grunts
- Storm: gusts, sand ribbons over the ground, haze, wind sound ([effects.md](effects.md#storm))
- The rules of the match on a fixed tick
- Measurements against budgets and a repeatable benchmark ([performance.md](performance.md))
- Toolbar, menu, two languages, view link

## Not built

- Creatures: spiders and animals, spawning, bleeding, their round footprints ([spider.md](spider.md))
- Coop: networking, sharing the blast log, NPC comrades
- Health and damage, also from explosions
- Supply points and restocking
- The goal of a match

## Differs from the requirements

- The limit of draw calls is shown by the measurements; no test enforces it.
- Against [performance.md](performance.md), the match depends in places on frames: falling plant pieces are moved by the frame's length and become solid when they land; footsteps, and so footprints, follow frames; a shot takes its direction and barrel from the last frame.

## Planned, on hold

- Showing the sci-fi warrior from `spider` near the spawn point. It waits until the owner says the work on getting up in `spider` is finished; that work is still partly built there. Plan: [spider.md](spider.md).

## Proposals, not decided

- Order of what to reduce under load, first to last: cloud resolution and steps, pixel ratio, god rays, reach of shadows, far plants, level of detail grading, sight distance. Never the tick rate. Nothing of this is built.
- Goal of a match: hold and supply a base, survive growing waves.
- Damage and death: comrades revive the wounded, otherwise they return at the base.
- Supply points: one at the base, a few outposts further out.
- Friendly fire: off.
- Helmet display also shows health, a compass to supply points and the comrades.
- A key that throws the displayed warrior over, to see it get up.

## Frame spikes in play: plan

Proposed, not built. One step at a time, each its own commit; what a step shows is written here before the next one starts.

Found in a recorded browser trace of a developing build:

- Most slow frames come from joining the ground shadow anew, which happens at once while moving (`src/planet/ground-shadow.ts`, `src/planet/concat-geometries.ts`). The large new buffers of each join also feed garbage collection on the main thread.
- Making one ground block solid can take most of a frame by itself (`src/planet/ground-colliders.ts`).
- Some shaders are still built during the match, against [performance.md](performance.md#start). Which objects cause it is not known yet.
- The worker pool reuses its workers; their long jobs do not block frames.
- The single very long frame at the start of the trace is probably caused by starting the recording (not verified).

Steps:

1. Join the ground shadow over several frames into reused buffers and swap when done; same look, same draw calls.
2. Make a ground block solid in parts, one per tick, switched on when all are there; new ground and craters become solid a little later.
3. Log what is built after the preparation, then add it to the warm up.
4. Record a new trace and decide from it what is next.

## Open questions for the owner

The questions about the game itself are listed in [REQUIREMENTS.md](../REQUIREMENTS.md#open-questions). About the requirements:

- What the fruits do in the game, beyond bursting and carrying.
- Reasons marked as unknown in [decisions.md](decisions.md).
