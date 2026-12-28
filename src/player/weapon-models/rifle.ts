import {
  BoxGeometry, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Group, type Material, Mesh, MeshStandardNodeMaterial,
  Path, Shape, Vector3, type Texture,
} from 'three/webgpu';
import { float, mx_noise_float, positionLocal } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createParts, MATERIALS, type WeaponModel } from './kit';
import { createHousing, createLens, SIGHT } from './sight';

/** middle of the sight above the barrel line */
const SIGHT_HEIGHT = 0.13;
const SIGHT_Z = -0.06;
/** the long sight is drawn shorter while looking through it, which cannot be seen from behind */
const AIMED_LENGTH = 0.45;

/** dark steel with uneven wear */
function steel(color: number, roughness: number, metalness: number): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ color, metalness });
  material.roughnessNode = float(roughness).add(mx_noise_float(positionLocal.mul(45)).mul(0.06));
  return material;
}

type Profile = [number, number][];

/** a side profile of (z, y) points, extruded across with chamfered edges */
function slab(profile: Profile, width: number, hole?: Profile, x = 0): BufferGeometry {
  const trace = <T extends Path>(path: T, points: Profile): T => {
    points.forEach(([z, y], i) => (i ? path.lineTo(z, y) : path.moveTo(z, y)));
    return path;
  };
  const shape = trace(new Shape(), profile);
  if (hole) shape.holes.push(trace(new Path(), hole));
  const bevel = Math.min(0.006, width / 4);
  return new ExtrudeGeometry(shape, {
    depth: width - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1,
  }).translate(0, 0, -(width - 2 * bevel) / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
}

const block = (w: number, h: number, d: number, x: number, y: number, z: number): BufferGeometry =>
  new BoxGeometry(w, h, d).translate(x, y, z);

const rod = (radius: number, length: number, y: number, z: number, sides = 16): BufferGeometry =>
  new CylinderGeometry(radius, radius, length, sides).rotateX(Math.PI / 2).translate(0, y, z);

export function createRifle(): WeaponModel & { setEnvironment(environment: Texture): void } {
  const { glow, empty } = MATERIALS;
  const gun = steel(0x1b1e22, 0.45, 0.7);
  const frame = steel(0x2d3136, 0.42, 0.75);
  const polymer = steel(0x25271f, 0.75, 0.1);
  const bright = steel(0x71777e, 0.34, 0.85);
  const { model, magazine, leftHand, into, limb, rightArm } = createParts();

  /** one mesh per material, to keep the draw calls few */
  const merged = (group: Group, surface: Material, parts: BufferGeometry[]): Mesh => {
    const flat = parts.map((part) => (part.index ? part.toNonIndexed() : part));
    const mesh = new Mesh(mergeGeometries(flat)!, surface);
    group.add(mesh);
    return mesh;
  };

  // proportions of a heavy machine gun: long, deep shroud in front, a drum below, a tall butt
  const receiver: Profile = [[-0.24, -0.075], [0.13, -0.075], [0.2, -0.04], [0.2, 0.045], [0.16, 0.058], [-0.2, 0.058], [-0.24, 0.035]];
  const shroud: Profile = [[-0.86, -0.045], [-0.8, -0.075], [-0.52, -0.075], [-0.46, -0.092], [-0.23, -0.092], [-0.23, 0.045], [-0.82, 0.045], [-0.86, 0.025]];
  const stock: Profile = [[0.19, 0.045], [0.43, 0.035], [0.47, 0.005], [0.47, -0.16], [0.41, -0.175], [0.19, -0.065]];
  const stockHole: Profile = [[0.23, -0.012], [0.38, -0.018], [0.38, -0.095], [0.35, -0.098], [0.23, -0.045]];
  const grip: Profile = [[0.062, -0.07], [0.128, -0.07], [0.165, -0.19], [0.1, -0.2]];

  merged(model, gun, [
    slab(receiver, 0.11),
    slab(shroud, 0.09),
    // rail teeth
    ...Array.from({ length: 13 }, (_, i) => block(0.04, 0.008, 0.012, 0, 0.074, 0.14 - i * 0.027)),
    rod(0.022, 0.14, 0.008, -0.91),
    // muzzle brake
    rod(0.042, 0.022, 0.008, -0.93, 8), rod(0.042, 0.022, 0.008, -0.965, 8), rod(0.042, 0.016, 0.008, -0.998, 8),
    // trigger guard
    block(0.014, 0.01, 0.09, 0, -0.125, 0.03), block(0.014, 0.06, 0.01, 0, -0.1, -0.012),
  ]);
  merged(model, frame, [
    block(0.044, 0.012, 0.37, 0, 0.064, -0.03),
    // clamps round the shroud
    ...[-0.8, -0.56, -0.3].map((z) => block(0.102, 0.128, 0.028, 0, -0.016, z)),
    // long rails and side plates
    ...[-1, 1].flatMap((side) => [
      block(0.008, 0.016, 0.54, side * 0.048, 0.018, -0.54),
      block(0.006, 0.014, 0.54, side * 0.047, -0.045, -0.54),
      slab([[-0.19, -0.04], [0.08, -0.04], [0.12, 0], [0.12, 0.03], [-0.17, 0.03], [-0.19, 0.012]], 0.008, undefined, side * 0.056),
      ...[-0.16, 0.02, 0.14].map((z) => new CylinderGeometry(0.009, 0.009, 0.005, 10).rotateZ(Math.PI / 2).translate(side * 0.061, -0.056, z)),
    ]),
  ]);
  merged(model, polymer, [
    slab(stock, 0.085, stockHole),
    block(0.094, 0.21, 0.022, 0, -0.065, 0.478), // butt pad
    slab(grip, 0.052),
    ...[0, 1, 2].map((i) => block(0.056, 0.007, 0.054, 0, -0.12 - i * 0.022, 0.108 + i * 0.0065)),
  ]);
  merged(model, bright, [block(0.003, 0.022, 0.09, 0.061, 0.008, -0.03), block(0.008, 0.028, 0.008, 0, -0.092, 0.035)]);
  // two small lights on the side the eye sees
  merged(model, glow, [0, 1].map((i) => block(0.002, 0.006, 0.018, -0.0615, 0.008, 0.02 + i * 0.028)));

  const drum = (radius: number, width: number, x = 0): BufferGeometry =>
    new CylinderGeometry(radius, radius, width, 24).rotateZ(Math.PI / 2).translate(x, -0.19, -0.1);
  merged(magazine, frame, [
    drum(0.105, 0.14),
    // feed up into the receiver
    block(0.07, 0.07, 0.08, 0, -0.09, -0.1),
  ]);
  merged(magazine, gun, [drum(0.112, 0.022, -0.05), drum(0.112, 0.022, 0.05), drum(0.045, 0.158)]);
  // charge strip on the side the eye sees
  const gauge = merged(magazine, glow, [block(0.003, 0.012, 0.09, -0.08, -0.19, -0.1)]);
  gauge.userData.isLive = true;

  // the sight, after the sketch: long body on a thin base and a small mount block
  const sight = new Group();
  sight.position.set(0, SIGHT_HEIGHT, SIGHT_Z);
  model.add(sight);
  const shell = createHousing();
  const base = SIGHT.bottom;
  merged(sight, frame, [shell]).material = Object.assign(frame.clone(), { side: 2 });
  merged(sight, gun, [
    block(0.06, 0.005, SIGHT.long * 1.7, 0, base - 0.0025, 0),
    block(0.024, 0.016, SIGHT.long * 1.6, 0, base - 0.012, 0),
  ]);
  const lens = createLens();
  lens.group.position.z = -0.05;
  sight.add(lens.group);
  // the block down to the rail
  merged(model, gun, [block(0.022, 0.028, 0.1, 0, 0.083, SIGHT_Z)]);

  rightArm([0, -0.11, 0.1]);

  // left hand under the shroud: fingers round the right side, thumb along the left
  into(leftHand);
  limb([-0.07, -0.115, -0.42], [0.02, -0.115, -0.42], 0.036);
  for (let i = 0; i < 4; i++) {
    const z = -0.49 + i * 0.039;
    limb([0.066, -0.105, z], [0.064, -0.02, z], 0.017);
    limb([0.064, -0.02, z], [0.052, 0.012, z], 0.016);
  }
  limb([-0.06, -0.1, -0.39], [-0.064, -0.03, -0.44], 0.017); // thumb
  limb([-0.08, -0.13, -0.4], [-0.19, -0.19, -0.2], 0.042);
  limb([-0.19, -0.19, -0.2], [-0.38, -0.31, 0.12], 0.064, MATERIALS.armor);

  return {
    model,
    magazine,
    leftHand,
    tip: new Vector3(0, 0.008, -1.01),
    sight: new Vector3(0, SIGHT_HEIGHT, 0),
    aimDepth: -0.07,
    rest: new Vector3(0.26, -0.17, -0.76),
    grab: new Vector3(0, -0.12, 0.31),
    flash: 1,
    optic: { lens },
    showAim: (amount) => void (sight.scale.z = 1 + (AIMED_LENGTH - 1) * amount),
    showCharge: (isFresh) => void (gauge.material = isFresh ? glow : empty),
    setEnvironment(environment) {
      model.traverse((node) => {
        const surface = (node as Mesh).material as MeshStandardNodeMaterial | undefined;
        if (surface && surface.metalnessNode === null && surface.roughnessNode) {
          surface.envMap = environment;
          surface.envMapIntensity = 0.45;
        }
      });
    },
  };
}
