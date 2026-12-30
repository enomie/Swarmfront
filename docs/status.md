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

- Creatures: spiders and animals, spawning, bleeding, their round footprints
- Coop: networking, sharing the blast log, NPC comrades
- Health and damage, also from explosions
- Supply points and restocking
- The goal of a match

## Differs from the requirements

- The limit of draw calls is shown by the measurements; no test enforces it.
- Against [performance.md](performance.md), the match depends in places on frames: falling plant pieces are moved by the frame's length and become solid when they land; footsteps, and so footprints, follow frames; a shot takes its direction and barrel from the last frame.

## Proposals, not decided

- Order of what to reduce under load, first to last: cloud resolution and steps, pixel ratio, god rays, reach of shadows, far plants, level of detail grading, sight distance. Never the tick rate. Nothing of this is built.
- Goal of a match: hold and supply a base, survive growing waves.
- Damage and death: comrades revive the wounded, otherwise they return at the base.
- Supply points: one at the base, a few outposts further out.
- Friendly fire: off.
- Helmet display also shows health, a compass to supply points and the comrades.
- A key that throws the displayed warrior over, to see it get up.

## Frame spikes in play

A browser trace of a developing build had long frames while playing: the ground shadow was joined at once, ground blocks were made solid whole, and shaders of new plants and effects were built in the match. All three are changed, and a second trace shows no long frames any more.

What is still the largest in its slower frames, none of it needing work now: joining distant ground into regions (`src/planet/block-regions.ts`), handing joined buffers to the GPU, and asking the worker for plant places (`src/planet/far-plants.ts`).

## Open questions for the owner

The questions about the game itself are listed in [REQUIREMENTS.md](../REQUIREMENTS.md#open-questions). About the requirements:

- What the fruits do in the game, beyond bursting and carrying.
- Reasons marked as unknown in [decisions.md](decisions.md).
