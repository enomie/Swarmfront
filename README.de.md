# Swarmfront

Ein runder Planet aus sandfarbenen Bergen und Schluchten mit Höhlen und Felsbrocken (Three.js, Rapier), siehe [docs/planet.md](docs/planet.md). `flat.html` ist eine Demo der älteren flachen Landschaft mit ihren fremdartigen Bäumen. Anforderungen: [REQUIREMENTS.md](REQUIREMENTS.md). Ziel: [docs/project-goal.md](docs/project-goal.md), geplantes Spiel: [docs/game-concept.md](docs/game-concept.md).

```bash
npm install
npm run dev
```

Port: siehe `vite.config.ts`. `npm test` startet die Tests, `npm run build` erzeugt `dist/`.

- `src/planet/` – der Planet: Boden mit Detailstufen, in Workern gebaut, sein Aussehen, Himmel und Tageszeit
- `src/flat/` – die Demo der flachen Landschaft mit ihrem Boden, dem Nachladen in Chunks und der Flugkamera
- `src/game/` – setzt das Spiel zusammen: Bühne, Boden, Planetenwelt, Soldat
- `src/terrain/` – Dichtefeld, Vernetzung, Sprengungen und Dellen
- `src/world/` – was auf dem Boden liegt, wächst und fliegt: Felsformen, Pflanzen, Fußabdrücke, Staub, Feuer und Einschläge
- `src/player/` – Gehen, Jetpack, Landen und die Ego-Ansicht von Waffe und Händen
- `src/weapon/` – Waffen, Magazine, Schüsse und Raketen
- `src/hud/` – Helmvisier und Staub auf dem Bildschirm
- `src/audio/` – Geräusche und Stimmen des Spiels, mit erzeugten Kopien der gemeinsamen Audioprojekte
- `src/clouds/` – erzeugte Kopie der gemeinsamen Wolken und Atmosphäre
- `src/app/` – Eingabe, Werkzeugleiste, Menü, Ansichtslink, Tonschalter und Texte
- `src/shared/` – Einstellungen, Vokabular, der Takt des Spiels
- `src/spider-vendor/` – erzeugte Kopie des Pflanzensystems und der Sonne aus `spider`

Erzeugte Kopien werden hier nie bearbeitet; `npm run sync:audio`, `sync:clouds` und `sync:spider` erneuern sie.
