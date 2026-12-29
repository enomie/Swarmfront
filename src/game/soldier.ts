import RAPIER from '@dimforge/rapier3d-simd-compat';
import { Euler, PointLight, Quaternion, Vector3 } from 'three/webgpu';
import { createInput } from '../app/input';
import { syncViewLink } from '../app/view-link-sync';
import type { Audio } from '../audio/game-audio';
import { createHud } from '../hud/hud';
import { createScreenDust } from '../hud/screen-dust';
import { planetFooting } from '../planet/start-place';
import { createAiming } from '../player/aiming';
import { createFootsteps, updateFootsteps } from '../player/footsteps';
import { createJetpackSound } from '../player/jetpack-sound';
import { landingPose } from '../player/landing';
import { createLandingDust } from '../player/landing-dust';
import { createShake, startShake, updateShake } from '../player/shake';
import { createSoldierSounds } from '../player/soldier-sounds';
import { revealAll } from './reveal';
import { createStorm } from './storm';
import { createViewModel } from '../player/view-model';
import { createWalker } from '../player/walker';
import { LAMP_INTENSITY, TICK_SECONDS, WEAPONS } from '../shared/config';
import { meter } from '../measure/vendor/meter';
import { createArsenal, cycleWeapon, reloadWeapon, selectWeapon, switchLower, SWITCH_SECONDS, updateArsenal, WEAPON_IDS } from '../weapon/arsenal';
import { createRocketView } from '../weapon/rocket-view';
import { createRockets } from '../weapon/rockets';
import { createScope } from '../weapon/scope';
import { createShotView } from '../weapon/shot-view';
import { createShots } from '../weapon/shots';
import { DUST_CAVE, DUST_SAND } from '../world/dust';
import { aimRay, createRockCheck, createSight } from '../world/rays';
import type { Ground } from './ground';
import type { PlanetWorld } from './planet-world';
import type { Stage } from './stage';

