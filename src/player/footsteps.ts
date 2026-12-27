/** meters walked between two footfalls, in step with the bobbing of the view model */
const STEP_LENGTH = Math.PI / 1.7;
/** shorter times off the ground are bumps, not jumps */
const AIR_SECONDS = 0.25;

export interface Footsteps {
  walked: number;
  airTime: number;
  /** foot of the next step */
  isLeft: boolean;
}

export const createFootsteps = (): Footsteps => ({ walked: 0, airTime: 0, isLeft: true });

/** What the feet of the soldier make heard in this frame. */
export function updateFootsteps(state: Footsteps, speed: number, isGrounded: boolean, seconds: number): 'step' | 'land' | null {
  if (!isGrounded) {
    state.airTime += seconds;
    return null;
  }
  const hasLanded = state.airTime >= AIR_SECONDS;
  state.airTime = 0;
  if (hasLanded) {
    state.walked = 0;
    return 'land';
  }
  state.walked += speed * seconds;
  if (state.walked < STEP_LENGTH) return null;
  state.walked -= STEP_LENGTH;
  state.isLeft = !state.isLeft;
  return 'step';
}
