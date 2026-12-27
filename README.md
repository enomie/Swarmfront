# Canyon terrain

Endless sandy mountain and canyon landscape with caves (Three.js, Rapier). Goal: [docs/project-goal.md](docs/project-goal.md), planned game: [docs/game-concept.md](docs/game-concept.md).

```bash
npm install
npm run dev
```

Port: see `vite.config.ts`. `npm test` runs the tests, `npm run build` writes `dist/`.

- `src/terrain/` – density field and meshing (runs in workers)
- `src/world/` – chunk streaming and colliders, material, props, sky
- `src/player/` – walking and the first person view of weapon and hands
- `src/weapon/` – magazines and shots
- `src/hud/` – helmet visor
- `src/app/` – input, fly camera and texts
- `src/shared/` – settings and vocabulary
