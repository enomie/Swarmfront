# Swarmfront

A round planet of sandy mountains and canyons with caves and boulders (Three.js, Rapier), see [docs/planet.md](docs/planet.md). `flat.html` is a demo of the older flat landscape with its alien trees. Requirements: [REQUIREMENTS.md](REQUIREMENTS.md). Goal: [docs/project-goal.md](docs/project-goal.md), planned game: [docs/game-concept.md](docs/game-concept.md).

```bash
npm install
npm run dev
```

Port: see `vite.config.ts`. `npm test` runs the tests, `npm run build` writes `dist/`. `npm run sync:spider` copies the shared parts of the `spider` project.

- `src/planet/` – the planet: density, meshing in workers, look and walking
- `src/flat/` – the demo of the flat landscape
- `src/terrain/` – density field and meshing (runs in workers)
- `src/world/` – chunk streaming and colliders, material with sand ripples and grain, boulders (shapes, placement, instancing), trees and shrubs (species, placement, drawing), sky, dust and impacts
- `src/player/` – walking and the first person view of weapon and hands
- `src/weapon/` – weapons, magazines, shots and rockets
- `src/hud/` – helmet visor and screen dust
- `src/app/` – input, fly camera, toolbar, menu and texts
- `src/shared/` – settings and vocabulary
- `src/spider-vendor/` – generated copy of the plant system of `spider`, never edited here
