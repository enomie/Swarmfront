import { Vector3 } from 'three/webgpu';
import { createParts, MATERIALS, type WeaponModel } from './kit';

export function createRifle(): WeaponModel {
  const { metal, shell, accent, glow, empty } = MATERIALS;
  const { model, magazine, leftHand, into, box, tube, limb, rightArm } = createParts();

  box(0.075, 0.11, 0.36, shell, [0, 0, -0.02]); // receiver
  box(0.08, 0.035, 0.3, metal, [0, 0.07, -0.05]); // top rail
  box(0.082, 0.018, 0.2, accent, [0, 0.022, -0.04]);
  box(0.065, 0.085, 0.24, metal, [0, -0.005, -0.31]); // handguard
  for (let i = 0; i < 4; i++) box(0.07, 0.012, 0.022, glow, [0, 0.012, -0.23 - i * 0.05]);
  tube(0.018, 0.22, metal, [0, 0.012, -0.53]); // barrel
  tube(0.029, 0.08, shell, [0, 0.012, -0.64]); // muzzle
  tube(0.022, 0.11, metal, [0, 0.112, -0.05]); // sight
  box(0.022, 0.022, 0.004, glow, [0, 0.112, 0.008]);
  into(magazine);
  box(0.058, 0.2, 0.1, metal, [0, -0.14, -0.1], 0.22);
  box(0.062, 0.03, 0.105, accent, [0, -0.235, -0.121], 0.22);
  // charge strip on the side the eye sees
  const gauge = box(0.006, 0.13, 0.03, glow, [-0.031, -0.14, -0.1], 0.22);
  into(model);
  box(0.05, 0.14, 0.06, metal, [0, -0.11, 0.1], -0.3); // grip
  box(0.07, 0.12, 0.2, shell, [0, -0.02, 0.26]); // stock
  rightArm([0, -0.11, 0.1]);

  // left hand under the handguard, the fingers on the side the eye sees
  into(leftHand);
  limb([-0.055, -0.07, -0.31], [0.015, -0.07, -0.31], 0.034);
  for (let i = 0; i < 4; i++) {
    const z = -0.375 + i * 0.037;
    limb([-0.052, -0.062, z], [-0.05, 0.022, z], 0.016);
    limb([-0.05, 0.022, z], [-0.022, 0.046, z], 0.015);
  }
  limb([0.04, -0.055, -0.28], [0.046, 0.01, -0.32], 0.016); // thumb
  limb([-0.065, -0.085, -0.29], [-0.17, -0.15, -0.11], 0.04);
  limb([-0.17, -0.15, -0.11], [-0.36, -0.28, 0.18], 0.062, MATERIALS.armor);

  return {
    model,
    magazine,
    leftHand,
    tip: new Vector3(0, 0.012, -0.69),
    sight: new Vector3(0, 0.112, 0),
    aimDepth: -0.55,
    rest: new Vector3(0.2, -0.2, -0.68),
    grab: new Vector3(0, -0.11, 0.19),
    flash: 1,
    showCharge: (isFresh) => void (gauge.material = isFresh ? glow : empty),
  };
}
