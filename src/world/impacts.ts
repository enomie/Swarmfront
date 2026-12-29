import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Color, Group, Vector3 } from 'three/webgpu';
import type { Audio } from '../audio/game-audio';
import { BLAST, CHUNK_SIZE, PLANT } from '../shared/config';
import { upAt } from '../shared/up';
import type { BlastLog, Crater } from '../terrain/blasts';
import { sinkIntoDents } from '../terrain/dents';
import { createCraterCover } from './crater-cover';
import { createDecals } from './decals';
import { DUST_BEIGE, DUST_SAND, type Dust } from './dust';
import { createFire } from './fire';
import { createParticles, type ParticleKind } from './particles';
import { surfaceKind } from './surface';

const ROCK_DUST = new Color(0x9a7455);
/** the small cloud where a shot hits, by what was hit */
const WOOD_CLOUD = new Color(PLANT.splinterColor);
const BLOOD_CLOUD = { human: new Color(0x8a0d0d), hostile: new Color(0x4fd12a) };
/** spots of shots remembered at once */
const SPOTS = 32;
const RICOCHETS = ['ricochetHigh1', 'ricochetHigh2', 'ricochetLow1', 'ricochetLow2', 'ricochetBuzz'];

/** What shots and explosions leave behind, depending on sand or rock. */
export function createImpacts(rapier: typeof RAPIER, world: RAPIER.World, dust: Dust, blasts: BlastLog | null, audio: Audio, isBoulder: (collider: RAPIER.Collider) => boolean) {
  const root = new Group();
  const particles = createParticles(rapier, world);
  const sink = (point: Vector3): void => {
    if (!blasts) return;
    sinkIntoDents(point, blasts.forChunk(Math.floor(point.x / CHUNK_SIZE), Math.floor(point.z / CHUNK_SIZE)).dents);
  };
  // fine enough to follow a dent
  const blastCount = (): number => blasts?.all.length ?? 0;
  const holes = createDecals(rapier, world, 80, 8, 14, sink, blastCount);
  const scorches = createDecals(rapier, world, 8, 10, 30, sink, blastCount);
  const fire = createFire();
  const cover = createCraterCover();
  root.add(particles.root, holes.root, scorches.root, fire.root, cover.root);
  const velocity = new Vector3(), at = new Vector3();

  /** throws `count` particles into the half space around `direction` */
  const spray = (
    kind: ParticleKind, from: Vector3, direction: Vector3, count: number, speed: number, scatter: number, size: number, life: number,
  ): void => {
    for (let i = 0; i < count; i++) {
      velocity.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * scatter)
        .add(direction).normalize().multiplyScalar(speed * (0.4 + Math.random() * 0.8));
      at.copy(from).addScaledVector(direction, 0.05);
      particles.emit(kind, at, velocity, size * (0.5 + Math.random()), life * (0.6 + Math.random() * 0.7));
    }
  };
  /** the small cloud just off the surface that was hit */
  const cloud = (point: Vector3, normal: Vector3, power: number, color: Color, opacity: number): void => {
    at.copy(point).addScaledVector(normal, 0.1);
    dust.puff({ at, size: [0.2, 1 * power], life: 0.6, opacity, color });
  };
  /** wood, fruit and bodies: a little explosion and a cloud in their color; `tint` colors the flash too */
  const softHit = (point: Vector3, normal: Vector3, power: number, color: Color, opacity: number, tint?: Color): void => {
    fire.burst(point, normal, power, tint);
    audio.playAt('impactRock', point);
    cloud(point, normal, power, color, opacity);
  };
  /** every hole in the ground is made here: ordered, and hidden by dust until the ground is rebuilt */
  const blast = (point: Vector3, normal: Vector3, radius: number, isShot?: boolean): void => {
    const crater: Crater = { kind: 'crater', x: point.x, y: point.y, z: point.z, radius, ...(isShot && { isShot }) };
    blasts!.add(crater);
    cover.hide(crater, normal);
  };
  /** spots that shots have hit, but not often enough for a hole */
  const spots: { at: Vector3; hits: number }[] = [];
  const centre = new Vector3();
  /** `shots` hits on one spot make a hole */
  const dig = (point: Vector3, normal: Vector3, shots: number): void => {
    if (!blasts) return;
    let spot = spots.find((old) => old.at.distanceTo(point) < BLAST.shotRadius / 2);
    if (!spot) {
      spots.push((spot = { at: point.clone(), hits: 0 }));
      if (spots.length > SPOTS) spots.shift();
    }
    if (++spot.hits < shots) return;
    spots.splice(spots.indexOf(spot), 1);
    blast(centre.copy(point).addScaledVector(normal, -BLAST.shotSink), normal, BLAST.shotRadius, true);
  };
  const bounce = new Vector3(), upward = new Vector3(), up = new Vector3();

  return {
    root,
    /** `power` scales with the weapon, `shots` is how many of its hits make a hole */
    bullet(point: Vector3, normal: Vector3, incoming: Vector3, power: number, target: RAPIER.Collider, shots: number): void {
      // a boulder takes only the mark
      const isHard = isBoulder(target);
      if (!isHard) dig(point, normal, shots);
      const isSand = surfaceKind(normal.dot(upAt(point, up)), isHard) === 'sand';
      fire.burst(point, normal, power);
      audio.playAt(isSand ? 'impactSand' : 'impactRock', point);
      // only rock throws a bullet off, and not every time
      if (!isSand && Math.random() < 0.25) {
        const take = RICOCHETS[Math.floor(Math.random() * RICOCHETS.length)]!;
        audio.playAt(take, point, { volume: 0.6 });
      }
      if (isSand) {
        upward.copy(up).multiplyScalar(1.6).add(normal).normalize();
        spray('grain', point, upward, Math.round(18 * power), 6 * power, 0.45, 0.04, 0.8);
        at.copy(point).addScaledVector(normal, 0.1);
        velocity.copy(upward).multiplyScalar(3.5 * power);
        dust.puff({ at, velocity, size: [0.25, 1.1 * power], life: 0.6, opacity: 0.85, color: DUST_SAND });
        spray('chip', point, normal, Math.round(5 * power), 5, 0.7, 0.04, 2);
        holes.add(point, normal, BLAST.markRadius * 2, 0x6a4a2c, 0.55);
        return;
      }
      // sparks fly off where the bullet would bounce
      bounce.copy(incoming).reflect(normal).add(normal).normalize();
      spray('spark', point, bounce, Math.round(14 * power), 14, 0.7, 1, 0.3);
      spray('chip', point, normal, Math.round(9 * power), 6, 0.8, 0.045, 2.5);
      cloud(point, normal, power, DUST_BEIGE, 0.4);
      holes.add(point, normal, BLAST.markRadius * 2, 0x140c07, 0.8);
    },
    /** a shot into the wood of a plant; its splinters are the plant's own */
    wood(point: Vector3, normal: Vector3, power: number): void {
      softHit(point, normal, power, WOOD_CLOUD, 0.4);
    },
    /** a shot into a fruit, whose `color` the cloud takes; its juice is the plant's own */
    fruit(point: Vector3, normal: Vector3, power: number, color: Color): void {
      softHit(point, normal, power, color, 0.4, color);
    },
    /** a shot into a body; nothing in the game can be shot like that yet */
    blood(point: Vector3, normal: Vector3, power: number, body: keyof typeof BLOOD_CLOUD): void {
      softHit(point, normal, power, BLOOD_CLOUD[body], 0.5, BLOOD_CLOUD[body]);
    },
    /** `target` is null for a rocket that burst in the air */
    explosion(point: Vector3, normal: Vector3, target: RAPIER.Collider | 'wood' | null): void {
      const isHit = target !== null;
      const isOnWood = target === 'wood';
      const isOnBoulder = target !== null && target !== 'wood' && isBoulder(target);
      const isSand = surfaceKind(normal.dot(upAt(point, up)), isOnBoulder || isOnWood) === 'sand';
      const ground = isSand ? DUST_SAND : ROCK_DUST;
      // without a blast log the ground stays whole
      const radius = isHit && blasts ? BLAST.craterRadius : 0;
      if (isHit && blasts) blast(point, normal, radius);
      fire.explode(point, normal, radius);
      if (!audio.playAt('rocketExplosion', point)) audio.playAt('rocketExplosionQuick', point);
      // only a little dust, the flames are the show
      for (let i = 0; i < 5; i++) {
        velocity.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).projectOnPlane(up).normalize().multiplyScalar(6).addScaledVector(normal, 1);
        dust.puff({ at: point, velocity, size: [0.5, 2.2], life: 0.9, opacity: 0.3, color: ground });
      }
      // embers
      spray('spark', point, normal, 40, 22, 1, 1.5, 0.55);
      spray('chip', point, normal, 34, 11, 0.8, 0.13, 6);
      if (isSand) spray('grain', point, normal, 20, 12, 0.7, 0.06, 1.3);
      // a rocket that burst in the air leaves no soot
      // the boulder is blown away, so its soot falls onto the ground below, not along the face that was hit
      // soot would hang in the air once the wood is gone
      if (isHit && !isOnWood) scorches.add(point, isOnBoulder ? upward.copy(up) : normal, 6.7, 0x170f0a, 0.85);
    },
    /** settles what lies around new craters and where the boulders they took have been */
    reshape(craters: Crater[], gone: readonly { position: Vector3; reach: number }[]): void {
      for (const { position, reach } of gone) {
        holes.loosen(position, reach * 1.3);
        scorches.loosen(position, reach * 1.3);
        particles.wake(position, reach * 1.3);
      }
      for (const crater of craters) {
        cover.reveal(crater);
        const reach = crater.radius + BLAST.craterRoughness;
        holes.reshape(crater, reach);
        scorches.reshape(crater, reach);
        particles.wake(crater, reach);
      }
    },
    update(seconds: number): void {
      particles.update(seconds);
      fire.update(seconds);
      cover.update(seconds);
      holes.update(seconds);
      scorches.update(seconds);
    },
  };
}

export type Impacts = ReturnType<typeof createImpacts>;
