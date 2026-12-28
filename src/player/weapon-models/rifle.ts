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

  const receiver: Profile = [[-0.2, -0.055], [0.1, -0.055], [0.16, -0.03], [0.16, 0.045], [0.12, 0.058], [-0.17, 0.058], [-0.2, 0.035]];
  const handguard: Profile = [[-0.43, -0.03], [-0.41, -0.048], [-0.19, -0.048], [-0.19, 0.038], [-0.41, 0.038], [-0.43, 0.02]];
  const stock: Profile = [[0.15, 0.04], [0.35, 0.032], [0.37, 0.012], [0.37, -0.1], [0.33, -0.11], [0.15, -0.045]];
  const stockHole: Profile = [[0.19, -0.002], [0.32, -0.006], [0.32, -0.062], [0.29, -0.064], [0.19, -0.032]];
  const grip: Profile = [[0.065, -0.05], [0.125, -0.05], [0.158, -0.175], [0.102, -0.185]];

  merged(model, gun, [
    slab(receiver, 0.074),
    slab(handguard, 0.064),
    // rail teeth
    ...Array.from({ length: 11 }, (_, i) => block(0.036, 0.008, 0.012, 0, 0.074, 0.11 - i * 0.027)),
    rod(0.014, 0.26, 0.012, -0.52),
    // shroud rings and muzzle brake
    rod(0.03, 0.014, 0.012, -0.44, 8), rod(0.03, 0.014, 0.012, -0.52, 8), rod(0.03, 0.014, 0.012, -0.585, 8),
    rod(0.027, 0.018, 0.012, -0.622, 8), rod(0.027, 0.018, 0.012, -0.65, 8), rod(0.027, 0.012, 0.012, -0.682, 8),
    // trigger guard
    block(0.012, 0.008, 0.085, 0, -0.105, 0.03), block(0.012, 0.055, 0.008, 0, -0.08, -0.012),
  ]);
  merged(model, frame, [
    block(0.04, 0.012, 0.31, 0, 0.064, -0.025),
    // shroud bars with openings between them
    ...[0, 1, 2, 3].map((i) => {
      const angle = Math.PI / 4 + (i * Math.PI) / 2;
      return block(0.01, 0.01, 0.165, Math.cos(angle) * 0.027, 0.012 + Math.sin(angle) * 0.027, -0.51);
    }),
    // side plates and pins
    ...[-1, 1].flatMap((side) => [
      slab([[-0.17, -0.028], [0.05, -0.028], [0.08, 0], [0.08, 0.03], [-0.15, 0.03], [-0.17, 0.012]], 0.006, undefined, side * 0.038),
      slab([[-0.4, -0.022], [-0.22, -0.022], [-0.22, 0.012], [-0.39, 0.012]], 0.004, undefined, side * 0.033),
      ...[-0.14, 0.02, 0.11].map((z) => new CylinderGeometry(0.007, 0.007, 0.004, 10).rotateZ(Math.PI / 2).translate(side * 0.042, -0.035, z)),
    ]),
  ]);
  merged(model, polymer, [
    slab(stock, 0.056, stockHole),
    block(0.062, 0.14, 0.016, 0, -0.038, 0.376), // butt pad
    slab(grip, 0.044),
    ...[0, 1, 2].map((i) => block(0.048, 0.006, 0.05, 0, -0.1 - i * 0.022, 0.105 + i * 0.0065)),
  ]);
  merged(model, bright, [block(0.003, 0.02, 0.07, 0.042, 0.008, -0.03), block(0.006, 0.026, 0.008, 0, -0.072, 0.035)]);
  // two small lights on the side the eye sees
  merged(model, glow, [0, 1].map((i) => block(0.002, 0.005, 0.014, -0.0425, 0.004, 0.02 + i * 0.02)));

  const box: Profile = [[-0.15, -0.05], [-0.055, -0.05], [-0.08, -0.245], [-0.18, -0.23]];
  merged(magazine, frame, [slab(box, 0.052)]);
  merged(magazine, gun, [
    slab([[-0.182, -0.228], [-0.077, -0.244], [-0.08, -0.268], [-0.186, -0.252]], 0.062),
    ...[-0.15, -0.115, -0.09].map((z, i) => block(0.058, 0.15, 0.006, 0, -0.14, z - 0.004 * i)),
  ]);
  // charge strip on the side the eye sees
  const gauge = merged(magazine, glow, [block(0.003, 0.11, 0.008, -0.031, -0.14, -0.128)]);

  // the sight, after the sketch: long body on a thin base and a small mount block
  const sight = new Group();
  sight.position.set(0, SIGHT_HEIGHT, SIGHT_Z);
  model.add(sight);
  const { shell, edges } = createHousing();
  const base = SIGHT.bottom;
  merged(sight, frame, [shell]).material = Object.assign(frame.clone(), { side: 2 });
  merged(sight, bright, [edges]).material = Object.assign(bright.clone(), { side: 2 });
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

  // left hand under the handguard: fingers round the right side, thumb along the left
  into(leftHand);
  limb([-0.055, -0.07, -0.31], [0.015, -0.07, -0.31], 0.034);
  for (let i = 0; i < 4; i++) {
    const z = -0.375 + i * 0.037;
    limb([0.052, -0.062, z], [0.05, 0.022, z], 0.016);
    limb([0.05, 0.022, z], [0.022, 0.046, z], 0.015);
  }
  limb([-0.046, -0.055, -0.28], [-0.048, 0.012, -0.33], 0.016); // thumb
  limb([-0.065, -0.085, -0.29], [-0.17, -0.15, -0.11], 0.04);
  limb([-0.17, -0.15, -0.11], [-0.36, -0.28, 0.18], 0.062, MATERIALS.armor);

  return {
    model,
    magazine,
    leftHand,
    tip: new Vector3(0, 0.012, -0.69),
    sight: new Vector3(0, SIGHT_HEIGHT, 0),
    aimDepth: -0.07,
    rest: new Vector3(0.2, -0.2, -0.68),
    grab: new Vector3(0, -0.11, 0.19),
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
