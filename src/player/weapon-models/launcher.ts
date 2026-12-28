import { Vector3 } from 'three/webgpu';
import { createParts, MATERIALS, type WeaponModel } from './kit';
import { WEAPONS } from '../../shared/config';

export function createLauncher(): WeaponModel {
  const { metal, shell, accent, glow, empty, olive } = MATERIALS;
  const { model, magazine, leftHand, into, box, tube, limb, rightArm } = createParts();

  tube(0.075, 0.72, olive, [0, 0.02, -0.02]); // launch tube
  tube(0.088, 0.07, metal, [0, 0.02, -0.36]); // front ring
  tube(0.092, 0.09, shell, [0, 0.02, 0.34]); // rear ring
  tube(0.078, 0.03, accent, [0, 0.02, -0.22]);
  // open frame sight on a bracket, to see the target through
  box(0.03, 0.02, 0.08, metal, [-0.09, 0.075, -0.08]);
  box(0.012, 0.05, 0.012, metal, [-0.1, 0.1, -0.08]);
  box(0.09, 0.008, 0.012, metal, [-0.1, 0.125, -0.08]);
  box(0.09, 0.008, 0.012, metal, [-0.1, 0.195, -0.08]);
  for (const side of [-1, 1]) box(0.008, 0.07, 0.012, metal, [-0.1 + side * 0.041, 0.16, -0.08]);
  box(0.05, 0.004, 0.004, glow, [-0.1, 0.13, -0.073]);
  box(0.05, 0.13, 0.06, metal, [0, -0.11, 0.12], -0.25); // grip
  box(0.045, 0.1, 0.05, metal, [0, -0.09, -0.18]); // front grip
  into(magazine);
  box(0.11, 0.12, 0.17, metal, [0, -0.115, -0.04]);
  box(0.116, 0.022, 0.176, accent, [0, -0.17, -0.04]);
  // one light per rocket on the side the eye sees, red when spent
  const lights = Array.from({ length: WEAPONS.launcher.roundsPerMagazine }, (_, i) => box(0.006, 0.055, 0.018, glow, [-0.058, -0.11, -0.1 + i * 0.03]));
  for (const light of lights) light.userData.isLive = true;
  into(model);
  rightArm([0, -0.11, 0.12]);

  into(leftHand);
  limb([-0.05, -0.09, -0.16], [0.01, -0.09, -0.15], 0.034);
  for (let i = 0; i < 3; i++) limb([-0.045, -0.065 - i * 0.03, -0.215], [0.035, -0.065 - i * 0.03, -0.215], 0.015);
  limb([-0.06, -0.11, -0.14], [-0.18, -0.18, 0], 0.04);
  limb([-0.18, -0.18, 0], [-0.38, -0.3, 0.26], 0.062, MATERIALS.armor);
  // upper arm: the elbow comes into view while the magazine is changed
  limb([-0.38, -0.3, 0.26], [-0.6, -0.75, 0.75], 0.07, MATERIALS.armor);

  return {
    model,
    magazine,
    leftHand,
    tip: new Vector3(0, 0.02, -0.4),
    sight: new Vector3(-0.1, 0.16, 0),
    aimDepth: -0.8,
    rest: new Vector3(0.24, -0.2, -0.75),
    grab: new Vector3(0, -0.08, 0.13),
    flash: 0,
    showCharge: (isFresh, loaded) => {
      lights.forEach((light, i) => (light.material = isFresh && i < loaded ? glow : empty));
    },
  };
}
