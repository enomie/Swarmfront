import { anchor } from '../shared/anchor';
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicNodeMaterial, Vector3,
} from 'three/webgpu';
import { attribute, smoothstep, texture, uniform, uv, vec2 } from 'three/tsl';
import { WIND } from '../shared/config';
import { dustTexture } from './dust-texture';
import { sandLight, windDirection } from './wind';
import { clamp } from '../shared/math';

const SAND = new Color(0xe2c08c);
const { count: COUNT, nodes: NODES, spacing: SPACING } = WIND.ribbon;

/** The ground below a point, along `up`; false if there is none near. */
export type GroundBelow = (from: Vector3, up: Vector3, out: Vector3) => boolean;

interface Ribbon {
  /** where its head is, and the places it came along, newest first, each lifted off the ground */
  head: Vector3;
  nodes: Vector3[];
  length: number;
  /** meters since the newest node */
  since: number;
  travelled: number;
  height: number;
  width: number;
  pace: number;
  phase: number;
}

/**
 * Ribbons of sand creeping over the ground on the wind: each head asks for the ground as it goes and the rest follows
 * the same way, so they bend over slopes and crests. All are one mesh.
 */
export function createSandRibbons(groundBelow: GroundBelow) {
  const positions = new BufferAttribute(new Float32Array(COUNT * NODES * 2 * 3), 3).setUsage(DynamicDrawUsage);
  const alphas = new BufferAttribute(new Float32Array(COUNT * NODES * 2), 1).setUsage(DynamicDrawUsage);
  const uvs = new BufferAttribute(new Float32Array(COUNT * NODES * 2 * 2), 2).setUsage(DynamicDrawUsage);
  const indices: number[] = [];
  for (let r = 0; r < COUNT; r++) {
    for (let i = 0; i < NODES - 1; i++) {
      const a = (r * NODES + i) * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', positions).setAttribute('alpha', alphas).setAttribute('uv', uvs);
  geometry.setIndex(indices);

  const strength = uniform(0), light = uniform(1);
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  material.colorNode = uniform(SAND).mul(light);
  // torn into strands along its way, soft at both rims
  const grain = texture(dustTexture, uv().mul(vec2(1, 0.45))).r;
  const rim = uv().y.sub(0.5).abs().mul(2).oneMinus();
  material.opacityNode = smoothstep(0.3, 0.8, grain).mul(rim).mul(attribute<'float'>('alpha', 'float')).mul(strength);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;

  const ribbons: Ribbon[] = Array.from({ length: COUNT }, () => ({
    head: new Vector3(), nodes: Array.from({ length: NODES + 1 }, () => new Vector3()),
    length: 0, since: 0, travelled: 0, height: 0, width: 0, pace: 1, phase: 0,
  }));
  const wind = new Vector3(), side = new Vector3(), ground = new Vector3(), above = new Vector3();
  const at = new Vector3(), next = new Vector3(), along = new Vector3(), across = new Vector3();

  /** a new place around the eye, more of them where the wind comes from */
  function start(ribbon: Ribbon, eye: Vector3, up: Vector3): void {
    windDirection(up, wind);
    side.crossVectors(wind, up);
    const angle = Math.random() * Math.PI * 2, far = Math.sqrt(Math.random()) * WIND.ribbon.range;
    ribbon.head.copy(eye)
      .addScaledVector(wind, Math.cos(angle) * far - WIND.ribbon.range * 0.3)
      .addScaledVector(side, Math.sin(angle) * far);
    ribbon.length = 0;
    ribbon.since = 0;
    ribbon.travelled = Math.random() * 50;
    // most hug the ground
    ribbon.height = 0.08 + Math.random() ** 2 * WIND.ribbon.height;
    ribbon.width = WIND.ribbon.width * (0.4 + Math.random());
    ribbon.pace = 0.6 + Math.random() * 0.6;
    ribbon.phase = Math.random() * Math.PI * 2;
  }

  /** follows the ground one node further; false where there is none */
  function grow(ribbon: Ribbon, up: Vector3): boolean {
    above.copy(ribbon.head).addScaledVector(up, WIND.ribbon.reach);
    if (!groundBelow(above, up, ground)) return false;
    // the head stays near the ground, so that the next look starts from a fair height
    ribbon.head.copy(ground).addScaledVector(up, ribbon.height);
    const newest = ribbon.nodes.pop()!;
    side.crossVectors(windDirection(up, wind), up);
    newest.copy(ribbon.head).addScaledVector(side, Math.sin(ribbon.travelled * 0.45 + ribbon.phase) * 0.35);
    ribbon.nodes.unshift(newest);
    ribbon.length = Math.min(NODES + 1, ribbon.length + 1);
    return true;
  }

  function draw(ribbon: Ribbon, r: number, eye: Vector3, up: Vector3): void {
    // drawn between the nodes, so that it glides instead of jumping from one to the next
    const share = ribbon.since / SPACING, shown = ribbon.length - 1;
    for (let i = 0; i < NODES; i++) {
      const n = Math.max(0, Math.min(i, shown - 1));
      at.lerpVectors(ribbon.nodes[n + 1]!, ribbon.nodes[n]!, share);
      // the direction turns as gradually as the place moves
      along.subVectors(ribbon.nodes[n]!, ribbon.nodes[n + 1]!);
      next.subVectors(ribbon.nodes[Math.max(0, n - 1)]!, ribbon.nodes[n]!);
      if (n > 0) along.lerp(next, share);
      // lying flat, so that it does not turn with the viewer
      across.crossVectors(up, along).normalize();
      // pointed at both ends
      const taper = i < shown ? Math.sin((Math.PI * (i + 0.5)) / shown) : 0;
      const half = (ribbon.width * taper) / 2;
      const near = clamp((at.distanceTo(eye) - 1.5) / 4, 0, 1);
      const far = clamp((WIND.ribbon.range * 1.3 - at.distanceTo(eye)) / 10, 0, 1);
      // the strands travel with the ribbon
      const u = ribbon.phase - i * SPACING * 0.12;
      const grown = Math.min(1, (ribbon.length - 2 + share) / (NODES - 1));
      for (let edge = 0; edge < 2; edge++) {
        const v = (r * NODES + i) * 2 + edge, to = edge ? half : -half;
        const { x, y, z } = mesh.position;
        positions.setXYZ(v, at.x - x + across.x * to, at.y - y + across.y * to, at.z - z + across.z * to);
        alphas.setX(v, taper * near * far * Math.max(0, grown));
        uvs.setXY(v, u, edge);
      }
    }
  }

  return {
    mesh,
    update(seconds: number, eye: Vector3, up: Vector3, speed: number, opacity: number, daylight: number): void {
      mesh.position.copy(anchor);
      strength.value = opacity;
      light.value = sandLight(daylight);
      for (let r = 0; r < COUNT; r++) {
        const ribbon = ribbons[r]!;
        const isAway = ribbon.pace === 1 || ribbon.head.distanceTo(eye) > WIND.ribbon.range * 1.4;
        if (isAway) start(ribbon, eye, up);
        const step = speed * ribbon.pace * seconds;
        ribbon.since += step;
        while (ribbon.since >= SPACING) {
          ribbon.since -= SPACING;
          ribbon.travelled += SPACING;
          ribbon.head.addScaledVector(windDirection(up, wind), SPACING);
          if (!grow(ribbon, up)) {
            start(ribbon, eye, up);
            break;
          }
        }
        draw(ribbon, r, eye, up);
      }
      positions.needsUpdate = alphas.needsUpdate = uvs.needsUpdate = true;
    },
  };
}
