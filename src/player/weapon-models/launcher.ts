import { ConeGeometry, CylinderGeometry, Vector3 } from 'three/webgpu';
import { createParts, MATERIALS, type WeaponModel } from './kit';

export function createLauncher(): WeaponModel {
  const { metal, shell, accent, glow, olive } = MATERIALS;
  const { model, magazine, leftHand, into, box, tube, add, limb, rightArm } = createParts();

  tube(0.075, 0.72, olive, [0, 0.02, -0.02]); // launch tube
  tube(0.088, 0.07, metal, [0, 0.02, -0.36]); // front ring
  tube(0.092, 0.09, shell, [0, 0.02, 0.34]); // rear ring
  tube(0.078, 0.03, accent, [0, 0.02, -0.22]);
  box(0.05, 0.07, 0.14, metal, [-0.09, 0.09, -0.08]); // sight box
  box(0.035, 0.035, 0.005, glow, [-0.09, 0.095, -0.008]);
  box(0.05, 0.13, 0.06, metal, [0, -0.11, 0.12], -0.25); // grip
  box(0.045, 0.1, 0.05, metal, [0, -0.09, -0.18]); // front grip
  // the rocket head sticking out of the tube is what gets replaced
  into(magazine);
  add(new CylinderGeometry(0.055, 0.055, 0.12, 14), shell, [0, 0.02, -0.43], Math.PI / 2);
  add(new ConeGeometry(0.062, 0.14, 14), accent, [0, 0.02, -0.56], -Math.PI / 2);
  into(model);
  rightArm([0, -0.11, 0.12]);

  into(leftHand);
  limb([-0.05, -0.09, -0.16], [0.01, -0.09, -0.15], 0.034);
  for (let i = 0; i < 3; i++) limb([-0.045, -0.065 - i * 0.03, -0.215], [0.035, -0.065 - i * 0.03, -0.215], 0.015);
  limb([-0.06, -0.11, -0.14], [-0.18, -0.18, 0], 0.04);
  limb([-0.18, -0.18, 0], [-0.38, -0.3, 0.26], 0.062, MATERIALS.armor);
  // upper arm: the elbow comes into view while the hand reaches to the muzzle
  limb([-0.38, -0.3, 0.26], [-0.6, -0.75, 0.75], 0.07, MATERIALS.armor);

  return {
    model,
    magazine,
    leftHand,
    tip: new Vector3(0, 0.02, -0.4),
    rest: new Vector3(0.24, -0.2, -0.75),
    grab: new Vector3(0, 0.07, -0.34),
    flash: 0,
    // no rocket to see in an empty tube or an empty hand
    showCharge: (isFresh, loaded) => void (magazine.visible = isFresh && loaded > 0),
  };
}
