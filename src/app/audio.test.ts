import { describe, expect, it } from 'vitest';
import { isAudioMuted, toggleMute } from './audio';

describe('toggleMute', () => {
  it('switches between muted and audible', () => {
    const before = isAudioMuted();
    toggleMute();
    expect(isAudioMuted()).toBe(!before);
    toggleMute();
    expect(isAudioMuted()).toBe(before);
  });
});
