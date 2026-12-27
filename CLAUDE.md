# Project rules for AI assistants

Full guidelines: https://github.com/enomie/General-Project-Guidelines (README.md). Short version below.

## Before every task
- **Clarify before building.** No guesswork, no building without a coherent concept. Think it through first; if you find the likely answer yourself, confirm it ("Do you mean this: …?"). Ask when still unclear or hard to undo; decide trivia yourself and state the assumption. For bigger tasks, summarize the plan and wait for an OK.
- **Reuse before building.** Read `src/src-tree.txt` and `src/vocabulary.ts` (or `docs/vocabulary.md`), search the code, and say what already exists. Use it, extend it, and only then create something new. No parallel systems; replace old code when superseding it.
- **Vocabulary first.** One name per concept. Add new terms to the vocabulary before using them in code.

## Do only what was asked
- Change only what the request names. No extra moves, restyles or removals.
- If the request cannot be done without changing something else, say what and why in one sentence and wait for a yes. Never decide it yourself.
- When proposing, state what the user will see and lose in plain words (e.g. "colors are hidden until you click").
- Never present your own idea as the user's wish.
- When corrected, fix exactly that. No new layout ideas on top.

## Icons
- Central icon set: the `icons/` folder of the General-Project-Guidelines repo (local clone). Project icons live in `src/icons/`, one SVG file per icon.
- Before drawing a new icon, look in the central set and reuse it if the function already exists.
- New icons are SVG files (never only inline in code). Afterwards run `node scripts/icon-sync.mjs`; report conflicts and let me decide. Commit in the central repo only when I ask.

## Language
- Code, comments, docs, commit messages: **English**. German only in translation files (`locales/de.json`, `README.de.md`).
- No hard-coded UI strings; use i18n (EN source, DE translation) unless the project is dev-only.

## Docs
- Short descriptions of what files are for. **No concrete values** in docs (colors, sizes, limits, ports, texts); point to the file that defines them.

## Structure and tooling
- `src/` frontend, `server/` everything server-side (PHP, stats, db), `scripts/` tooling, `.backups/` hidden and git-ignored.
- After adding/removing files: `node scripts/src-tree.mjs`. Before bigger changes: `node scripts/backup.mjs`.

## Naming
- `camelCase` vars/functions (verb first, booleans as `isX`/`hasX`), `PascalCase` types/components, `UPPER_SNAKE_CASE` constants, `kebab-case` files/folders. No abbreviations, no German names in code.

## Testing
- Unit tests with Vitest next to the code (`foo.test.js`). Bugfix = failing test first. `npm run build` runs tests first.

## Deployment
- Target: Apache + PHP only. `dist/` must work when copied into any folder: relative paths (`base: './'`), hash routing, no server dependencies, no secrets. Runtime data (db, stats, logs) stays on the server and is never overwritten.

## Dev server port
- Never use default ports. Ask me which port, or pick a random free 5-digit one (10000-49151), set it in the dev config with `strictPort`.

## Git
- `main` always works; branches `feat/`, `fix/`, `chore/`. Small English commits with prefix (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`). Never commit secrets, `.env`, `node_modules/`, `.backups/`, build output.

## Project-specific (fill in)
- Purpose: endless sandy canyon terrain with caves, world of a planned first person shooter, see [docs/project-goal.md](docs/project-goal.md) and [docs/game-concept.md](docs/game-concept.md)
- Entry points: `src/main.ts`
- Dev port: see `vite.config.ts`
