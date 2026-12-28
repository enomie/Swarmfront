# Swarmfront

Ein runder Planet aus sandfarbenen Bergen und Schluchten mit Höhlen und Felsbrocken (Three.js, Rapier), siehe [docs/planet.md](docs/planet.md). `flat.html` ist eine Demo der älteren flachen Landschaft mit ihren fremdartigen Bäumen. Anforderungen: [REQUIREMENTS.md](REQUIREMENTS.md). Ziel: [docs/project-goal.md](docs/project-goal.md), geplantes Spiel: [docs/game-concept.md](docs/game-concept.md).

```bash
npm install
npm run dev
```

Port: siehe `vite.config.ts`. `npm test` startet die Tests, `npm run build` erzeugt `dist/`. `npm run sync:audio`, `sync:clouds` und `sync:spider` erneuern die Kopien der gemeinsamen Projekte.
