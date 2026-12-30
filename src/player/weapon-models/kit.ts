import {
  BoxGeometry, BufferGeometry, CapsuleGeometry, CylinderGeometry, ExtrudeGeometry, Group, type Material, Mesh,
  MeshStandardNodeMaterial, Path, Quaternion, Shape, Vector3,
} from 'three/webgpu';
import type { createLens } from './sight';
import { Y_AXIS } from '../../shared/up';

export type Point = [number, number, number];

/** a sight with glass to aim through */
export interface Optic {
  lens: ReturnType<typeof createLens>;
}

/** What the view model needs to hold and animate a weapon; muzzles point towards -z. */
export interface WeaponModel {
  model: Group;
  /** removed and replaced while reloading */
  magazine: Group;
  leftHand: Group;
  /** end of the barrel */
  tip: Vector3;
  /** point of the line of sight, brought to the middle of the view while aiming */
  sight: Vector3;
  /** distance in front of the eye while aiming, as a z position */
  aimDepth: number;
  /** position in view space */
  rest: Vector3;
  /** from the resting left hand to the magazine */
  grab: Vector3;
  /** size of the muzzle flash, 0 for none */
  flash: number;
  optic?: Optic;
  /** follows how far aiming has come in, 0..1 */
  showAim?(amount: number): void;
  /** shows whether the magazine in the hand is filled */
  showCharge(isFresh: boolean, loaded: number): void;
}

const material = (color: number, roughness: number, metalness = 0, emissive = 0x000000) =>
  new MeshStandardNodeMaterial({ color, roughness, metalness, emissive });

export const MATERIALS = {
  metal: material(0x555b63, 0.45, 0.25),
  shell: material(0x8b929b, 0.55, 0.15),
  accent: material(0xc7922f, 0.5, 0.3),
  glow: material(0x10262a, 0.3, 0, 0x2fd8ea),
  empty: material(0x3a1408, 0.4, 0, 0xff4a14),
  glove: material(0x8a7558, 0.85),
  armor: material(0x9a8c70, 0.65, 0.1),
  olive: material(0x6d7350, 0.65, 0.15),
};


/**
 * A side profile of (forward or back, height) points, extruded across to `width` with chamfered edges. It lies in the
 * x-y plane, centred in z: the caller turns it along the weapon.
 */
export function extrudeProfile(
  points: [number, number][], width: number, bevel: number, bevelSegments: number, hole?: [number, number][],
): ExtrudeGeometry {
  const trace = <T extends Path>(path: T, corners: [number, number][]): T => {
    corners.forEach(([along, height], i) => (i ? path.lineTo(along, height) : path.moveTo(along, height)));
    return path;
  };
  const shape = trace(new Shape(), points);
  if (hole) shape.holes.push(trace(new Path(), hole));
  const depth = width - bevel * 2;
  return new ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments })
    .translate(0, 0, -depth / 2);
}

/** makes a mesh show whether the magazine in the hand is filled */
export function chargeLight(gauge: Mesh): (isFresh: boolean) => void {
  gauge.userData.isLive = true;
  return (isFresh) => void (gauge.material = isFresh ? MATERIALS.glow : MATERIALS.empty);
}

/** Parts of one weapon model; `into` chooses the group that following parts join. */
export function createParts() {
  const model = new Group();
  const magazine = new Group();
  const leftHand = new Group();
  model.add(magazine, leftHand);
  let target = model;

  const add = (geometry: BufferGeometry, surface: Material, [x, y, z]: Point, tilt = 0): Mesh => {
    const mesh = new Mesh(geometry, surface);
    mesh.position.set(x, y, z);
    mesh.rotation.x = tilt;
    target.add(mesh);
    return mesh;
  };
  /** a rounded limb between two points */
  const limb = (from: Point, to: Point, radius: number, surface: MeshStandardNodeMaterial = MATERIALS.glove): void => {
    const a = new Vector3(...from), b = new Vector3(...to);
    const direction = b.clone().sub(a);
    const mesh = add(new CapsuleGeometry(radius, direction.length(), 4, 10), surface, [0, 0, 0]);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.copy(new Quaternion().setFromUnitVectors(Y_AXIS, direction.normalize()));
  };

  return {
    model,
    magazine,
    leftHand,
    /** the groups a weapon model hands out */
    groups: { model, magazine, leftHand },
    into(group: Group): void {
      target = group;
    },
    box: (w: number, h: number, d: number, surface: MeshStandardNodeMaterial, at: Point, tilt = 0): Mesh =>
      add(new BoxGeometry(w, h, d), surface, at, tilt),
    tube: (radius: number, length: number, surface: MeshStandardNodeMaterial, at: Point): Mesh =>
      add(new CylinderGeometry(radius, radius, length, 16), surface, at, Math.PI / 2),
    add,
    limb,
    /** right hand around a grip at `at`, with its arm */
    rightArm([x, y, z]: Point): void {
      limb([x + 0.045, y + 0.04, z + 0.01], [x + 0.04, y - 0.04, z + 0.04], 0.034);
      for (let i = 0; i < 3; i++) {
        const h = y + 0.02 - i * 0.03, d = z - 0.035 + i * 0.008;
        limb([x + 0.035, h, d], [x - 0.035, h, d], 0.014);
      }
      limb([x + 0.035, y + 0.055, z - 0.02], [x + 0.02, y + 0.055, z - 0.08], 0.013);
      limb([x + 0.05, y - 0.04, z + 0.05], [x + 0.14, y - 0.12, z + 0.24], 0.042);
      limb([x + 0.14, y - 0.12, z + 0.24], [x + 0.27, y - 0.22, z + 0.5], 0.062, MATERIALS.armor);
    },
  };
}