/** The soldier of this screen: controls, body, weapons, and what only they see and feel. */
export function createSoldier(
  { renderer, canvas, scene, camera, follow }: Stage, world: PlanetWorld, { start, yaw, link }: Ground,
  audio: Audio, isAbove: () => boolean,
) {
  const { physics, sky, plants, dust, impacts, footprints, isHard } = world;
  const input = createInput(canvas, () => !isAbove());
  input.look.yaw = yaw;
  input.look.pitch = link?.pitch ?? -0.08;
  const walker = createWalker(RAPIER, physics, input, isHard, planetFooting(start));
  syncViewLink({ input, camera, walker, isFlying: () => false, setFlying: () => {}, clock: world.clock });
  const lamp = new PointLight(0xffd9a0, LAMP_INTENSITY, 40, 1.6);
  camera.add(lamp);
  let isLampOn = true;

  const jetpackSound = createJetpackSound(audio);
  const viewModel = createViewModel();
  viewModel.prepare(renderer);
  follow(viewModel.camera);
  const arsenal = createArsenal();
  const footsteps = createFootsteps();
  const shots = createShots(RAPIER, physics, impacts, plants);
  const shotView = createShotView(shots);
  const shake = createShake();
  const rocketView = createRocketView(dust, audio);
  const rockets = createRockets(RAPIER, physics, impacts, plants, rocketView.witness);
  scene.add(shotView.root, rocketView.root);
  const screenDust = createScreenDust();
  const landingDust = createLandingDust(dust, screenDust);
  const hud = createHud();
  const aiming = createAiming(camera, input);
  const scope = createScope();
  const sight = createSight(RAPIER, physics);
  const checkRock = createRockCheck(RAPIER, physics, plants.isNotPlant);
  const sounds = createSoldierSounds(audio);
  const groundRay = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), down = new Vector3();
  const storm = createStorm(world, (from, up, out) => {
    const hit = physics.castRay(aimRay(groundRay, from, down.copy(up).negate()), 30, true, undefined, undefined, walker.collider, undefined, plants.isNotPlant);
    if (hit) out.copy(from).addScaledVector(down, hit.timeOfImpact);
    return hit !== null;
  }, audio);
  scene.add(storm.root);
  input.onPress((code) => {
    // switched off by its intensity: hiding a light would compile all shaders anew
    if (code === 'KeyL') isLampOn = !isLampOn;
    if (isAbove() || walker.landing.isDown) return;
    if (code === 'KeyR') reloadWeapon(arsenal);
    const id = WEAPON_IDS[['Digit1', 'Digit2', 'Digit3'].indexOf(code)];
    if (id) selectWeapon(arsenal, id);
  });
  input.onWheel((step) => {
    if (!isAbove() && !walker.landing.isDown) cycleWeapon(arsenal, step);
  });

  const look = new Euler(0, 0, 0, 'YXZ'), turn = new Quaternion();
  const eye = new Vector3(), tip = new Vector3(), muzzle = new Vector3(), guide = new Vector3();

  const isAimingNow = (): boolean => !isAbove() && !walker.landing.isDown && input.isAiming()
    && arsenal.switching === 0 && arsenal.magazines[arsenal.current].reloading === 0;

  return {
    input, walker, arsenal,
    /** draws every weapon and what lies over the view once, unseen */
    warmUp(): void {
      const hideSights = viewModel.showSights();
      const restore = revealAll(viewModel.scene);
      renderer.clearDepth();
      renderer.render(viewModel.scene, viewModel.camera);
      scope.warmUp(renderer);
      screenDust.warmUp(renderer);
      restore();
      hideSights();
    },
    /** the rules: walking, weapons and what flies */
    tick(seconds: number): void {
      const isOnFoot = !isAbove();
      let at = meter.start();
      if (isOnFoot) walker.update(seconds);
      meter.stop('tick.walker', at);

      const canAct = isOnFoot && !walker.landing.isDown;
      const fired = updateArsenal(arsenal, canAct && input.isFiring(), seconds);
      // from where the soldier is now, not from the eye that is seen, which lags behind
      walker.eyePosition(eye).addScaledVector(walker.up, -landingPose(walker.landing).drop);
      if (fired > 0) {
        viewModel.muzzle(camera, tip);
        // the barrel tip as seen from the eye, turned into the world
        muzzle.copy(tip).applyQuaternion(camera.quaternion);
        for (let i = 0; i < fired; i++) {
          if (arsenal.current === 'launcher') rockets.fire(eye, aiming.direction, walker.collider, muzzle, isAimingNow());
          else shots.fire(WEAPONS[arsenal.current], eye, aiming.direction, walker.collider, muzzle);
        }
        viewModel.shoot(arsenal.current);
        sounds.shot(arsenal.current);
      }
      at = meter.start();
      shots.update(seconds);
      // a guided rocket flies to what the eyes look at
      const isGuiding = isAimingNow() && arsenal.current === 'launcher';
      if (isGuiding) sight(eye, camera.quaternion, WEAPONS.launcher.range, walker.collider, guide);
      rockets.update(seconds, walker.collider, isGuiding ? guide : null);
      meter.stop('tick.projectiles', at);
      const detonation = rockets.takeDetonation();
      if (detonation) startShake(shake, detonation.distanceTo(eye));
      input.endTick();
    },
    /** what is seen and heard, `blend` of the way from the tick before to the latest one */
    frame(seconds: number, blend: number): void {
      const isOnFoot = !isAbove();
      // timers are shown as far behind the latest tick as the places are
      const behind = (1 - blend) * TICK_SECONDS;
      const { landing } = walker;
      const stance = landingPose({ ...landing, time: Math.max(0, landing.time - behind) });
      const footfall = isOnFoot ? updateFootsteps(footsteps, walker.speed(), walker.isGrounded(), seconds) : null;
      if (footfall) {
        footprints.add(walker.position, walker.heading(input.look.yaw), footfall, footsteps.isLeft, walker.collider);
        sounds.footfall(footfall, walker.ground());
      }
      sounds.grunt(walker.takeVoiceEvent());
      const jolt = updateShake(shake, seconds);
      walker.eyePosition(camera.position, blend).addScaledVector(walker.up, -stance.drop);
      look.set(input.look.pitch + stance.pitch + jolt.pitch, input.look.yaw + jolt.yaw, stance.roll + jolt.roll);
      camera.quaternion.copy(walker.frame).multiply(turn.setFromEuler(look));
      audio.follow(camera);
      jetpackSound.update(walker.jetpack, isOnFoot);

      aiming.update({
        isAiming: isAimingNow(), weapon: arsenal.shown, speed: walker.speed(), gait: footsteps.gait, isGrounded: walker.isGrounded(),
      }, seconds);
      const { amount, mark } = aiming;
      hud.aim((mark.x * window.innerWidth) / 2, (-mark.y * window.innerHeight) / 2, arsenal.shown, amount);
      shotView.update(blend);
      rocketView.update(seconds, blend);
      hud.update(arsenal, walker.jetpack, isOnFoot);

      const isUnderRock = checkRock(walker.eyePosition(eye), walker.up, walker.collider);
      if (isOnFoot) landingDust(seconds, walker.landing, walker.position, isUnderRock ? DUST_CAVE : DUST_SAND);
      storm.update(seconds, {
        eye: camera.position, up: walker.up, isUnderRock, isOnFoot, daylight: sky.daylight,
      });
      screenDust.update(seconds);
      const magazines = arsenal.magazines[arsenal.shown];
      sounds.reload(magazines.reloading > 0 ? arsenal.shown : null);
      const reloading = magazines.reloading > 0 ? magazines.reloading + behind : 0;
      const switching = arsenal.switching > 0 ? Math.min(SWITCH_SECONDS, arsenal.switching + behind) : 0;
      viewModel.update(
        seconds,
        {
          speed: walker.isGrounded() ? walker.speed() : 0,
          gait: footsteps.gait,
          yaw: input.look.yaw,
          pitch: input.look.pitch,
          isUnderRock,
          towardsSun: sky.towardsSun,
          daylight: sky.daylight,
          weapon: arsenal.shown,
          loaded: magazines.loaded,
          lower: Math.min(1, stance.lower + switchLower({ ...arsenal, switching })),
          reload: reloading > 0 ? Math.max(0, 1 - reloading / WEAPONS[arsenal.shown].reloadSeconds) : 0,
          aim: amount,
          sway: aiming.turn,
        },
        camera,
      );
      // lying on the ground, the lamp would burn out the sand right in front of it
      lamp.intensity = isLampOn && isOnFoot ? LAMP_INTENSITY * (1 - stance.lower) ** 2 : 0;
    },
    /** the weapon and hands, drawn over the world */
    render(): void {
      const optic = viewModel.optic();
      if (optic) meter.pass('scope', () => scope.render(renderer, viewModel.camera, optic, aiming.amount));
      meter.pass('weapon', () => {
        renderer.clearDepth();
        renderer.render(viewModel.scene, viewModel.camera);
      });
      meter.pass('screenDust', () => screenDust.render(renderer));
    },
  };
}
