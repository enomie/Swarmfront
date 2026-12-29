import { describe, expect, it } from 'vitest';
import { reloadCues, reloadPose } from './reload-motion';

describe('reloadPose', () => {
  it('starts and ends at rest', () => {
    for (const at of [0, 1]) {
      const { tilt, grab, away, jolt } = reloadPose(at);
      for (const value of [tilt, grab, away, jolt]) expect(value).toBeCloseTo(0);
    }
  });

  it('swaps the magazine only while it is out of sight', () => {
    expect(reloadPose(0.3).isFresh).toBe(false);
    expect(reloadPose(0.45)).toMatchObject({ isFresh: true, away: 1 });
  });
});

describe('reloadCues', () => {
  it('gives every sound once over a whole reload, however it is cut into frames', () => {
    const heard: string[] = [];
    for (let at = -1, next = 0; at < 1; at = next, next += 0.03) heard.push(...reloadCues(at, next).map((cue) => cue.sound));
    expect(heard).toEqual(['reloadRustle', 'reloadScrape', 'reloadScrape', 'reloadClick', 'reloadClack', 'reloadRustle']);
  });

  it('is silent between two movements', () => {
    expect(reloadCues(0.3, 0.5)).toEqual([]);
  });
});
