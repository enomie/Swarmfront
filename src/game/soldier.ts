import RAPIER from '@dimforge/rapier3d-simd-compat';
import { Euler, Quaternion, Vector3 } from 'three/webgpu';
import { createInput } from '../app/input';
import { syncViewLink } from '../app/view-link-sync';
import type { Audio } from '../audio/game-audio';
import { createHud } from '../hud/hud';
import { planetFooting } from '../planet/start-place';
import { createAiming } from '../player/aiming';
import { landingPose } from '../player/landing';
import { createSoldierFeedback } from '../player/soldier-feedback';
import { createShake, startShake, updateShake } from '../player/shake';
import { revealAll } from './reveal';
import { createStorm } from './storm';
import { createViewModel } from '../player/view-model';
import { createWalker } from '../player/walker';
import { TICK_SECONDS, WEAPONS } from '../shared/config';
import { meter } from '../measure/vendor/meter';
import { createArsenal, cycleWeapon, reloadWeapon, selectWeapon, switchLower, SWITCH_SECONDS, updateArsenal, WEAPON_IDS } from '../weapon/arsenal';
import { createRocketView } from '../weapon/rocket-view';
import { createRockets } from '../weapon/rockets';
import { createScope } from '../weapon/scope';
import { createShotView } from '../weapon/shot-view';
import { createShots } from '../weapon/shots';
import { createGroundCast, createRockCheck, createSight } from '../world/rays';
import type { Ground } from './ground';
import type { PlanetWorld } from './planet-world';
import type { Stage } from './stage';

