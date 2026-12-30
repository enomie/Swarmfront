import {
  type BufferGeometry, Color, ConeGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, Scene,
  Euler, PMREMGenerator, Quaternion, SphereGeometry, Vector3, type WebGPURenderer,
} from 'three/webgpu';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SUN, type WeaponId } from '../shared/config';
import { approach, halfSlope } from '../shared/math';
import { reloadPose } from './reload-motion';
import type { WeaponModel } from './weapon-models/kit';
import { mergeStatic } from './weapon-models/merge-static';
import { createLauncher } from './weapon-models/launcher';
import { createPistol } from './weapon-models/pistol';
import { createRifle } from './weapon-models/rifle';
import { Y_AXIS } from '../shared/up';
import { strideShare } from './footsteps';

/** distance at which the barrel line meets the line of sight */
const AIM_DISTANCE = 12;
const SCALE: Record<WeaponId, number> = { rifle: 0.78, pistol: 0.9, launcher: 0.9 };

interface ViewState {
  weapon: WeaponId;
  loaded: number;
  /** 0..1, how far the weapon is lowered by a landing or a weapon switch */
  lower: number;
  /** runs from 0 to 1, and is 0 when not reloading */
  reload: number;
  speed: number;
  /** of the footsteps */
  gait: number;
  yaw: number;
  pitch: number;
  isUnderRock: boolean;
  /** where the world has day and night */
  towardsSun?: Vector3;
  daylight?: number;
  /** what a low sun multiplies its light by */
  sunTint?: Color;
  /** 0 from the hip, 1 aiming */
  aim: number;
  /** direction the weapon points, relative to the view */
  sway: Quaternion;
}

/** jagged flames around the muzzle, so they read against bright sand */
function createFlash(): Mesh {
  const flash = new Mesh(new SphereGeometry(0.03, 8, 6), new MeshBasicNodeMaterial({ color: 0xfff2b0 }));
  const flame = new MeshBasicNodeMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.9, depthWrite: false });
  const spikes: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const out = new Vector3(Math.cos(angle), Math.sin(angle), i % 2 ? -0.7 : -1.4).normalize();
    const turn = new Quaternion().setFromUnitVectors(Y_AXIS, out);
    spikes.push(new ConeGeometry(0.018, 0.11, 5).translate(0, 0.055, 0).applyQuaternion(turn));
  }
  flash.add(new Mesh(mergeGeometries(spikes)!, flame));
  flash.visible = false;
  return flash;
}

const flatSun = new Vector3(...SUN.direction);
const sunColor = new Color(SUN.color);
/** brightness of the sun and of the two other lights by day, in the open */
const SUN_LIGHT = 2.4, AMBIENT_LIGHT = 1.6;

