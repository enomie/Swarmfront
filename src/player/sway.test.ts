import { describe, expect, it } from 'vitest';
import { createSway, updateSway, type SwayInput } from './sway';

const rest: SwayInput = { turnYaw: 0, turnPitch: 0, speed: 0, gait: 1, isGrounded: true, aim: 0, weight: 1 };

/** largest offset while `input` lasts for `frames` */
function peak(input: Partial<SwayInput>, frames = 30): number {
  const sway = createSway();
  let most = 0;
  for (let i = 0; i < frames; i++) {
    updateSway(sway, { ...rest, ...input }, 1 / 60);
    most = Math.max(most, Math.hypot(sway.yaw, sway.pitch));
  }
  return most;
}

describe('sway', () => {
  it('lags behind a turn of the view and settles again', () => {
    const sway = createSway();
    updateSway(sway, { ...rest, turnYaw: 0.1 }, 1 / 60);
    expect(sway.yaw).toBeLessThan(-0.02);
    for (let i = 0; i < 240; i++) updateSway(sway, rest, 1 / 60);
    expect(Math.abs(sway.yaw)).toBeLessThan(0.006);
  });

  it('is smaller while aiming and larger for a heavy weapon', () => {
    expect(peak({ turnYaw: 0.02, aim: 1 })).toBeLessThan(peak({ turnYaw: 0.02 }) / 2);
    expect(peak({ turnYaw: 0.02, weight: 1.5 })).toBeGreaterThan(peak({ turnYaw: 0.02 }));
  });

  it('grows with walking', () => {
    expect(peak({ speed: 8 }, 120)).toBeGreaterThan(peak({}, 120) * 2);
  });

  it('stays bounded when the view is whipped around', () => {
    expect(peak({ turnYaw: 1, turnPitch: 1 }, 120)).toBeLessThan(0.25);
  });
});
