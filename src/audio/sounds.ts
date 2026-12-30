import type { SoundEntry } from './vendor/kit/engine.js';

const numbered = (name: string): string[] => [1, 2, 3].map((n) => `${name}${n}`);

/** the takes of sounds that are repeated a lot; one of them is played each time */
export const TAKES = {
  rifle: numbered('rifle'),
  stepSand: numbered('stepSand'),
  stepRock: numbered('stepRock'),
  ricochet: ['ricochetHigh1', 'ricochetHigh2', 'ricochetLow1', 'ricochetLow2', 'ricochetBuzz'],
};

export const pickTake = (takes: readonly string[]): string => takes[Math.floor(Math.random() * takes.length)]!;

/** Every sound of the game by name; rendered at game start. Noises are presets of Beat Studio. */
// rendered in this order: the quick ones first, the layered explosion last
export const SOUNDS: Record<string, SoundEntry> = {
  pistol: { preset: 'pistol', seconds: 0.2 },
  // the machine gun: several takes, so that automatic fire does not repeat one shot
  rifle1: { preset: 'heavy-mg', seconds: 0.1 },
  rifle2: { preset: 'heavy-mg', seconds: 0.1 },
  rifle3: { preset: 'heavy-mg', seconds: 0.1 },
  launcher: { preset: 'launcher', seconds: 0.4 },
  reloadRustle: { preset: 'reload-rustle', seconds: 0.1 },
  reloadScrape: { preset: 'reload-scrape', seconds: 0.1 },
  reloadClick: { preset: 'reload-click', seconds: 0.1 },
  reloadClack: { preset: 'reload-clack', seconds: 0.1 },
  jetpackIgnite: { preset: 'jetpack-ignite', seconds: 0.1 },
  jetpackCutout: { preset: 'jetpack-cutout', seconds: 0.1 },
  jetpackThrust: { preset: 'jetpack', seconds: 2, loop: true },
  jetpackSputter: { preset: 'jetpack-sputter', seconds: 2, loop: true },
  impactRock: { preset: 'impact-rock', seconds: 0.1 },
  impactSand: { preset: 'impact-sand', seconds: 0.1 },
  fruitHit: { preset: 'fruit-hit', seconds: 0.1 },
  fruitBurst: { preset: 'fruit-burst', seconds: 0.1 },
  // two takes each: a preset draws its own pitch and tumble every time it is rendered
  ricochetHigh1: { preset: 'ricochet-high', seconds: 0.2 },
  ricochetHigh2: { preset: 'ricochet-high', seconds: 0.2 },
  ricochetLow1: { preset: 'ricochet-low', seconds: 0.2 },
  ricochetLow2: { preset: 'ricochet-low', seconds: 0.2 },
  ricochetBuzz: { preset: 'ricochet-buzz', seconds: 0.2 },
  // several takes of each, so that walking does not sound like a metronome
  stepSand1: { preset: 'boot-sand-step', seconds: 0.1 },
  stepSand2: { preset: 'boot-sand-step', seconds: 0.1 },
  stepSand3: { preset: 'boot-sand-step', seconds: 0.1 },
  stepRock1: { preset: 'foot-concrete-step', seconds: 0.1 },
  stepRock2: { preset: 'foot-concrete-step', seconds: 0.1 },
  stepRock3: { preset: 'foot-concrete-step', seconds: 0.1 },
  landSand: { preset: 'boot-sand-land', seconds: 0.1 },
  landRock: { preset: 'foot-concrete-land', seconds: 0.1 },
  // of different lengths, so that the two do not repeat together
  windRumble: { preset: 'wind', seconds: 7, loop: true },
  windSand: { preset: 'wind-sand', seconds: 4.6, loop: true },
  windGrit: { preset: 'wind-grit', seconds: 9.3, loop: true },
  rocketEngine: { preset: 'rocket-engine', seconds: 1.5, loop: true },
  rocketExplosion: { battle: 'explosion-medium' },
};
