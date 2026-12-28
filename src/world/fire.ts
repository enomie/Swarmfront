import {
  AdditiveBlending, Group, IcosahedronGeometry, Mesh, MeshBasicNodeMaterial, Sprite, SpriteNodeMaterial, Vector3,
} from 'three/webgpu';
import {
  dot, float, materialOpacity, mix, mx_fractal_noise_float, normalView, positionLocal, positionViewDirection,
  smoothstep, texture, uniform, vec3,
} from 'three/tsl';
import { BEDROCK_HEIGHT, MIN_Y } from '../shared/config';
import { isWorldRound, upAt } from '../shared/up';
import { dustTexture } from './dust-texture';
import { FIREBALL_SECONDS, swell } from './fire-timing';

/** billow: the rolling fireball, tongue: a jet of flame shooting out, lick: a small flame left burning,
 *  core: the solid ball of fire in the middle */
type FlameKind = 'billow' | 'tongue' | 'lick' | 'core';

const UP = new Vector3(0, 1, 0);

/**
 * Burning gas as noisy shells. The noise swells the surface, picks the temperature per pixel
 * and eats the shell away while it cools down.
 */
function createFlameMaterial(): MeshBasicNodeMaterial {
  const progress = uniform(0).onObjectUpdate(({ object }) => object!.userData.progress as number);
  const seed = uniform(0).onObjectUpdate(({ object }) => object!.userData.seed as number);
  // small flames need a coarser pattern, or they turn grainy
  const detail = uniform(1).onObjectUpdate(({ object }) => object!.userData.detail as number);
  // the pattern streams downwards, so the gas seems to roll upwards
  const flow = positionLocal.mul(detail).add(vec3(seed, seed.sub(progress.mul(2.2)), seed));
  const lumps = mx_fractal_noise_float(flow.mul(1.4), 3, 2, 0.5);
  const fine = mx_fractal_noise_float(flow.mul(2.8).add(lumps.mul(1.5)), 3, 2, 0.55);

  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  material.positionNode = positionLocal.mul(float(1).add(lumps.abs().mul(0.7)).add(fine.mul(0.05)));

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
function createCoreMaterial(): MeshBasicNodeMaterial {
  const progress = uniform(0).onObjectUpdate(({ object }) => object!.userData.progress as number);
  const seed = uniform(0).onObjectUpdate(({ object }) => object!.userData.seed as number);
  const lumps = mx_fractal_noise_float(positionLocal.mul(2.2).add(vec3(seed, seed.sub(progress), seed)), 3, 2, 0.5);

  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  material.positionNode = positionLocal.mul(float(1).add(lumps.mul(0.22)));
  // the lumps run a little ahead or behind, so the surface is not one flat color
  const age = progress.add(lumps.mul(0.18)).clamp(0, 1);
  let color = mix(vec3(10, 9.5, 8), vec3(6, 3.4, 0.3), smoothstep(0.08, 0.38, age));
  color = mix(color, vec3(1.8, 0.09, 0), smoothstep(0.42, 0.75, age));
  material.colorNode = color;
  const facing = dot(normalView, positionViewDirection).abs();
  material.opacityNode = smoothstep(0, 0.3, facing).mul(float(1).sub(smoothstep(0.7, 1, progress)));
  return material;
}

export function createFire() {
  const root = new Group();
  const geometry = new IcosahedronGeometry(1, 12);
  // for flames too small or too fast to show their shape
  const coarseGeometry = new IcosahedronGeometry(1, 5);
  const material = createFlameMaterial();
  const coreMaterial = createCoreMaterial();
  const flames = Array.from({ length: 90 }, () => {
    const mesh = new Mesh(geometry, material);
    mesh.visible = false;
    mesh.frustumCulled = false;
    root.add(mesh);
    return { mesh, kind: 'billow' as FlameKind, velocity: new Vector3(), from: 0, to: 0, age: 0, life: 1 };
  });
  let next = 0;

  const flashes = Array.from({ length: 10 }, () => {
    const flashMaterial = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
    flashMaterial.opacityNode = texture(dustTexture).a.mul(materialOpacity);
    flashMaterial.color.setRGB(6, 3.6, 1.4);
    const sprite = new Sprite(flashMaterial);
    sprite.visible = false;
    root.add(sprite);
    return { sprite, material: flashMaterial, age: 0, size: 1 };
  });
  let nextFlash = 0;

  const start = (
    kind: FlameKind, at: Vector3, velocity: Vector3, from: number, to: number, life: number, delay = 0,
    isSmall = kind === 'tongue',
  ): void => {
    const flame = flames[next++ % flames.length]!;
    flame.kind = kind;
    flame.mesh.geometry = isSmall ? coarseGeometry : geometry;
    flame.mesh.material = kind === 'core' ? coreMaterial : material;
    // the flames are drawn over the core
    flame.mesh.renderOrder = kind === 'core' ? -1 : 0;
    flame.velocity.copy(velocity);
    flame.from = from;
    flame.to = to;
    flame.age = -delay;
    flame.life = life;
    flame.mesh.position.copy(at);
    flame.mesh.userData.seed = Math.random() * 40;
    flame.mesh.userData.progress = 0;
    flame.mesh.userData.detail = kind === 'lick' ? 0.4 : 1;
    flame.mesh.quaternion.identity();
    if (kind === 'tongue' || kind === 'lick') flame.mesh.quaternion.setFromUnitVectors(UP, velocity.clone().normalize());
    flame.mesh.visible = false;
  };

  const at = new Vector3(), velocity = new Vector3(), up = new Vector3();
  const random = (): Vector3 => new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();

  return {
    root,
    /** `hollow` is the radius of the crater under the explosion, 0 without one */
    explode(point: Vector3, normal: Vector3, hollow: number): void {
      const flash = flashes[nextFlash++ % flashes.length]!;
      flash.sprite.position.copy(point).addScaledVector(normal, 1.5);
      flash.age = 0;
      flash.size = 1;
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
        // a crater of the flat ground never goes below the bedrock
        if (hollow > 0 && !isWorldRound()) at.y = Math.max(at.y, MIN_Y + BEDROCK_HEIGHT);
        start('lick', at, velocity.copy(normal).lerp(upAt(point, up), 0.7), 0.1, 0.16 + Math.random() * 0.2, 0.15 + Math.random() * 0.2, 0.08);
      }
    },
    /** the little explosion of a shot */
    burst(point: Vector3, normal: Vector3, power: number): void {
      const flash = flashes[nextFlash++ % flashes.length]!;
      flash.sprite.position.copy(point).addScaledVector(normal, 0.2);
      flash.age = 0;
      flash.size = 0.13 * power;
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
        const { mesh, velocity: speed, kind } = flame;
        if (flame.age >= flame.life) continue;
        flame.age += seconds;
        mesh.visible = flame.age >= 0 && flame.age < flame.life;
        if (!mesh.visible) continue;
        const t = flame.age / flame.life;
        const size = flame.from + (flame.to - flame.from) * swell(t);
        if (kind === 'lick') {
          // flickers in place and dies down
          const height = 2.4 + Math.sin(flame.age * 23 + mesh.userData.seed) * 0.8;
          mesh.scale.set(size, size * height, size).multiplyScalar(1 - t * t);
          mesh.userData.seed += seconds * 1.5;
          mesh.userData.progress = 0.2 + t * 0.35;
          continue;
        }
        mesh.userData.progress = t;
        if (kind === 'core') {
          mesh.scale.setScalar(size);
          continue;
        }
        mesh.position.addScaledVector(speed, seconds);
        speed.multiplyScalar(Math.exp(-seconds * (kind === 'tongue' ? 7 : 3.5)));
        if (kind === 'billow') {
          speed.addScaledVector(upAt(mesh.position, up), seconds * 12); // hot gas rises
          mesh.scale.setScalar(size);
        } else {
          mesh.scale.set(size, size * (2 + 5 * swell(t)), size);
        }
      }
      for (const flash of flashes) {
        flash.age += seconds;
        const left = 1 - flash.age / 0.14;
        flash.sprite.visible = left > 0;
        if (left <= 0) continue;
        flash.sprite.scale.setScalar((9 + (1 - left) * 8) * flash.size);
        flash.material.opacity = left;
      }
    },
  };
}
