import {
  AdditiveBlending, BoxGeometry, BufferGeometry, CapsuleGeometry, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicNodeMaterial,
  MeshStandardNodeMaterial, PerspectiveCamera, Quaternion, Scene, SphereGeometry, Vector3,
} from 'three/webgpu';

const UP = new Vector3(0, 1, 0);
type Point = [number, number, number];

const material = (color: number, roughness: number, metalness = 0, emissive = 0x000000) =>
  new MeshStandardNodeMaterial({ color, roughness, metalness, emissive });

/** Rifle and hands, drawn over the world so they never stick into walls. */
export function createViewModel() {
  const metal = material(0x555b63, 0.45, 0.25);
  const shell = material(0x8b929b, 0.55, 0.15);
  const accent = material(0xc7922f, 0.5, 0.3);
  const glow = material(0x10262a, 0.3, 0, 0x2fd8ea);
  const glove = material(0x8a7558, 0.85);
  const armor = material(0x9a8c70, 0.65, 0.1);

  const model = new Group();
  // moved on their own while reloading
  const magazine = new Group();
  const leftHand = new Group();
  model.add(magazine, leftHand);
  let target: Group = model;
  const add = (geometry: BufferGeometry, surface: MeshStandardNodeMaterial, [x, y, z]: Point, tilt = 0): Mesh => {
    const mesh = new Mesh(geometry, surface);
    mesh.position.set(x, y, z);
    mesh.rotation.x = tilt;
    target.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, surface: MeshStandardNodeMaterial, at: Point, tilt = 0) =>
    add(new BoxGeometry(w, h, d), surface, at, tilt);
  const tube = (radius: number, length: number, surface: MeshStandardNodeMaterial, at: Point) =>
    add(new CylinderGeometry(radius, radius, length, 16), surface, at, Math.PI / 2);
  /** a rounded limb between two points */
  const limb = (from: Point, to: Point, radius: number, surface: MeshStandardNodeMaterial): void => {
    const a = new Vector3(...from), b = new Vector3(...to);
    const direction = b.clone().sub(a);
    const mesh = add(new CapsuleGeometry(radius, direction.length(), 4, 10), surface, [0, 0, 0]);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.copy(new Quaternion().setFromUnitVectors(UP, direction.normalize()));
  };

  // rifle, the muzzle points towards -z
  box(0.075, 0.11, 0.36, shell, [0, 0, -0.02]); // receiver
  box(0.08, 0.035, 0.3, metal, [0, 0.07, -0.05]); // top rail
  box(0.082, 0.018, 0.2, accent, [0, 0.022, -0.04]);
  box(0.065, 0.085, 0.24, metal, [0, -0.005, -0.31]); // handguard
  for (let i = 0; i < 4; i++) box(0.07, 0.012, 0.022, glow, [0, 0.012, -0.23 - i * 0.05]);
  tube(0.018, 0.22, metal, [0, 0.012, -0.53]); // barrel
  tube(0.029, 0.08, shell, [0, 0.012, -0.64]); // muzzle
  tube(0.022, 0.11, metal, [0, 0.112, -0.05]); // sight
  box(0.022, 0.022, 0.004, glow, [0, 0.112, 0.008]);
  target = magazine;
  box(0.058, 0.2, 0.1, metal, [0, -0.14, -0.1], 0.22); // large magazine
  box(0.062, 0.03, 0.105, accent, [0, -0.235, -0.121], 0.22);
  target = model;
  box(0.05, 0.14, 0.06, metal, [0, -0.11, 0.1], -0.3); // grip
  box(0.07, 0.12, 0.2, shell, [0, -0.02, 0.26]); // stock

  // right hand on the grip
  limb([0.045, -0.07, 0.11], [0.04, -0.15, 0.14], 0.034, glove); // palm
  for (let i = 0; i < 3; i++) limb([0.035, -0.09 - i * 0.03, 0.065 + i * 0.008], [-0.035, -0.09 - i * 0.03, 0.065 + i * 0.008], 0.014, glove);
  limb([0.035, -0.055, 0.08], [0.02, -0.055, 0.02], 0.013, glove); // trigger finger
  limb([0.05, -0.15, 0.15], [0.14, -0.23, 0.34], 0.042, glove); // wrist
  limb([0.14, -0.23, 0.34], [0.27, -0.33, 0.6], 0.062, armor); // forearm

  // left hand under the handguard, the fingers on the side the eye sees
  target = leftHand;
  limb([-0.055, -0.07, -0.31], [0.015, -0.07, -0.31], 0.034, glove); // palm
  for (let i = 0; i < 4; i++) {
    const z = -0.375 + i * 0.037;
    limb([-0.052, -0.062, z], [-0.05, 0.022, z], 0.016, glove);
    limb([-0.05, 0.022, z], [-0.022, 0.046, z], 0.015, glove);
  }
  limb([0.04, -0.055, -0.28], [0.046, 0.01, -0.32], 0.016, glove); // thumb
  limb([-0.065, -0.085, -0.29], [-0.17, -0.15, -0.11], 0.04, glove); // wrist
  limb([-0.17, -0.15, -0.11], [-0.36, -0.28, 0.18], 0.062, armor); // forearm
  target = model;

  const flash = new Mesh(
    new SphereGeometry(0.05, 8, 6),
    new MeshBasicNodeMaterial({ color: 0xffd27a, transparent: true, blending: AdditiveBlending, depthWrite: false }),
  );
  flash.position.set(0, 0.012, -0.72);
  flash.visible = false;
  model.add(flash);
  let recoil = 0;

  const scene = new Scene();
  const camera = new PerspectiveCamera(55, 1, 0.02, 5);
  const sun = new DirectionalLight(0xffe3bd, 2.4);
  const sky = new HemisphereLight(0xd8e0ee, 0x9a6f4a, 1.6);
  const rest = new Vector3(0.2, -0.2, -0.68);
  model.position.copy(rest);
  // light from over the shoulder, so the side facing the eye is never black
  const fill = new DirectionalLight(0xfff0dc, 1.6);
  fill.position.set(-0.6, 0.8, 1);
  model.scale.setScalar(0.9);
  scene.add(model, sun, sky, fill);

  let stride = 0, amount = 0, swayX = 0, swayY = 0, lastYaw = 0, lastPitch = 0, shade = 1;

  return {
    scene,
    camera,
    /** kick and muzzle flash of one round */
    shoot(): void {
      recoil = 1;
      flash.scale.set(0.6 + Math.random(), 0.6 + Math.random(), 1.2 + Math.random());
    },
    update(
      seconds: number,
      /** `reload` runs from 0 to 1, and is 0 when not reloading */
      state: { speed: number; yaw: number; pitch: number; isUnderRock: boolean; reload: number },
      view: PerspectiveCamera,
    ): void {
      const ease = 1 - Math.exp(-10 * seconds);
      stride += state.speed * seconds * 1.7;
      amount += (Math.min(1, state.speed / 8) - amount) * ease;
      // the weapon lags a little behind the view
      swayX += (Math.max(-0.04, Math.min(0.04, (state.yaw - lastYaw) * 0.6)) - swayX) * ease;
      swayY += (Math.max(-0.04, Math.min(0.04, (lastPitch - state.pitch) * 0.6)) - swayY) * ease;
      lastYaw = state.yaw;
      lastPitch = state.pitch;
      model.position.set(
        rest.x + swayX + Math.sin(stride) * 0.018 * amount,
        rest.y + swayY - Math.abs(Math.cos(stride)) * 0.022 * amount,
        rest.z,
      );
      model.rotation.set(0, 0.13 + swayX, Math.sin(stride) * 0.02 * amount);

      flash.visible = recoil > 0.6;
      model.position.z += recoil * 0.035;
      model.rotation.x += recoil * 0.035;
      recoil *= Math.exp(-28 * seconds);

      // reload: tilt the rifle, pull the empty magazine down and out, bring a fresh one, settle
      const at = state.reload;
      const step = (from: number, to: number): number => {
        const k = Math.min(1, Math.max(0, (at - from) / (to - from)));
        return k * k * (3 - 2 * k);
      };
      const tilt = step(0, 0.18) - step(0.82, 1);
      model.rotation.x += 0.3 * tilt;
      model.rotation.z -= 0.6 * tilt;
      model.position.x -= 0.08 * tilt;
      model.position.y += 0.11 * tilt;
      const away = step(0.18, 0.4) - step(0.52, 0.74);
      magazine.position.set(-0.08 * away, -0.3 * away, 0.03 * away);
      // the hand goes to the magazine first, then travels with it
      const grab = step(0.04, 0.18) - step(0.74, 0.9);
      leftHand.position.set(-0.08 * away, -0.11 * grab - 0.3 * away, 0.19 * grab);

      // same sun direction as in the world, dimmed under rock
      shade += ((state.isUnderRock ? 0.3 : 1) - shade) * (1 - Math.exp(-3 * seconds));
      sun.position.set(0.5, 0.75, 0.35).applyQuaternion(view.quaternion.clone().invert());
      sun.intensity = 2.4 * shade;
      sky.intensity = 1.6 * shade;
      fill.intensity = 1.6 * shade;
    },
  };
}
