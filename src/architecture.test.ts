import { describe, expect, it } from 'vitest';

/** every source file by its path below src/ */
const SOURCES = Object.fromEntries(
  Object.entries(import.meta.glob<string>('./**/*.{ts,js}', { query: '?raw', import: 'default', eager: true }))
    .map(([path, text]) => [path.slice(2), text]),
);

/** the modules a file imports, as paths below src/; vendored copies are not followed */
function importsOf(file: string): string[] {
  return [...SOURCES[file]!.matchAll(/(?:from |import\(|new URL\()'(\.[^']+)'/g)]
    .map(([, path]) => new URL(path!, `file:///${file}`).pathname.slice(1))
    .flatMap((path) => [path, `${path}.ts`].find((one) => one.endsWith('.ts') && one in SOURCES) ?? [])
    .filter((path) => !path.includes('vendor'));
}

/** everything that ends up in a page */
function reachedFrom(entry: string): string[] {
  const seen = new Set([entry]);
  for (const file of seen) for (const next of importsOf(file)) seen.add(next);
  return [...seen];
}

const game = reachedFrom('main.ts');
/** the rules of the match: what a host or a comrade without a screen runs as well */
const SIMULATION = ['player/walker.ts', 'weapon/shots.ts', 'weapon/rockets.ts', 'weapon/flight.ts', 'weapon/ballistics.ts', 'weapon/magazines.ts', 'weapon/arsenal.ts', 'terrain/blasts.ts', 'shared/tick.ts', 'measure/vendor/meter.ts'];

describe('architecture', () => {
  it('keeps the flat demo and its ground out of the game', () => {
    expect(game.filter((file) => file.startsWith('flat/') || file === 'terrain/density.ts')).toEqual([]);
  });

  it('lets no shared part know the game or the demo', () => {
    const shared = game.filter((file) => !/^(main\.ts$|game\/|flat\/)/.test(file));
    expect(shared.filter((file) => importsOf(file).some((next) => /^(game|flat)\//.test(next)))).toEqual([]);
  });

  it('runs the rules of the match without keyboard, camera or screen', () => {
    for (const file of SIMULATION) {
      expect(SOURCES[file], file).not.toMatch(/app\/input|PerspectiveCamera|hud\/|game-audio|world\/dust|instance-batch|new (Mesh|Group)/);
    }
  });
});
