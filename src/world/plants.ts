import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Group, Quaternion, Vector3, type Mesh, type MeshStandardNodeMaterial } from 'three/webgpu';
import { movePlant, organCenter, organsWithin, removeOrgans, turnPlant, type GrownPlant, type PlantOrgan } from '../spider-vendor/plants/core';
import { createPlantField, stemMaterials, type FieldPlant } from '../spider-vendor/plants/render/plant-field';
import { createSplinters } from '../spider-vendor/plants/render/splinters';
import { FALL_GRAVITY, PLANT } from '../shared/config';
import { upAt, Y_AXIS } from '../shared/up';
import type { Crater } from '../terrain/blasts';
import { petrify, type RockColor } from './petrify';
import { createPlantColliders } from './plant-colliders';
import { blastWreck, clearPieces, createWreck, fellWreck, strikeWreck, type LyingPiece, type Wreck } from './plant-damage';
import { boundsOf, fieldPlant, growForms } from './plant-forms';
import { createPlantFruits } from './plant-fruits';
import { createPlantSpace } from './plant-space';
import type { PlantSpot } from './plant-spot';
import { PLANT_SPECIES, PLANT_SPECIES_NAMES, type PlantSpecies } from './plant-species';
import { createGroundCast } from './rays';
import { createPlantDrawing } from './plant-drawing';
import { createPlantFalls } from './plant-falls';
import { firstHit, FRUIT_REACH } from './plant-hit';
import type { Patch, Tree } from './plant-tree';
import { distanceBetween } from '../shared/math';

/** seconds a plant without ground waits, until the crater is in the collision it falls onto */
const UNDERMINED = 0.7;
/** chips of a hit */
const HIT_CHIPS = 6;
/** how far below a falling piece the ground is looked for */
const REACH = 60;
const ORIGIN = new Vector3();

/** whether a crater takes the ground of a plant that stands here */
export const reaches = (position: Vector3, crater: Crater): boolean =>
  distanceBetween(position, crater) < crater.radius + PLANT.room / 2;

interface PlantStrike {
  distance: number;
  point: Vector3;
  isFruit: boolean;
  /** of the fruit that was hit */
  fruitColor?: string;
  /** one shot into the wood or the fruit */
  strike(): void;
}

/**
 * The plants of all patches. Those near the viewer share one plant field, so their number costs no draw calls. A change
 * builds the next field over several frames while the old one stays; meanwhile the changed plant is drawn on its own.
 * Damage is kept for the whole match, so it survives the reloading of patches.
 *
 * Plants live in plant space (plant-space.ts), which `recenter` lays anew.
 */
