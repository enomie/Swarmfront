import {
  CircleGeometry, CylinderGeometry, DoubleSide, MeshBasicNodeMaterial, TorusGeometry, Vector3,
} from 'three/webgpu';
import { createParts, MATERIALS, type WeaponModel } from './kit';

/** middle of the scope above the barrel line */
const SCOPE_HEIGHT = 0.13;

export function createRifle(): WeaponModel {
  const { metal, shell, accent, glow, empty } = MATERIALS;
  const { model, magazine, leftHand, into, box, tube, add, limb, rightArm } = createParts();

  box(0.075, 0.11, 0.36, shell, [0, 0, -0.02]); // receiver
  box(0.08, 0.035, 0.3, metal, [0, 0.07, -0.05]); // top rail
  box(0.082, 0.018, 0.2, accent, [0, 0.022, -0.04]);
  box(0.065, 0.085, 0.24, metal, [0, -0.005, -0.31]); // handguard
  for (let i = 0; i < 4; i++) box(0.07, 0.012, 0.022, glow, [0, 0.012, -0.23 - i * 0.05]);
  tube(0.018, 0.22, metal, [0, 0.012, -0.53]); // barrel
  tube(0.029, 0.08, shell, [0, 0.012, -0.64]); // muzzle
  // the scope: the same octagon the hud shows while aiming (scope-frame.svg)
  const ring = (radius: number, thickness: number, surface: typeof metal, z: number): void => {
    add(new TorusGeometry(radius, thickness, 4, 8), surface, [0, SCOPE_HEIGHT, z]).rotation.z = Math.PI / 8;
  };
  const R = 0.031;
  const length = 0.14;
  // open at both ends, and seen from inside through them
  const casing = shell.clone();
  casing.side = DoubleSide;
  const body = new CylinderGeometry(R * 1.04, R * 1.04, length, 8, 1, true).rotateY(Math.PI / 8);
  add(body, casing, [0, SCOPE_HEIGHT, -length / 2], Math.PI / 2);
  // flat turquoise panes at both ends, the same in any light
  const glass = new MeshBasicNodeMaterial({ color: 0x4fdce8, transparent: true, opacity: 0.35, depthWrite: false, side: DoubleSide });
  for (const z of [-0.004, -length + 0.004]) add(new CircleGeometry(R * 1.02, 8, Math.PI / 8), glass, [0, SCOPE_HEIGHT, z]);
  ring(R * 1.1, R * 0.11, metal, 0);
  ring(R * 1.01, R * 0.03, glow, 0.005);
  ring(R * 1.12, R * 0.13, metal, -length);
  for (const side of [-1, 1]) {
    box(0.006, 0.014, 0.06, accent, [side * R * 1.14, SCOPE_HEIGHT, -0.05]); // side tabs
    box(0.002, 0.003, 0.046, glow, [side * (R * 1.14 + 0.0035), SCOPE_HEIGHT, -0.05]);
    box(0.005, 0.008, 0.04, metal, [side * R * 0.42, SCOPE_HEIGHT + R * 1.13, -0.025]); // top rails
  }
  // mount: a base on the rail, two short necks and clamps round the tube; nothing reaches inside
  box(0.036, 0.006, 0.12, metal, [0, 0.09, -length / 2]);
  for (const z of [-0.03, -0.11]) {
    box(0.018, 0.007, 0.018, metal, [0, 0.095, z]);
    ring(R * 1.13, R * 0.07, metal, z);
  }
  box(0.012, 0.004, 0.006, glow, [0, SCOPE_HEIGHT + R * 1.1, 0.003]);
  into(magazine);
  box(0.058, 0.2, 0.1, metal, [0, -0.14, -0.1], 0.22);
  box(0.062, 0.03, 0.105, accent, [0, -0.235, -0.121], 0.22);
  // charge strip on the side the eye sees
  const gauge = box(0.006, 0.13, 0.03, glow, [-0.031, -0.14, -0.1], 0.22);
  into(model);
  box(0.05, 0.14, 0.06, metal, [0, -0.11, 0.1], -0.3); // grip
  box(0.07, 0.12, 0.2, shell, [0, -0.02, 0.26]); // stock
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
    sight: new Vector3(0, SCOPE_HEIGHT, 0),
    aimDepth: -0.3,
    rest: new Vector3(0.2, -0.2, -0.68),
    grab: new Vector3(0, -0.11, 0.19),
    flash: 1,
    showCharge: (isFresh) => void (gauge.material = isFresh ? glow : empty),
  };
}
