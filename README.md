# Swarmfront

Endless sandy mountain and canyon landscape with caves and boulders (Three.js, Rapier). Requirements: [REQUIREMENTS.md](REQUIREMENTS.md). Goal: [docs/project-goal.md](docs/project-goal.md), planned game: [docs/game-concept.md](docs/game-concept.md).

```bash
npm install
npm run dev
```

Port: see `vite.config.ts`. `npm test` runs the tests, `npm run build` writes `dist/`.

- `src/terrain/` – density field and meshing (runs in workers)
- `src/world/` – chunk streaming and colliders, material with sand ripples and grain, boulders (shapes, placement, instancing), sky, dust and impacts
- `src/player/` – walking and the first person view of weapon and hands
- `src/weapon/` – weapons, magazines, shots and rockets
- `src/hud/` – helmet visor and screen dust
- `src/app/` – input, fly camera, toolbar, menu and texts
- `src/shared/` – settings and vocabulary