/** The soldier of this screen: controls, body, weapons, and what only they see and feel. */
export function createSoldier(
  { renderer, canvas, scene, camera, follow }: Stage, world: PlanetWorld, { start, yaw, link }: Ground,
  audio: Audio, isMapOn: () => boolean,
) {
  const { physics, sky, plants, dust, impacts, footprints, isHard } = world;
  const input = createInput(canvas, () => !isMapOn());
  input.look.yaw = yaw;
  input.look.pitch = link?.pitch ?? -0.08;
  const walker = createWalker(RAPIER, physics, input, isHard, planetFooting(start));
  syncViewLink({ input, walker, clock: world.clock });
  let isLampOn = true;

  const viewModel = createViewModel();
  viewModel.prepare(renderer);
  follow(viewModel.camera);
  const arsenal = createArsenal();
  const shots = createShots(RAPIER, physics, impacts, plants);
  const shotView = createShotView(shots);
  const shake = createShake();
  const rocketView = createRocketView(dust, audio);
  const eye = new Vector3();
  const rockets = createRockets(RAPIER, physics, impacts, plants, {
    ...rocketView.witness,
    exploded(index, point, normal) {
      rocketView.witness.exploded(index, point, normal);
      startShake(shake, point.distanceTo(eye));
    },
  });
  scene.add(shotView.root, rocketView.root);
  const hud = createHud();
  const aiming = createAiming(camera, input);
  const scope = createScope();
  const sight = createSight(RAPIER, physics);
  const checkRock = createRockCheck(RAPIER, physics, plants.isNotPlant);
  const { footsteps, screenDust, sounds, walk, dimLamp, surround } = createSoldierFeedback({
    camera, input, walker, audio, dust, footprints, checkRock,
  });
  const castGround = createGroundCast(RAPIER, physics, plants.isNotPlant), down = new Vector3();
  const storm = createStorm(world, (from, up, out) => {
    const hit = castGround(from, down.copy(up).negate(), 30, walker.collider);
    if (hit) out.copy(from).addScaledVector(down, hit.timeOfImpact);
    return hit !== null;
  }, audio);
  scene.add(storm.root);
  /** on their feet: not watching from above, not knocked down */
  const canAct = (): boolean => !isMapOn() && !walker.landing.isDown;
  input.onPress((code) => {
    // switched off by its intensity: hiding a light would compile all shaders anew
    if (code === 'KeyL') isLampOn = !isLampOn;
    if (!canAct()) return;
    if (code === 'KeyR') reloadWeapon(arsenal);
    const id = WEAPON_IDS[['Digit1', 'Digit2', 'Digit3'].indexOf(code)];
    if (id) selectWeapon(arsenal, id);
  });
  input.onWheel((step) => {
    if (canAct()) cycleWeapon(arsenal, step);
  });

  const look = new Euler(0, 0, 0, 'YXZ'), turn = new Quaternion();
  const tip = new Vector3(), muzzle = new Vector3(), guide = new Vector3();

  const isAimingNow = (): boolean => canAct() && input.isAiming()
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
      let at = meter.start();
      if (!isMapOn()) walker.update(seconds);
      meter.stop('tick.walker', at);

      const fired = updateArsenal(arsenal, canAct() && input.isFiring(), seconds);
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
      input.endTick();
    },
    /** what is seen and heard, `blend` of the way from the tick before to the latest one */
    frame(seconds: number, blend: number): void {
      const isOnFoot = !isMapOn();
      // timers are shown as far behind the latest tick as the places are
      const behind = (1 - blend) * TICK_SECONDS;
      const { landing } = walker;
      const stance = landingPose({ ...landing, time: Math.max(0, landing.time - behind) });
      walk(seconds, isOnFoot);
      const jolt = updateShake(shake, seconds);
      walker.eyePosition(camera.position, blend).addScaledVector(walker.up, -stance.drop);
      look.set(input.look.pitch + stance.pitch + jolt.pitch, input.look.yaw + jolt.yaw, stance.roll + jolt.roll);
      camera.quaternion.copy(walker.frame).multiply(turn.setFromEuler(look));
      aiming.update({
        isAiming: isAimingNow(), weapon: arsenal.shown, speed: walker.speed(), gait: footsteps.gait, isGrounded: walker.isGrounded(),
      }, seconds);
      const { amount, mark } = aiming;
      hud.aim((mark.x * window.innerWidth) / 2, (-mark.y * window.innerHeight) / 2, arsenal.shown, amount);
      shotView.update(blend);
      rocketView.update(seconds, blend);
      hud.update(arsenal, walker.jetpack, isLampOn, isOnFoot);

      const isUnderRock = surround(seconds, walker.up, isOnFoot);
      storm.update(seconds, {
        eye: camera.position, up: walker.up, isUnderRock, isOnFoot, daylight: sky.daylight,
      });
      const magazines = arsenal.magazines[arsenal.shown];
      const reloading = magazines.reloading > 0 ? magazines.reloading + behind : 0;
      const reloadShare = reloading > 0 ? Math.max(0, 1 - reloading / WEAPONS[arsenal.shown].reloadSeconds) : 0;
      sounds.reload(reloading > 0 ? arsenal.shown : null, reloadShare);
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
          sunTint: sky.sunTint,
          weapon: arsenal.shown,
          loaded: magazines.loaded,
          lower: Math.min(1, stance.lower + switchLower({ ...arsenal, switching })),
          reload: reloadShare,
          aim: amount,
          sway: aiming.turn,
        },
        camera,
      );
      dimLamp(stance.lower, isLampOn && isOnFoot);
    },
    /** the weapon and hands, drawn over the world */
    render(): void {
      const optic = viewModel.optic();
      if (optic) meter.pass('scope', () => scope.render(renderer, viewModel.camera, optic, aiming.amount));
      meter.pass('weapon', () => {
        // the depth is cleared as this drawing starts, not in a pass of its own
        renderer.autoClear = true;
        renderer.autoClearColor = false;
        renderer.render(viewModel.scene, viewModel.camera);
        renderer.autoClear = false;
        renderer.autoClearColor = true;
      });
      meter.pass('screenDust', () => screenDust.render(renderer));
    },
  };
}
