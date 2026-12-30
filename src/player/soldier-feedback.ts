import { PointLight, Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { Input } from '../app/input';
import type { Audio } from '../audio/game-audio';
import { createScreenDust } from '../hud/screen-dust';
import { LAMP_INTENSITY, LAMP_OFFSET } from '../shared/config';
import { DUST_CAVE, DUST_SAND, type Dust } from '../world/dust';
import type { createFootprints } from '../world/footprints';
import type { createRockCheck } from '../world/rays';
import { createFootsteps, updateFootsteps } from './footsteps';
import { createJetpackSound } from './jetpack-sound';
import { createLandingDust } from './landing-dust';
import { createSoldierSounds } from './soldier-sounds';
import type { createWalker } from './walker';

interface Surroundings {
  camera: PerspectiveCamera;
  input: Input;
  walker: ReturnType<typeof createWalker>;
  audio: Audio;
  dust: Dust;
  footprints: ReturnType<typeof createFootprints>;
  checkRock: ReturnType<typeof createRockCheck>;
}

/** What the own soldier sees and hears of their body. */
export function createSoldierFeedback({ camera, input, walker, audio, dust, footprints, checkRock }: Surroundings) {
  const lamp = new PointLight(0xffd9a0, LAMP_INTENSITY, 40, 1.6);
  lamp.position.set(...LAMP_OFFSET);
  camera.add(lamp);
  const jetpackSound = createJetpackSound(audio);
  const footsteps = createFootsteps();
  const screenDust = createScreenDust();
  const landingDust = createLandingDust(dust, screenDust);
  const sounds = createSoldierSounds(audio);
  const eye = new Vector3();

  return {
    footsteps, screenDust, sounds,
    /** footprints and footfalls of the walk, and the grunt of a jump or landing */
    walk(seconds: number, isOnFoot: boolean): void {
      const footfall = isOnFoot ? updateFootsteps(footsteps, walker.speed(), walker.isGrounded(), seconds) : null;
      if (footfall) {
        footprints.add(walker.position, walker.heading(input.look.yaw), footfall, footsteps.isLeft, walker.collider);
        sounds.footfall(footfall, walker.ground());
      }
      sounds.grunt(walker.takeVoiceEvent());
    },
    /** `lower`: how far the soldier is down; lying, the lamp would burn out the sand right in front of it */
    dimLamp(lower: number, isOn = true): void {
      lamp.intensity = isOn ? LAMP_INTENSITY * (1 - lower) ** 2 : 0;
    },
    /** after the camera is placed: ears, jetpack and landing dust; says whether rock is overhead */
    surround(seconds: number, up: Vector3, isOnFoot: boolean): boolean {
      audio.follow(camera);
      jetpackSound.update(walker.jetpack, isOnFoot);
      const isUnderRock = checkRock(walker.eyePosition(eye), up, walker.collider);
      if (isOnFoot) landingDust(seconds, walker.landing, walker.position, isUnderRock ? DUST_CAVE : DUST_SAND);
      screenDust.update(seconds);
      return isUnderRock;
    },
  };
}
