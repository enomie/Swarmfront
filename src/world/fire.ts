import { anchor } from '../shared/anchor';
import {
  AdditiveBlending, Color, Group, IcosahedronGeometry, type MeshBasicNodeMaterial, Object3D, Vector3,
} from 'three/webgpu';
import { upAt, Y_AXIS } from '../shared/up';
import { createCoreMaterial, createFlameMaterial } from './fire-materials';
import { FIREBALL_SECONDS, swell } from './fire-timing';
import { createInstanceBatch } from './instance-batch';
import { createSpriteBatch } from './sprite-batch';
import { randomOffset } from './random-offset';

/** billow: the rolling fireball, tongue: a jet of flame shooting out, lick: a small flame left burning,
 *  core: the solid ball of fire in the middle */
type FlameKind = 'billow' | 'tongue' | 'lick' | 'core';

/** how many flames and flashes can burn at once */
const FLAMES = 90;
const FLASHES = 10;

/** brightest channel of a colored flash; more would wash its color out to white */
const TINTED_GLOW = 3;

/** the flash in the color of what was hit */
const flashColorFor = (tint: Color): Color =>
  tint.clone().multiplyScalar(TINTED_GLOW / Math.max(tint.r, tint.g, tint.b, 1e-3));

export function createFire() {
  const root = new Group();
  const geometry = new IcosahedronGeometry(1, 12);
  // for flames too small or too fast to show their shape
  const coarseGeometry = new IcosahedronGeometry(1, 5);
  const material = createFlameMaterial();
  const coreMaterial = createCoreMaterial();
  const createBatch = (of: IcosahedronGeometry, surface: MeshBasicNodeMaterial) => {
    const batch = createInstanceBatch(of, surface, FLAMES, { look: 3, center: 3 });
    root.add(batch.mesh);
    return batch;
  };
  const flameBatches = { fine: createBatch(geometry, material), coarse: createBatch(coarseGeometry, material) };
  const coreBatches = { fine: createBatch(geometry, coreMaterial), coarse: createBatch(coarseGeometry, coreMaterial) };
  // the flames are drawn over the core
  coreBatches.fine.mesh.renderOrder = coreBatches.coarse.mesh.renderOrder = -1;
  const batches = [...Object.values(coreBatches), ...Object.values(flameBatches)];
  const flames = Array.from({ length: FLAMES }, () => ({
    body: new Object3D(), batch: flameBatches.fine, kind: 'billow' as FlameKind, velocity: new Vector3(),
    from: 0, to: 0, age: 1, life: 1, progress: 0, seed: 0, detail: 1,
  }));
  let next = 0;

  const flashBatch = createSpriteBatch(FLASHES, AdditiveBlending);
  root.add(flashBatch.sprite);
  const flashColor = new Color().setRGB(6, 3.6, 1.4);
  const flashes = Array.from({ length: FLASHES }, () => ({ at: new Vector3(), age: 1, size: 1, color: flashColor }));
  let nextFlash = 0;

  const start = (
    kind: FlameKind, at: Vector3, velocity: Vector3, from: number, to: number, life: number, delay = 0,
    isSmall = kind === 'tongue',
  ): void => {
    const flame = flames[next++ % flames.length]!;
    flame.kind = kind;
    flame.batch = (kind === 'core' ? coreBatches : flameBatches)[isSmall ? 'coarse' : 'fine'];
    flame.velocity.copy(velocity);
    flame.from = from;
    flame.to = to;
    flame.age = -delay;
    flame.life = life;
    flame.body.position.copy(at);
    flame.seed = Math.random() * 40;
    flame.progress = 0;
    flame.detail = kind === 'lick' ? 0.4 : 1;
    flame.body.quaternion.identity();
    if (kind === 'tongue' || kind === 'lick') flame.body.quaternion.setFromUnitVectors(Y_AXIS, velocity.clone().normalize());
  };

  /** a flash of light, `off` the surface */
  const flare = (point: Vector3, normal: Vector3, off: number, size: number, color: Color): void => {
    const flash = flashes[nextFlash++ % flashes.length]!;
    flash.at.copy(point).addScaledVector(normal, off);
    flash.age = 0;
    flash.size = size;
    flash.color = color;
  };

  const at = new Vector3(), velocity = new Vector3(), up = new Vector3();
  const random = (): Vector3 => randomOffset(new Vector3()).normalize();

  return {
    root,
    /** `hollow` is the radius of the crater under the explosion, 0 without one */
    explode(point: Vector3, normal: Vector3, hollow: number): void {
      flare(point, normal, 1.5, 1, flashColor);
      at.copy(point).addScaledVector(normal, 1);
      start('core', at, velocity.set(0, 0, 0), 0.6, 2.3, FIREBALL_SECONDS);
      // heart of the flames, then lobes bursting around it, slightly one after another
      at.copy(point).addScaledVector(normal, 0.9);
      start('billow', at, velocity.copy(normal).multiplyScalar(2.2), 0.5, 2.7, FIREBALL_SECONDS);
      for (let i = 0; i < 8; i++) {
        const direction = random().addScaledVector(normal, 0.8).normalize();
        at.copy(point).addScaledVector(normal, 0.6).addScaledVector(direction, 0.8 + Math.random());
        velocity.copy(direction).multiplyScalar(2.5 + Math.random() * 3);
        start('billow', at, velocity, 0.25, 0.9 + Math.random() * 1.1, 0.18 + Math.random() * 0.2, Math.random() * 0.03);
      }
      // jets of flame
      for (let i = 0; i < 11; i++) {
        velocity.copy(random()).addScaledVector(normal, 0.9).normalize().multiplyScalar(14 + Math.random() * 12);
        start('tongue', at.copy(point).addScaledVector(normal, 0.4), velocity, 0.15, 0.35 + Math.random() * 0.35, 0.1 + Math.random() * 0.08);
      }
      // what is left burning on the ground
      for (let i = 0; i < 9; i++) {
        const offset = random();
        offset.addScaledVector(normal, -offset.dot(normal)).multiplyScalar(0.4 + Math.random() * 1.6);
        // down on the wall of the crater, not in the air above it
        const sunk = Math.sqrt(Math.max(0, hollow * hollow - offset.lengthSq()));
        at.copy(point).add(offset).addScaledVector(normal, 0.1 - sunk);
        start('lick', at, velocity.copy(normal).lerp(upAt(point, up), 0.7), 0.1, 0.16 + Math.random() * 0.2, 0.15 + Math.random() * 0.2, 0.08);
      }
    },
    /** the little explosion of a shot */
    burst(point: Vector3, normal: Vector3, power: number, tint?: Color): void {
      flare(point, normal, 0.2, 0.13 * power, tint ? flashColorFor(tint) : flashColor);
      at.copy(point).addScaledVector(normal, 0.1);
      start('core', at, velocity.set(0, 0, 0), 0.08 * power, 0.24 * power, 0.12, 0, true);
      for (let i = 0; i < 3; i++) {
        const direction = random().addScaledVector(normal, 1.2).normalize();
        at.copy(point).addScaledVector(direction, 0.15);
        velocity.copy(direction).multiplyScalar(1 + Math.random() * 1.5);
        start('billow', at, velocity, 0.08, (0.2 + Math.random() * 0.15) * power, 0.14 + Math.random() * 0.1, 0, true);
      }
    },
    update(seconds: number): void {
      for (const flame of flames) {
        const { body, velocity: speed, kind } = flame;
        if (flame.age >= flame.life) continue;
        flame.age += seconds;
        if (flame.age < 0 || flame.age >= flame.life) continue;
        const t = flame.age / flame.life;
        const size = flame.from + (flame.to - flame.from) * swell(t);
        if (kind === 'lick') {
          // flickers in place and dies down
          const height = 2.4 + Math.sin(flame.age * 23 + flame.seed) * 0.8;
          body.scale.set(size, size * height, size).multiplyScalar(1 - t * t);
          flame.seed += seconds * 1.5;
          flame.progress = 0.2 + t * 0.35;
        } else {
          flame.progress = t;
          if (kind === 'core') body.scale.setScalar(size);
          else {
            body.position.addScaledVector(speed, seconds);
            speed.multiplyScalar(Math.exp(-seconds * (kind === 'tongue' ? 7 : 3.5)));
            if (kind === 'billow') {
              speed.addScaledVector(upAt(body.position, up), seconds * 12); // hot gas rises
              body.scale.setScalar(size);
            } else {
              body.scale.set(size, size * (2 + 5 * swell(t)), size);
            }
          }
        }
        const { values } = flame.batch;
        const slot = flame.batch.add(body);
        values.look.setXYZ(slot, flame.progress, flame.seed, flame.detail);
        values.center.setXYZ(slot, body.position.x - anchor.x, body.position.y - anchor.y, body.position.z - anchor.z);
      }
      for (const batch of batches) batch.show();
      for (const flash of flashes) {
        flash.age += seconds;
        const left = 1 - flash.age / 0.14;
        if (left > 0) flashBatch.add(flash.at, (9 + (1 - left) * 8) * flash.size, 0, flash.color, left);
      }
      flashBatch.show();
    },
  };
}