/** Weapon and hands, drawn over the world so they never stick into walls. */
export function createViewModel() {
  const rifle = createRifle();
  const weapons: Record<WeaponId, WeaponModel> = { rifle, pistol: createPistol(), launcher: createLauncher() };
  const holder = new Group();
  for (const [id, { model }] of Object.entries(weapons)) {
    mergeStatic(model);
    model.scale.setScalar(SCALE[id as WeaponId]);
    holder.add(model);
  }
  const models = Object.values(weapons);
  const flash = createFlash();
  let held = weapons.rifle;
  let recoil = 0, kick = 1;

  const scene = new Scene();
  const camera = new PerspectiveCamera(55, 1, 0.02, 5);
  const sun = new DirectionalLight(SUN.color, SUN_LIGHT);
  const sky = new HemisphereLight(0xd8e0ee, 0x9a6f4a, AMBIENT_LIGHT);
  // light from over the shoulder, so the side facing the eye is never black
  const fill = new DirectionalLight(0xfff0dc, AMBIENT_LIGHT);
  fill.position.set(-0.6, 0.8, 1);
  scene.add(holder, sun, sky, fill);

  let amount = 0, shade = 1;
  const ahead = new Vector3(), aimed = new Vector3(), turned = new Quaternion(), angles = new Euler();

  return {
    scene,
    camera,
    /** reflections for the metal, rendered once */
    prepare(renderer: WebGPURenderer): void {
      rifle.setEnvironment(new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture);
    },
    /** readies what the weapons only build or show while aiming; returns what puts it back */
    showSights(): () => void {
      const show = (amount: number): void => {
        for (const { optic, showAim } of models) {
          optic?.lens.show(amount);
          showAim?.(amount);
        }
      };
      show(1);
      return () => show(0);
    },
    /** the sight of the weapon in hand, if it has glass */
    optic: () => held.optic,
    /** kick and muzzle flash of one round */
    shoot(weapon: WeaponId): void {
      held = weapons[weapon];
      recoil = 1;
      kick = weapon === 'launcher' ? 3 : 1;
      flash.scale.setScalar(held.flash * (0.7 + Math.random() * 0.6));
      flash.rotation.z = Math.random() * Math.PI;
    },
    /** point in the space of `view` that covers the barrel tip on screen */
    muzzle(view: PerspectiveCamera, out: Vector3): Vector3 {
      held.model.updateMatrixWorld();
      out.copy(held.tip).applyMatrix4(held.model.matrixWorld);
      // both cameras look through the same screen with a different angle
      const widen = halfSlope(view.fov) / halfSlope(camera.fov);
      out.x *= widen;
      out.y *= widen;
      return out;
    },
    update(seconds: number, state: ViewState, view: PerspectiveCamera): void {
      held = weapons[state.weapon];
      for (const weapon of models) weapon.model.visible = weapon === held;
      const { model, magazine, leftHand, rest, tip, grab } = held;
      if (flash.parent !== model) model.add(flash);
      flash.position.copy(tip);
      amount = approach(amount, strideShare(state.speed), 10, seconds);
      const bob = amount * (1 - state.aim);
      // where the weapon points, as a slope in the space of this camera
      ahead.set(0, 0, -1).applyQuaternion(state.sway);
      const widen = halfSlope(camera.fov) / halfSlope(view.fov);
      const slopeX = (ahead.x / -ahead.z) * widen, slopeY = (ahead.y / -ahead.z) * widen;
      model.position.set(
        rest.x + slopeX * 0.25 + Math.sin(state.gait) * 0.018 * bob,
        rest.y + slopeY * 0.25 - Math.abs(Math.cos(state.gait)) * 0.022 * bob,
        rest.z,
      );
      // from the hip the barrel points at the crosshair, so flash and tracer continue its line
      const reach = AIM_DISTANCE + model.position.z;
      const barrelY = model.position.y + tip.y * model.scale.y;
      model.rotation.set(
        Math.atan2(slopeY * AIM_DISTANCE - barrelY, reach),
        Math.atan2(model.position.x - slopeX * AIM_DISTANCE, reach),
        Math.sin(state.gait) * 0.02 * bob,
        'YXZ',
      );
      // aiming turns the weapon around the eye, so the sights stay in line with the crosshair
      turned.setFromEuler(angles.set(Math.atan(slopeY), -Math.atan(slopeX), 0, 'YXZ'));
      aimed.set(-held.sight.x * model.scale.x, -held.sight.y * model.scale.y, held.aimDepth).applyQuaternion(turned);
      model.position.lerp(aimed, state.aim);
      model.quaternion.slerp(turned, state.aim);
      held.showAim?.(state.aim);

      flash.visible = recoil > 0.6 && held.flash > 0;
      model.position.z += recoil * 0.035 * kick * (1 - 0.5 * state.aim);
      recoil *= Math.exp(-28 * seconds);

      // landing: the weapon sags, or drops out of the picture during a fall
      model.position.y -= 0.45 * state.lower;
      model.rotation.x -= 0.6 * state.lower;
      model.rotation.z += 0.5 * state.lower;

      const pose = reloadPose(state.reload);
      model.rotation.x += 0.3 * pose.tilt + 0.09 * pose.jolt;
      model.rotation.z -= 0.6 * pose.tilt;
      model.position.x -= 0.08 * pose.tilt;
      model.position.y += 0.11 * pose.tilt + 0.02 * pose.jolt;
      // far enough down and to the left to leave the picture
      magazine.position.set(-0.5 * pose.away, -0.6 * pose.away, 0.05 * pose.away);
      leftHand.position.copy(magazine.position).addScaledVector(grab, pose.grab);
      held.showCharge(pose.isFresh, state.reload > 0 ? Infinity : state.loaded);

      // same sun direction as in the world, dimmed under rock
      shade = approach(shade, state.isUnderRock ? 0.3 : 1, 3, seconds);
      const day = state.daylight ?? 1;
      sun.position.copy(state.towardsSun ?? flatSun).applyQuaternion(turned.copy(view.quaternion).invert());
      sun.intensity = SUN_LIGHT * shade * day;
      sun.color.copy(sunColor);
      if (state.sunTint) sun.color.multiply(state.sunTint);
      // by night only little is left to see the weapon by
      const ambient = shade * (0.2 + 0.8 * day);
      sky.intensity = fill.intensity = AMBIENT_LIGHT * ambient;
    },
  };
}
