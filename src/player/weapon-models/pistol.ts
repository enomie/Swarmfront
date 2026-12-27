import { Vector3 } from 'three/webgpu';
import { createParts, MATERIALS, type WeaponModel } from './kit';

export function createPistol(): WeaponModel {
  const { metal, shell, accent, glow, empty } = MATERIALS;
  const { model, magazine, leftHand, into, box, tube, limb, rightArm } = createParts();

  box(0.055, 0.065, 0.25, shell, [0, 0.01, -0.07]); // slide
  box(0.06, 0.035, 0.18, metal, [0, -0.035, -0.06]); // frame
  box(0.058, 0.012, 0.16, accent, [0, 0.012, -0.08]);
  tube(0.017, 0.05, metal, [0, 0.015, -0.21]); // barrel
  box(0.012, 0.018, 0.012, glow, [0, 0.052, -0.17]);
  box(0.03, 0.018, 0.012, metal, [0, 0.052, 0.04]);
  into(magazine);
  box(0.038, 0.13, 0.05, metal, [0, -0.1, 0.035], -0.26);
  box(0.052, 0.022, 0.07, accent, [0, -0.17, 0.054], -0.26);
  const gauge = box(0.006, 0.09, 0.02, glow, [-0.022, -0.11, 0.038], -0.26);
  into(model);
  box(0.05, 0.12, 0.062, metal, [0, -0.085, 0.03], -0.26); // grip
  rightArm([0, -0.09, 0.03]);

  // left hand cupping the grip from below
  into(leftHand);
  limb([-0.055, -0.12, 0.02], [0.01, -0.15, 0.03], 0.03);
  for (let i = 0; i < 3; i++) limb([-0.045, -0.07 - i * 0.03, -0.015], [0.03, -0.075 - i * 0.03, -0.02], 0.015);
  limb([-0.05, -0.045, 0.03], [-0.04, -0.035, -0.05], 0.015); // thumb
  limb([-0.07, -0.14, 0.04], [-0.17, -0.2, 0.16], 0.04);
  limb([-0.17, -0.2, 0.16], [-0.34, -0.3, 0.42], 0.062, MATERIALS.armor);

  return {
    model,
    magazine,
    leftHand,
    tip: new Vector3(0, 0.015, -0.235),
    rest: new Vector3(0.12, -0.15, -0.58),
    grab: new Vector3(0.02, -0.07, 0.04),
    flash: 0.65,
    showCharge: (isFresh) => void (gauge.material = isFresh ? glow : empty),
  };
}
