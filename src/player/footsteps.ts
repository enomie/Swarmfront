/** turn of the gait per meter walked; a foot touches down at every half turn */
const GAIT_PER_METER = 1.7;
/** shorter times off the ground are bumps, not jumps */
const AIR_SECONDS = 0.25;

/** how much of the swing of a full run a speed gives, 0..1 */
export const strideShare = (speed: number): number => Math.min(1, speed / 8);

interface Footsteps {
  /** phase of the walk cycle in radians, 0..2π; weapon bob and sway follow it */
  gait: number;
  airTime: number;
  /** foot of the next step */
  isLeft: boolean;
}

export const createFootsteps = (): Footsteps => ({ gait: 0, airTime: 0, isLeft: true });

/** What the feet of the soldier make heard in this frame. */
export function updateFootsteps(state: Footsteps, speed: number, isGrounded: boolean, seconds: number): 'step' | 'land' | null {
  if (!isGrounded) {
    state.airTime += seconds;
    return null;
  }
  const hasLanded = state.airTime >= AIR_SECONDS;
  state.airTime = 0;
  if (hasLanded) {
    state.gait = 0;
    return 'land';
  }
  const half = Math.floor(state.gait / Math.PI);
  state.gait += speed * seconds * GAIT_PER_METER;
  const isStep = Math.floor(state.gait / Math.PI) !== half;
  state.gait %= Math.PI * 2;
  if (!isStep) return null;
  state.isLeft = !state.isLeft;
  return 'step';
}
