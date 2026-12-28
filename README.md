# Swarmfront

A round planet of sandy mountains and canyons with caves and boulders (Three.js, Rapier), see [docs/planet.md](docs/planet.md). `flat.html` is a demo of the older flat landscape with its alien trees. Requirements: [REQUIREMENTS.md](REQUIREMENTS.md). Goal: [docs/project-goal.md](docs/project-goal.md), planned game: [docs/game-concept.md](docs/game-concept.md).

```bash
npm install
npm run dev
```

Port: see `vite.config.ts`. `npm test` runs the tests, `npm run build` writes `dist/`.

- `src/planet/` – the planet: ground with levels of detail built in workers, its look, sky and time of day
- `src/flat/` – the demo of the flat landscape, with its ground; the game uses nothing of it
- `src/game/` – puts the game together: stage, ground, planet world, soldier
- `src/terrain/` – density field, meshing, blasts and dents
- `src/world/` – material, boulders, trees and shrubs, footprints, dust and impacts; chunk streaming of the flat demo
- `src/player/` – walking, jetpack, landing and the first person view of weapon and hands
- `src/weapon/` – weapons, magazines, shots and rockets
- `src/hud/` – helmet visor and screen dust
- `src/audio/` – sounds and voices of the game, with generated copies of the shared audio projects
- `src/clouds/` – generated copy of the shared clouds and atmosphere
- `src/app/` – input, fly camera, toolbar, menu and texts
- `src/shared/` – settings and vocabulary
- `src/spider-vendor/` – generated copy of the plant system of `spider`

Generated copies are never edited here; `npm run sync:audio`, `sync:clouds` and `sync:spider` renew them.
