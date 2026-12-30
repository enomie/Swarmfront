# Soldier and weapons

Numbers of movement, jetpack, landing and weapons: `src/shared/config.ts`. Walking: `src/player/walker.ts`, told where up is. Controls are listed in the menu.

## Controls

- WASD move, Space jump, Shift run, L lamp, M view from above (planet).
- 1, 2, 3 or mouse wheel: pistol, rifle, rocket launcher. R reloads. Right button aims.

## Movement

- Holding Space: jetpack with limited fuel that recharges, shown in the helmet. Once empty, Space has to be pressed again.
- Landing: a short knee bend; after too high a fall the soldier falls over and needs time to get up. Braking with the jetpack avoids it.
- Gravity points to the centre of the planet.
- Footsteps, weapon bob and sway follow one walk cycle (`src/player/footsteps.ts`).
- What the soldier sees and hears of their body is wired in one place (`src/player/soldier-feedback.ts`).

## Weapons

- The rifle has the size of a real heavy machine gun (`SCALE` in `src/player/view-model.ts`); its hands are part of the model and scale with it.
- Rounds and rockets are projectiles that drop under gravity (`src/weapon/ballistics.ts`, `shots.ts`, `rockets.ts`).
- The weapon sways; shots go where it points, the crosshair shows it (`src/player/sway.ts`).
- Aiming (`src/player/aiming.ts`): the pistol over its sights; the rifle zooms the whole view and blurs what lies around the glass of its scope (`src/weapon/scope.ts`); a rocket fired while aiming is guided to what the eyes look at.

## Reloading

An empty magazine is reloaded automatically, R reloads earlier; magazines keep their remaining rounds, the fullest spare is loaded next. The loaded magazine counts as one of those on the body (`src/weapon/magazines.ts`, `arsenal.ts`).

## View and helmet

Weapon and hands are visible (`src/player/view-model.ts`, models in `src/player/weapon-models/`). The interface is part of the helmet visor (`src/hud/`).

## Figure

The soldier as others see them (outfit, glow and status light) is shaped in the `spider` project and described there in `src/docs/SWARMFRONT_UNIFORM.md`. The game does not show the figure yet.
