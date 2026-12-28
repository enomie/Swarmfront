import { ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry, Vector3 } from 'three/webgpu';
import { createParts, MATERIALS, type Point, type WeaponModel } from './kit';

/** side profile as [distance forward, height] points, extruded to `width` with soft edges */
function profile(points: [number, number][], width: number, bevel = 0.004): ExtrudeGeometry {
  const shape = new Shape();
  points.forEach(([forward, height], i) => shape[i === 0 ? 'moveTo' : 'lineTo'](forward, height));
  const depth = width - bevel * 2;
  return new ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 })
    .translate(0, 0, -depth / 2)
    .rotateY(Math.PI / 2);
}

export function createPistol(): WeaponModel {
  const { metal, shell, accent, glow, empty, glove, armor } = MATERIALS;
  const { model, magazine, leftHand, into, box, tube, add, limb } = createParts();
  const part = (points: [number, number][], width: number, surface: typeof metal, bevel?: number) =>
    add(profile(points, width, bevel), surface, [0, 0, 0]);
  /** a flattened ball, for palms */
  const pad = (at: Point, [x, y, z]: Point, surface = glove) => add(new SphereGeometry(1, 14, 10), surface, at).scale.set(x, y, z);
  /** joints of a finger, thinner towards the end */
  const finger = (joints: Point[], radius: number): void => {
    for (let i = 1; i < joints.length; i++) limb(joints[i - 1]!, joints[i]!, radius * (1 - (i - 1) * 0.1));
  };

  // slide: long, chamfered towards the muzzle
  part([[-0.06, -0.004], [0.19, -0.004], [0.21, 0.012], [0.21, 0.034], [0.19, 0.046], [-0.045, 0.046], [-0.06, 0.032]], 0.046, shell);
  // frame with rail below the slide
  part([[-0.045, -0.03], [0.02, -0.03], [0.04, -0.04], [0.17, -0.04], [0.19, -0.022], [0.19, -0.005], [-0.055, -0.005]], 0.04, metal);
  // grip, raked backwards
  part([[-0.05, -0.02], [0.018, -0.02], [-0.012, -0.15], [-0.085, -0.15]], 0.044, metal, 0.008);
  for (let i = 0; i < 4; i++) box(0.048, 0.006, 0.05, shell, [0, -0.062 - i * 0.022, 0.024 + i * 0.0055], -0.23);
  // cuts at the rear of the slide, inlay and energy line along its side
  for (let i = 0; i < 4; i++) box(0.049, 0.03, 0.005, metal, [0, 0.022, 0.04 - i * 0.012], -0.35);
  box(0.049, 0.008, 0.085, accent, [0, 0.028, -0.085]);
  box(0.05, 0.004, 0.11, glow, [0, 0.01, -0.09]);
  // muzzle and sights
  tube(0.013, 0.022, metal, [0, 0.019, -0.217]);
  tube(0.008, 0.004, glow, [0, 0.019, -0.229]);
  // front sight: a slim blade on a ramp, with a lit bead
  part([[0.15, 0.046], [0.192, 0.046], [0.184, 0.066], [0.17, 0.066]], 0.005, metal, 0.001);
  add(new SphereGeometry(0.0028, 10, 8), glow, [0, 0.064, -0.169]);
  // rear sight: two swept wings around a notch, each with a lit bead
  for (const side of [-1, 1]) {
    box(0.008, 0.022, 0.016, metal, [side * 0.0125, 0.057, 0.038]);
    box(0.004, 0.012, 0.026, accent, [side * 0.0185, 0.052, 0.034]);
    add(new SphereGeometry(0.0022, 10, 8), glow, [side * 0.0125, 0.064, 0.047]);
  }
  box(0.033, 0.005, 0.016, metal, [0, 0.047, 0.038]);
  // trigger and guard
  add(new TorusGeometry(0.027, 0.0045, 8, 20, Math.PI), metal, [0, -0.04, -0.045]).rotation.set(0, Math.PI / 2, Math.PI);
  box(0.008, 0.026, 0.006, accent, [0, -0.048, -0.038], -0.3);

  into(magazine);
  box(0.028, 0.13, 0.036, metal, [0, -0.095, 0.032], -0.23);
  box(0.05, 0.018, 0.082, accent, [0, -0.162, 0.05]);
  // on the base plate, clear of the grip surface
  const gauge = box(0.004, 0.008, 0.06, glow, [-0.0262, -0.162, 0.05]);
  gauge.userData.isLive = true;
  into(model);

  // right hand: web behind the grip, fingers round its front, thumb along the left side
  pad([0.018, -0.072, 0.062], [0.03, 0.052, 0.03]);
  for (let i = 0; i < 3; i++) {
    const y = -0.07 - i * 0.026, z = -0.012 + i * 0.006;
    finger([[0.032, y, z + 0.045], [0.026, y - 0.002, z], [-0.012, y - 0.004, z - 0.006]], 0.0125);
  }
  finger([[0.028, -0.035, 0.05], [0.028, -0.032, -0.01], [0.012, -0.045, -0.045]], 0.011); // trigger finger
  finger([[0.012, -0.03, 0.062], [-0.028, -0.022, 0.035], [-0.03, -0.018, -0.02]], 0.013);
  limb([0.022, -0.1, 0.075], [0.07, -0.16, 0.17], 0.032, glove);
  limb([0.07, -0.16, 0.17], [0.24, -0.34, 0.44], 0.048, armor);

  // left hand: palm on the left side, fingers over those of the right hand
  into(leftHand);
  pad([-0.034, -0.095, 0.022], [0.019, 0.048, 0.038]);
  for (let i = 0; i < 4; i++) {
    const y = -0.072 - i * 0.022, z = -0.022 + i * 0.006;
    finger([[-0.04, y, z + 0.022], [-0.022, y - 0.004, z - 0.006], [0.022, y - 0.006, z - 0.004]], 0.0115);
  }
  finger([[-0.042, -0.06, 0.04], [-0.033, -0.04, 0], [-0.028, -0.036, -0.045]], 0.012); // thumb
  limb([-0.04, -0.125, 0.045], [-0.1, -0.19, 0.14], 0.031, glove);
  limb([-0.1, -0.19, 0.14], [-0.3, -0.36, 0.4], 0.048, armor);

  return {
    model,
    magazine,
    leftHand,
    tip: new Vector3(0, 0.019, -0.23),
    sight: new Vector3(0, 0.064, 0),
    aimDepth: -0.36,
    rest: new Vector3(0.085, -0.085, -0.52),
    grab: new Vector3(0.03, -0.085, 0.035),
    flash: 0.6,
    showCharge: (isFresh) => void (gauge.material = isFresh ? glow : empty),
  };
}
