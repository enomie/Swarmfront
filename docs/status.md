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

- Most slow frames came from joining the ground shadow anew at once while moving, with large new buffers each time (step 1).
- Making one ground block solid could take most of a frame by itself (step 2).
- Shaders built during the match, against [performance.md](performance.md#start): in a developing build the console names each (`src/game/late-builds.ts`). The sprites of the effects were among them (step 3). The stems of the plants still are: every new plant mesh builds its own shaders, for drawing and for the shadow. Their instanced geometry has more attribute names than three allows for sharing a shader, so no warm up helps; it has to change in the plant system of `spider`.
- The worker pool reuses its workers; their long jobs do not block frames.
- The single very long frame at the start of the trace is probably caused by starting the recording (not verified).

Steps:

1. Built, not yet checked in a trace: the ground shadow is joined over several frames into reused buffers and swapped when done.
2. Built, not yet checked in a trace: a ground block is made solid in parts, one per tick, switched on when all are there; only the ground right at the soldier is built whole.
3. Built: late shader builds are logged, and the sprites are warmed up as they are drawn. Open: the plant stems; proposed is to pack their attributes in `spider` so that new plant meshes share one shader.
4. Record a new trace and decide from it what is next.

## Open questions for the owner

The questions about the game itself are listed in [REQUIREMENTS.md](../REQUIREMENTS.md#open-questions). About the requirements:

- What the fruits do in the game, beyond bursting and carrying.
- Reasons marked as unknown in [decisions.md](decisions.md).
