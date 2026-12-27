import type { SoundEntry } from './vendor/kit/engine.js';

/** Every sound of the game by name; rendered at game start. Noises are presets of Beat Studio. */
// rendered in this order: the quick ones first, the layered explosion last
export const SOUNDS: Record<string, SoundEntry> = {
  pistol: { preset: 'pistol', seconds: 0.2 },
  rifle: { preset: 'rifle', seconds: 0.1 },
  launcher: { preset: 'launcher', seconds: 0.4 },
  reload: { preset: 'reload', seconds: 0.1 },
  impactRock: { preset: 'impact-rock', seconds: 0.1 },
  impactSand: { preset: 'impact-sand', seconds: 0.1 },
  ricochetHigh: { preset: 'ricochet-high', seconds: 0.2 },
  ricochetLow: { preset: 'ricochet-low', seconds: 0.2 },
  rocketEngine: { preset: 'rocket-engine', seconds: 1.5, loop: true },
  /** stands in while the layered one is still being rendered */
  rocketExplosionQuick: { preset: 'explosion-medium-single', seconds: 0.5 },
  rocketExplosion: { battle: 'explosion-medium' },
};
