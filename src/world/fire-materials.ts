import { MeshBasicNodeMaterial, type Node } from 'three/webgpu';
import {
  attribute, dot, float, mix, mx_fractal_noise_float, normalView, positionGeometry, positionLocal, positionViewDirection,
  smoothstep, varying, vec3,
} from 'three/tsl';

/** what each flame hands to its material: progress, seed and pattern size */
const flameLook = attribute<'vec3'>('look', 'vec3');
/** where the flame stands; the vertices are already placed there */
const flameCenter = attribute<'vec3'>('center', 'vec3');

/**
 * Burning gas as noisy shells. The noise swells the surface, picks the temperature per pixel
 * and eats the shell away while it cools down.
 */
export function createFlameMaterial(): MeshBasicNodeMaterial {
  const progress = flameLook.x, seed = flameLook.y;
  // small flames need a coarser pattern, or they turn grainy
  const detail = flameLook.z;
  const noise = (shape: Node<'vec3'>) => {
    // the pattern streams downwards, so the gas seems to roll upwards
    const flow = shape.mul(detail).add(vec3(seed, seed.sub(progress.mul(2.2)), seed));
    const lumps = mx_fractal_noise_float(flow.mul(1.4), 3, 2, 0.5);
    return { lumps, fine: mx_fractal_noise_float(flow.mul(2.8).add(lumps.mul(1.5)), 3, 2, 0.55) };
  };
  const swelling = noise(positionGeometry);
  const stretch = float(1).add(swelling.lumps.abs().mul(0.7)).add(swelling.fine.mul(0.05));
  // per pixel the pattern is read on the swollen shell
  const { lumps, fine } = noise(varying(positionGeometry.mul(stretch)));

  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  material.positionNode = flameCenter.add(positionLocal.sub(flameCenter).mul(stretch));

  const facing = dot(normalView, positionViewDirection).abs();
  const heat = float(0.82).sub(progress.mul(0.95)).add(fine.mul(1.1)).add(lumps.mul(0.45))
    .add(facing.sub(0.6).mul(0.35)).clamp(0, 1);
  // soot, dark red, orange, yellow, white hot; above 1 so it glows after tone mapping
  let color = mix(vec3(0.015, 0.008, 0.006), vec3(0.3, 0.012, 0), smoothstep(0.1, 0.35, heat));
  color = mix(color, vec3(1.5, 0.16, 0), smoothstep(0.32, 0.6, heat));
  color = mix(color, vec3(3.2, 0.95, 0.03), smoothstep(0.62, 0.86, heat));
  color = mix(color, vec3(7, 5, 1.8), smoothstep(0.9, 1, heat));
  material.colorNode = color;

  // holes grow until nothing is left
  const burnt = smoothstep(progress.mul(1.7).sub(1.15), progress.mul(1.7).sub(0.75), fine.add(lumps.mul(0.5)));
  // thin gas: the cooler the more see-through, even the hot core lets the background show
  const density = mix(float(0.2), float(0.7), smoothstep(0.15, 0.8, heat));
  material.opacityNode = burnt.mul(smoothstep(0, 0.7, facing)).mul(density);
  return material;
}

/** A solid ball that turns from white over yellow to red while it lives. */
export function createCoreMaterial(): MeshBasicNodeMaterial {
  const progress = flameLook.x, seed = flameLook.y;
  const noise = (shape: Node<'vec3'>) => mx_fractal_noise_float(shape.mul(2.2).add(vec3(seed, seed.sub(progress), seed)), 3, 2, 0.5);
  const stretch = float(1).add(noise(positionGeometry).mul(0.22));
  const lumps = noise(varying(positionGeometry.mul(stretch)));

  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  material.positionNode = flameCenter.add(positionLocal.sub(flameCenter).mul(stretch));
  // the lumps run a little ahead or behind, so the surface is not one flat color
  const age = progress.add(lumps.mul(0.18)).clamp(0, 1);
  let color = mix(vec3(10, 9.5, 8), vec3(6, 3.4, 0.3), smoothstep(0.08, 0.38, age));
  color = mix(color, vec3(1.8, 0.09, 0), smoothstep(0.42, 0.75, age));
  material.colorNode = color;
  const facing = dot(normalView, positionViewDirection).abs();
  material.opacityNode = smoothstep(0, 0.3, facing).mul(float(1).sub(smoothstep(0.7, 1, progress)));
  return material;
}
