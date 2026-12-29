# Status

The only place that says what is built, missing, proposed or open. Wishes: [REQUIREMENTS.md](../REQUIREMENTS.md).

## Built

- The planet with caves, levels of detail, day and night, sun with god rays, stars, clouds and one atmosphere
- Destructible terrain and boulders
- Alien trees and shrubs that break, fall and burst
- The soldier in first person: walking, jetpack, landing, three weapons, reloading, aiming, guided rockets, lamp, helmet display
- Effects, footprints, sounds and grunts
- The rules of the match on a fixed tick
- Toolbar, menu, two languages, view link, the flat demo

## Not built

- Creatures: spiders and animals, spawning, bleeding, their round footprints ([spider.md](spider.md))
- Coop: networking, sharing the blast log, NPC comrades
- Health and damage, also from explosions
- Supply points and restocking
- The goal of a match

## Differs from the requirements

- Shots are meant to blast real holes; built are shallow dents pressed into the drawn mesh only ([terrain.md](terrain.md)).
- The clouds are still about a fifth too thick (bottom to top), and they should be a mix of flat and billowy ones. The layer is set in `src/shared/config.ts`, the cloud shapes come from the shared cloud kit ([planet.md](planet.md)).
- The limit of draw calls is shown while developing; no test enforces it.

## Planned, on hold

- Showing the sci-fi warrior from `spider` near the spawn point. It waits until the owner says the work on getting up in `spider` is finished; that work is still partly built there. Plan: [spider.md](spider.md).

## Proposals, not decided

- Goal of a match: hold and supply a base, survive growing waves.
- Damage and death: comrades revive the wounded, otherwise they return at the base.
- Supply points: one at the base, a few outposts further out.
- Friendly fire: off.
- Helmet display also shows health, a compass to supply points and the comrades.
- A key that throws the displayed warrior over, to see it get up.

## Open questions for the owner

The questions about the game itself are listed in [REQUIREMENTS.md](../REQUIREMENTS.md#open-questions). About the requirements:

- What the fruits do in the game, beyond bursting and carrying.
- Reasons marked as unknown in [decisions.md](decisions.md).
