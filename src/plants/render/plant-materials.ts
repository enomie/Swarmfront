import { Color, DoubleSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type Material } from 'three/webgpu';
import {
  cameraWorldMatrix, diffuseColor, normalView, normalWorld, positionViewDirection, positionWorld, sin, time, uniform, vec3,
} from 'three/tsl';
import type { PlantOrgan } from '../core';
import { createPlantMaterial } from './bark';
import { seeThrough } from './translucent-volume';

/** how much of what lies behind a fruit is hidden */
const FRUIT_OPACITY = 0.8;

/** fruits that shine from within, in slow waves that run through a plant */
function createGlowMaterial(): MeshStandardNodeMaterial {
  const material = new MeshStandardNodeMaterial({ roughness: 0.4, vertexColors: true, transparent: true, opacity: FRUIT_OPACITY });
  const wave = sin(time.mul(1.6).add(positionWorld.y.mul(0.5)).add(positionWorld.x.mul(0.3))).mul(0.5).add(0.5);
  // brightest where the eye looks straight into the fruit
  const core = normalView.dot(positionViewDirection).abs();
  material.emissiveNode = diffuseColor.rgb.mul(wave.mul(0.9).add(0.25)).mul(core.mul(0.7).add(0.3));
  return material;
}

export const organMaterial = (shape: PlantOrgan['shape']): Material =>
  shape === 'orb' || shape === 'squat' ? materials().orb : shape === 'spike' || shape === 'pods' ? materials().glow : materials().organs;

const ORB_COLORS = { lobes: 0xa8956a, gut: 0x857250 };

/** a glossy ball one can look into, like the body of a harvestman, lit in the same slow waves */
function createOrbMaterial(): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({
    roughness: 0.5, clearcoat: 0.9, clearcoatRoughness: 0.1, transparent: true, opacity: FRUIT_OPACITY,
  });
  // a ball looks the same however it is turned, so its normal and the view ray of the world do for its own space
  const { clear, innards } = seeThrough({
    surface: normalWorld, ray: positionViewDirection.negate().transformDirection(cameraWorldMatrix), isBody: true,
    lobeColor: uniform(new Color(ORB_COLORS.lobes)), gutColor: uniform(new Color(ORB_COLORS.gut)),
  });
  material.colorNode = vec3(1).mul(clear).add(innards);
  const wave = sin(time.mul(1.6).add(positionWorld.y.mul(0.5))).mul(0.5).add(0.5);
  const rim = normalView.dot(positionViewDirection).abs().oneMinus().pow(3);
  // in the fruit's own color
  material.emissiveNode = diffuseColor.rgb.mul(clear.mul(wave.mul(0.4).add(0.3)).add(rim.mul(0.3)));
  return material;
}

const createMaterials = () => ({
  balls: createPlantMaterial(),
  segments: createPlantMaterial({ isJointed: true }),
  leaves: new MeshStandardNodeMaterial({ roughness: 0.6, vertexColors: true, side: DoubleSide }),
  organs: new MeshStandardNodeMaterial({ roughness: 0.7, vertexColors: true, side: DoubleSide }),
  glow: createGlowMaterial(),
  orb: createOrbMaterial(),
});
let shared: ReturnType<typeof createMaterials> | null = null;
/** all fields share their materials, so a new field compiles no new shader */
export const materials = () => (shared ??= createMaterials());

/** what the stems of all fields are drawn with, for a host that gives its wood a look of its own */
export function stemMaterials(): MeshStandardNodeMaterial[] {
  const { balls, segments } = materials();
  return [balls, segments];
}