export function createPlants(
  rapier: typeof RAPIER, world: RAPIER.World, rock: RockColor,
  /** a fruit is heard at `point`; `size` is that of the fruit */
  hear: (sound: 'fruitHit' | 'fruitBurst', point: Vector3, size: number) => void = () => {},
) {
  const root = new Group();
  petrify(stemMaterials(), rock);
  const plantSpace = createPlantSpace();
  const { turn: spaceTurn, back: spaceBack, toWorld, toLocal } = plantSpace;
  const variants = growForms();
  const patches = new Map<string, Patch>();
  const wrecks = new Map<string, Wreck>();

  const from = new Vector3(), down = new Vector3();
  const colliders = createPlantColliders(rapier, world, toWorld, spaceTurn);
  const { isPlant, isNotPlant } = colliders;
  const castGround = createGroundCast(rapier, world, isNotPlant);
  /** what lies below a point of plant space */
  const castDown = (x: number, y: number, z: number) =>
    castGround(toWorld({ x, y, z }, from), down.set(0, -1, 0).applyQuaternion(spaceTurn), REACH);
  /** the ground below a height, plants not counted; `rest` where there is no collision */
  const groundBelow = (x: number, y: number, z: number, rest: number): number => {
    const hit = castDown(x, y, z);
    return hit ? y - hit.timeOfImpact : rest;
  };
  // chips rest where they came down
  const splinters = createSplinters((x, z) => groundBelow(x, floorFrom, z, -Infinity), { gravity: FALL_GRAVITY, color: PLANT.splinterColor });
  let floorFrom = 0;
  root.add(splinters.root);

  const fruits = createPlantFruits(castDown, groundBelow, spaceBack, toWorld, hear);
  root.add(fruits.root);
  const drawing = createPlantDrawing(root, patches);

  /** from now on its damage is kept */
  const remember = (tree: Tree): void => void wrecks.set(tree.spot.id, tree.wreck);

  const solidify = (tree: Tree, isSolid: boolean): void => {
    colliders.remove(tree.colliders);
    tree.colliders = isSolid ? colliders.solidify(tree.wreck, PLANT_SPECIES[tree.spot.species].hasSolidFruits ?? false) : [];
  };

  /** fruits of the standing wood burst */
  const burst = (tree: Tree, organs: readonly PlantOrgan[], along: Vector3): void => {
    const { plant } = tree.wreck;
    if (!plant || organs.length === 0) return;
    fruits.splash(organs, along);
    tree.wreck.plant = removeOrgans(plant, organs);
    remember(tree);
    // no standing on what has burst
    if (PLANT_SPECIES[tree.spot.species].hasSolidFruits) refresh(tree);
    for (const organ of organs) drawing.hideOrgan(tree, organ);
  };

  /** one shot into a fruit, which bursts once it has had enough */
  const shootFruit = (tree: Tree, organ: PlantOrgan, along: Vector3): void => {
    const species: PlantSpecies = PLANT_SPECIES[tree.spot.species];
    if (fruits.shoot(`${tree.spot.id}:${organ.node}`, species.fruitHits ?? 1)) burst(tree, [organ], along);
    else hear('fruitHit', toWorld(organCenter(organ)), organ.size);
  };

  const patchOf = (tree: Tree): Patch | undefined => [...patches.values()].find((patch) => patch.trees.includes(tree));

  /** brings colliders and bounds up to date */
  const refresh = (tree: Tree): void => {
    const patch = patchOf(tree);
    solidify(tree, patch?.isSolid ?? false);
    tree.bounds = boundsOf(tree.wreck);
    if (patch) patch.bounds = null;
  };

  const falls = createPlantFalls(root, splinters, fruits, groundBelow, (tree, lying, mesh, pivot) => {
    drawing.standIn(lying, mesh, pivot);
    refresh(tree);
  });

  /** applies damage to a plant and shows what follows from it */
  const damage = (tree: Tree, push: Vector3, act: (wreck: Wreck) => LyingPiece[]): void => {
    remember(tree);
    const before = tree.wreck.plant;
    const broken = act(tree.wreck);
    // counted hits change nothing to see
    if (broken.length === 0) return;
    if (tree.wreck.plant !== before) {
      drawing.hide(tree);
      const { plant } = tree.wreck;
      if (plant) drawing.standIn(tree, createPlantField([fieldPlant(tree.spot.species, plant)]));
    }
    refresh(tree);
    for (const piece of broken) falls.start(tree, piece, push, piece.isRooted ? UNDERMINED : 0);
  };

  function add(key: string, spots: readonly PlantSpot[], craters: readonly Crater[]): void {
    const trees = spots.flatMap((spot): Tree[] => {
      const foot = toLocal(spot.position);
      let wreck = wrecks.get(spot.id);
      if (!wreck) {
        if (craters.some((crater) => reaches(spot.position, crater))) return [];
        const upright = movePlant(variants[spot.species][spot.variant]!, ORIGIN, spot.turn);
        const lean = new Quaternion().setFromUnitVectors(Y_AXIS, upAt(spot.position, new Vector3()).applyQuaternion(spaceBack));
        wreck = createWreck(turnPlant(upright, ORIGIN, lean, foot));
      }
      return [{ spot, foot, wreck, bounds: boundsOf(wreck), colliders: [] }];
    });
    patches.set(key, { trees, isSolid: false, bounds: null });
    drawing.change();
  }

  const portraits = (): FieldPlant[] =>
    PLANT_SPECIES_NAMES.flatMap((name) => variants[name].map((plant) => fieldPlant(name, plant)));
  // every form once, kept out of sight: what it is drawn with stays built, whichever plants show up later
  const spare = createPlantField(portraits());
  spare.object.visible = false;
  // nothing dissolves in this game; without its mask the GPU can skip what is covered before it shades it
  for (const mesh of spare.object.children as Mesh[]) (mesh.material as MeshStandardNodeMaterial).maskNode = null;
  const seenAt = new Vector3(), seenSun = new Vector3();
  root.add(spare.object);

  return {
    root,
    isPlant,
    isNotPlant,
    /** whether a plant has been damaged, so it no longer looks as it grew */
    isDamaged: (id: string): boolean => wrecks.has(id),
    /** every grown form, upright at the origin: species by species, variant by variant */
    portraits,
    /** no field is being built or waiting to be */
    get isSettled(): boolean {
      return drawing.isSettled;
    },
    add,
    /** from where the plants are seen and where the sun stands, which decides what of them is drawn */
    lookFrom(eye: Vector3, towardsSun: Vector3): void {
      drawing.lookFrom(toLocal(eye, seenAt), seenSun.copy(towardsSun).applyQuaternion(spaceBack));
    },
    /** whether the field on show has this group; until then something else has to stand in for it */
    isDrawn(key: string): boolean {
      const patch = patches.get(key);
      return patch !== undefined && drawing.has(patch);
    },
    /** counts the fields put on show */
    get fieldsShown(): number {
      return drawing.fieldsShown;
    },
    remove(key: string): void {
      const patch = patches.get(key);
      if (!patch) return;
      falls.land(patch.trees);
      for (const tree of patch.trees) solidify(tree, false);
      patches.delete(key);
      drawing.change();
    },
    /** colliders only close to the viewer */
    setSolid(key: string, isSolid: boolean): void {
      const patch = patches.get(key);
      if (!patch || patch.isSolid === isSolid) return;
      patch.isSolid = isSolid;
      for (const tree of patch.trees) solidify(tree, isSolid);
    },
    /** a plant without ground falls, one in reach of a blast breaks; low growth is blown away */
    blast(craters: readonly Crater[]): void {
      const point = new Vector3(), push = new Vector3();
      for (const crater of craters) {
        toLocal(crater, point);
        fruits.clear(point, crater.radius);
        for (const patch of patches.values()) {
          for (const tree of patch.trees) {
            if (tree.bounds.distanceToPoint(point) > crater.radius + FRUIT_REACH) continue;
            push.copy(tree.foot).sub(point).setY(0).normalize();
            const isLoose = reaches(tree.foot, { ...crater, ...point });
            // a shot breaks nothing around its hole
            if (crater.isShot && !isLoose) continue;
            burst(tree, organsWithin(tree.wreck.plant?.organs ?? [], point, crater.radius), push);
            const cleared = clearPieces(tree.wreck, point, crater.radius);
            if (cleared.length > 0) {
              for (const piece of cleared) drawing.hide(piece);
              remember(tree);
              refresh(tree);
            }
            damage(tree, push, (wreck) => {
              if (PLANT_SPECIES[tree.spot.species].isTree) {
                return isLoose ? fellWreck(wreck) : blastWreck(wreck, point, crater.radius, PLANT.rocketHits);
              }
              // no pieces: it is gone
              if (isLoose && wreck.plant) {
                wreck.plant = null;
                drawing.hide(tree);
                refresh(tree);
              }
              return [];
            });
          }
        }
      }
    },
    /** the first wood a shot meets within `length`; lying pieces only take the hit */
    hit(origin: Vector3, direction: Vector3, length: number): PlantStrike | null {
      const way = direction.clone().applyQuaternion(spaceBack);
      const met = firstHit(patches.values(), toLocal(origin), way, length);
      if (!met) return null;
      const { distance, tree } = met;
      const point = toWorld(met.point);
      if (met.organ) {
        const { organ } = met;
        return { distance, point, isFruit: true, fruitColor: organ.color, strike: () => shootFruit(tree, organ, way) };
      }
      const { part, node } = met;
      return {
        distance,
        point,
        isFruit: false,
        strike: () => {
          floorFrom = met.point.y + 1;
          splinters.burst(met.point, way, part.nodes[node]!.baseRadius, HIT_CHIPS);
          if (tree.wreck.plant === part) damage(tree, way, (wreck) => strikeWreck(wreck, node, 1));
        },
      };
    },
    /** lays plant space against the ground at `at`; all patches are dropped and have to be added again */
    recenter(at: Vector3): void {
      for (const key of [...patches.keys()]) this.remove(key);
      // what was damaged keeps its place in the world
      const { move, about } = plantSpace.layAt(at);
      const moved = (plant: GrownPlant): GrownPlant => turnPlant(plant, ORIGIN, about, move);
      for (const wreck of wrecks.values()) {
        if (wreck.plant) wreck.plant = moved(wreck.plant);
        for (const piece of wreck.pieces) piece.plant = moved(piece.plant);
      }
      root.position.copy(at);
      root.quaternion.copy(spaceTurn);
      fruits.reset();
      drawing.clear();
    },
    update(seconds: number): void {
      fruits.quieten(seconds);
      falls.update(seconds);
      splinters.update(seconds);
      fruits.update(seconds);
      drawing.update();
    },
    /** builds what is still to be drawn at once */
    finish(): void {
      do this.update(0);
      while (!drawing.isSettled);
    },
  };
}

export type Plants = ReturnType<typeof createPlants>;
