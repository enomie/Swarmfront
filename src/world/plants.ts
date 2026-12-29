import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { Box3, Color, Group, Line3, Matrix4, Quaternion, Sphere, Vector3 } from 'three/webgpu';
import {
  createFall, growPlant, hitOrgan, hitPlant, movePlant, organCenter, organsWithin, placeLeaves, placeOrgans, removeOrgans,
  turnPlant, type Fall, type GrownPlant, type PlantOrgan,
} from '../spider-vendor/plants/core';
import { createJuice } from '../spider-vendor/plants/render/juice';
import { createPlantField, plantFieldSteps, stemMaterials, type FieldPlant, type PlantMesh } from '../spider-vendor/plants/render/plant-field';
import { createSplinters } from '../spider-vendor/plants/render/splinters';
import { FALL_GRAVITY, PLANT, TICK_SECONDS } from '../shared/config';
import { upAt } from '../shared/up';
import type { Crater } from '../terrain/blasts';
import { petrify, type RockColor } from './petrify';
import { createPlantColliders } from './plant-colliders';
import { blastWreck, clearPieces, createWreck, fellWreck, strikeWreck, woodOf, type LyingPiece, type Wreck } from './plant-damage';
import type { PlantSpot } from './plant-spot';
import { PLANT_SPECIES, PLANT_SPECIES_NAMES, type PlantSpeciesName, type PlantSpecies } from './plant-species';
import { aimRay } from './rays';

/** how much wider than grown the wood can be hit */
const MARGIN = 0.03;
/** chips of a hit, and of a break */
const CHIPS = { hit: 6, break: 20 };
/** seconds a plant without ground waits, until the crater is in the collision it falls onto */
const UNDERMINED = 0.7;
/** how far below a falling piece the ground is looked for */
const REACH = 60;
/** how far a fruit can hang beyond the wood */
const FRUIT_REACH = 1;

/** growing costs far more than copying, so a few forms of each species are grown once */
function growVariants(name: PlantSpeciesName): GrownPlant[] {
  const { definition, scale } = PLANT_SPECIES[name];
  const mount = { point: new Vector3(), up: new Vector3(0, 1, 0), scale };
  return Array.from({ length: PLANT.variants }, (_, i) => {
    const seed = i + 1;
    const nodes = growPlant(definition, seed, mount);
    return { nodes, leaves: placeLeaves(nodes, definition, seed), organs: placeOrgans(nodes, definition, seed) };
  });
}

const ORIGIN = new Vector3(), UP = new Vector3(0, 1, 0);

/** whether a crater takes the ground of a plant that stands here */
export const reaches = (position: Vector3, crater: Crater): boolean =>
  Math.hypot(position.x - crater.x, position.y - crater.y, position.z - crater.z) < crater.radius + PLANT.room / 2;

/** a plant of a chunk */
interface Tree {
  spot: PlantSpot;
  /** of its foot, in plant space */
  foot: Vector3;
  wreck: Wreck;
  /** around all its wood, for quick misses */
  bounds: Sphere;
  colliders: RAPIER.Collider[];
}

interface Patch {
  x: number;
  z: number;
  trees: Tree[];
  isSolid: boolean;
  /** around all its trees, for quick misses; worked out when first asked for after a change */
  bounds: Sphere | null;
}

interface Falling {
  tree: Tree;
  piece: LyingPiece;
  fall: Fall;
  pivot: Group;
  mesh: PlantMesh;
  /** seconds until it starts to move */
  wait: number;
}

export interface PlantStrike {
  distance: number;
  point: Vector3;
  isFruit: boolean;
  /** of the fruit that was hit */
  fruitColor?: string;
  /** one shot into the wood or the fruit */
  strike(): void;
}

/**
 * The plants of all chunks. Those near the viewer share one plant field, so their number costs no draw calls. A change
 * builds the next field over several frames while the old one stays; meanwhile the changed plant is drawn on its own.
 * Damage is kept for the whole match, so it survives the reloading of chunks.
 *
 * Plants grow, break and fall with +y as up, in plant space. On flat ground that is the world itself; on a planet it
 * is laid against the ground around the viewer and laid anew after a long way (`recenter`).
 */
export function createPlants(rapier: typeof RAPIER, world: RAPIER.World, rock: RockColor) {
  const root = new Group();
  petrify(stemMaterials(), rock);
  /** from plant space to the world, and back */
  const space = new Matrix4(), inverse = new Matrix4(), spaceTurn = new Quaternion(), spaceBack = new Quaternion();
  const toWorld = (point: { x: number; y: number; z: number }, out = new Vector3()): Vector3 => out.copy(point).applyMatrix4(space);
  const toLocal = (point: { x: number; y: number; z: number }, out = new Vector3()): Vector3 => out.copy(point).applyMatrix4(inverse);
  const variants = Object.fromEntries(PLANT_SPECIES_NAMES.map((name) => [name, growVariants(name)])) as
    Record<PlantSpeciesName, GrownPlant[]>;
  const patches = new Map<string, Patch>();
  const wrecks = new Map<string, Wreck>();

  let drawn: PlantMesh | null = null;
  /** the groups the drawn field and the one being built have */
  let drawnPatches = new Set<Patch>(), buildingPatches = new Set<Patch>();
  let fieldsShown = 0;
  /** what each plant of the drawn field and of the one being built stands for */
  let drawnKeys: object[] = [], buildingKeys: object[] = [];
  let building: ReturnType<typeof plantFieldSteps> | null = null;
  let builds = 0;
  let isDirty = false;
  let drawnX = 0, drawnZ = 0;
  /** changed since the drawn field was begun: not to be shown by it, until the build of this number */
  const hidden = new Map<object, number>();
  /** plants drawn on their own until a field that has them is shown */
  let standIns: { owner: object; mesh: PlantMesh; object: Group; until: number }[] = [];
  let falling: Falling[] = [];

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const from = new Vector3(), down = new Vector3();
  /** the ray downwards from a point of plant space */
  const downFrom = (x: number, y: number, z: number): RAPIER.Ray =>
    aimRay(ray, toWorld({ x, y, z }, from), down.set(0, -1, 0).applyQuaternion(spaceTurn));
  const colliders = createPlantColliders(rapier, world, toWorld, spaceTurn);
  const { isPlant, isNotPlant } = colliders;
  /** the ground below a height, plants not counted; `rest` where there is no collision */
  const groundBelow = (x: number, y: number, z: number, rest: number): number => {
    const hit = world.castRay(
      downFrom(x, y, z), REACH, true, rapier.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, isNotPlant,
    );
    return hit ? y - hit.timeOfImpact : rest;
  };
  // chips rest where they came down
  const splinters = createSplinters((x, z) => groundBelow(x, floorFrom, z, -Infinity), { gravity: FALL_GRAVITY, color: PLANT.splinterColor });
  let floorFrom = 0;
  root.add(splinters.root);

  const juice = createJuice((x, y, z) => {
    const hit = world.castRayAndGetNormal(
      downFrom(x, y + 0.2, z), REACH, true, rapier.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, isNotPlant,
    );
    return hit && { height: y + 0.2 - hit.timeOfImpact, normal: new Vector3(hit.normal.x, hit.normal.y, hit.normal.z).applyQuaternion(spaceBack) };
  }, { gravity: FALL_GRAVITY });
  root.add(juice.root);
  /** fruits burst since the drawn field was begun, hidden again in the field of this build */
  let burstOrgans: { key: object; organ: PlantOrgan; until: number }[] = [];
  const burstAt = new Vector3(), juiceColor = new Color();
  /** shots the fruits have taken, by tree and node, so they count on when a chunk comes back */
  const fruitShots = new Map<string, number>();

  const splash = (organs: readonly PlantOrgan[], along?: Vector3): void => {
    const drops = Math.max(1, Math.floor(juice.capacity / Math.max(1, organs.length)));
    for (const organ of organs) {
      const { size, color } = organ;
      const position = organCenter(organ);
      // a fruit lying on the ground may reach into it; its juice starts above
      const floor = groundBelow(position.x, position.y + 2, position.z, -Infinity);
      burstAt.copy(position).setY(Math.max(position.y, floor + size / 2));
      juice.burst(burstAt, size, juiceColor.set(color), along, drops);
    }
  };

  const fieldPlant = (species: PlantSpeciesName, { nodes, leaves, organs }: GrownPlant): FieldPlant => {
    const { definition: { settings, shape } } = PLANT_SPECIES[species];
    return {
      nodes, organs: organs ?? [], bark: shape.bark,
      foliage: { leaves, shape: settings.leafShape, droop: settings.leafDroop },
    };
  };

  const solidify = (tree: Tree, isSolid: boolean): void => {
    colliders.remove(tree.colliders);
    tree.colliders = isSolid ? colliders.solidify(tree.wreck, PLANT_SPECIES[tree.spot.species].hasSolidFruits ?? false) : [];
  };

  const boundsOf = (wreck: Wreck): Sphere => {
    const box = new Box3();
    for (const { nodes } of woodOf(wreck)) {
      for (const node of nodes) box.expandByPoint(node.position);
    }
    return box.getBoundingSphere(new Sphere());
  };

  const dropStandIns = (test: (standIn: (typeof standIns)[number]) => boolean): void => {
    standIns = standIns.filter((standIn) => {
      if (!test(standIn)) return true;
      standIn.object.removeFromParent();
      standIn.mesh.dispose();
      return false;
    });
  };

  const hide = (key: object): void => {
    hidden.set(key, builds + 1);
    const at = drawnKeys.indexOf(key);
    if (at >= 0) drawn?.hide(at);
    dropStandIns((standIn) => standIn.owner === key);
    isDirty = true;
  };

  /** fruits of the standing wood burst */
  const burst = (tree: Tree, organs: readonly PlantOrgan[], along: Vector3): void => {
    const { plant } = tree.wreck;
    if (!plant || organs.length === 0) return;
    splash(organs, along);
    tree.wreck.plant = removeOrgans(plant, organs);
    wrecks.set(tree.spot.id, tree.wreck);
    // no standing on what has burst
    if (PLANT_SPECIES[tree.spot.species].hasSolidFruits) refresh(tree);
    for (const organ of organs) {
      drawn?.hideOrgan(drawnKeys.indexOf(tree), organ);
      for (const standIn of standIns) if (standIn.owner === tree) standIn.mesh.hideOrgan(0, organ);
      burstOrgans.push({ key: tree, organ, until: builds + 1 });
    }
  };

  /** one shot into a fruit, which bursts once it has had enough */
  const shootFruit = (tree: Tree, organ: PlantOrgan, along: Vector3): void => {
    const key = `${tree.spot.id}:${organ.node}`;
    const shots = (fruitShots.get(key) ?? 0) + 1;
    fruitShots.set(key, shots);
    const species: PlantSpecies = PLANT_SPECIES[tree.spot.species];
    if (shots >= (species.fruitHits ?? 1)) burst(tree, [organ], along);
  };

  const addStandIn = (owner: object, mesh: PlantMesh, object: Group = mesh.object): void => {
    root.add(object);
    standIns.push({ owner, mesh, object, until: builds + 1 });
    isDirty = true;
  };

  const patchOf = (tree: Tree): Patch | undefined => [...patches.values()].find((patch) => patch.trees.includes(tree));

  /** brings colliders and bounds up to date */
  const refresh = (tree: Tree): void => {
    const patch = patchOf(tree);
    solidify(tree, patch?.isSolid ?? false);
    tree.bounds = boundsOf(tree.wreck);
    if (patch) patch.bounds = null;
  };

  const corner = new Vector3();
  const around = (trees: readonly Tree[]): Sphere => {
    const box = new Box3();
    for (const { bounds: { center, radius } } of trees) {
      // a tree with no wood left has an empty sphere
      if (radius < 0) continue;
      box.expandByPoint(corner.copy(center).addScalar(radius));
      box.expandByPoint(corner.copy(center).addScalar(-radius));
    }
    return box.getBoundingSphere(new Sphere());
  };

  /** the piece has landed: from here on it is part of the wreck */
  const lay = ({ tree, piece, fall, pivot, mesh }: Falling): void => {
    // its fruits burst as it comes down
    const turned = turnPlant(piece.plant, fall.about, fall.turn, fall.position);
    splash(turned.organs ?? []);
    for (const organ of piece.plant.organs ?? []) mesh.hideOrgan(0, organ);
    const lying = { plant: removeOrgans(turned, turned.organs ?? []), isRooted: piece.isRooted };
    tree.wreck.pieces.push(lying);
    addStandIn(lying, mesh, pivot);
    refresh(tree);
  };

  const pose = ({ pivot, fall }: Falling): void => {
    pivot.position.copy(fall.position);
    pivot.quaternion.copy(fall.turn);
  };

  /** brings a piece to rest at once, without showing the way there */
  const land = (piece: Falling): void => {
    for (let step = 0; step < 600 && !piece.fall.isResting; step++) piece.fall.update(TICK_SECONDS);
    pose(piece);
    lay(piece);
  };

  const startFall = (tree: Tree, piece: LyingPiece, push: Vector3, wait: number): void => {
    const { nodes } = piece.plant;
    splinters.burst(nodes[0]!.position, push, nodes[0]!.radius, CHIPS.break);
    if (nodes.length < PLANT.pieceNodes) {
      splash(piece.plant.organs ?? [], push);
      return;
    }
    const top = nodes[0]!.position.y + 1;
    const fall = createFall(nodes, {
      groundAt: (x, z) => groundBelow(x, top, z, tree.foot.y),
      push, gravity: FALL_GRAVITY,
      // only the heavy wood carries it, or it would stand on its branches as on stilts
      minRadius: Math.max(PLANT.solidRadius, nodes[0]!.radius * PLANT.bearing),
    });
    const mesh = createPlantField([fieldPlant(tree.spot.species, piece.plant)]);
    const pivot = new Group();
    pivot.position.copy(fall.about);
    mesh.object.position.copy(fall.about).negate();
    pivot.add(mesh.object);
    const next = { tree, piece, fall, pivot, mesh, wait };
    if (falling.length < PLANT.falling) {
      root.add(pivot);
      falling.push(next);
      return;
    }
    land(next);
  };

  /** applies damage to a plant and shows what follows from it */
  const damage = (tree: Tree, push: Vector3, act: (wreck: Wreck) => LyingPiece[]): void => {
    wrecks.set(tree.spot.id, tree.wreck);
    const before = tree.wreck.plant;
    const broken = act(tree.wreck);
    // counted hits change nothing to see
    if (broken.length === 0) return;
    if (tree.wreck.plant !== before) {
      hide(tree);
      const { plant } = tree.wreck;
      if (plant) addStandIn(tree, createPlantField([fieldPlant(tree.spot.species, plant)]));
    }
    refresh(tree);
    for (const piece of broken) startFall(tree, piece, push, piece.isRooted ? UNDERMINED : 0);
  };

  const show = (next: PlantMesh | null, keys: object[], shownPatches: Set<Patch>): void => {
    drawnPatches = shownPatches;
    fieldsShown++;
    drawn?.object.removeFromParent();
    drawn?.dispose();
    drawn = next;
    drawnKeys = keys;
    for (const [key, until] of hidden) {
      if (until <= builds) hidden.delete(key);
      else if (keys.includes(key)) next?.hide(keys.indexOf(key));
    }
    burstOrgans = burstOrgans.filter(({ until }) => until > builds);
    for (const { key, organ } of burstOrgans) next?.hideOrgan(keys.indexOf(key), organ);
    dropStandIns((standIn) => standIn.until <= builds);
    if (next) root.add(next.object);
  };

  const rebuild = (centerX: number, centerZ: number): void => {
    isDirty = false;
    drawnX = centerX;
    drawnZ = centerZ;
    builds++;
    const list: FieldPlant[] = [];
    buildingKeys = [];
    buildingPatches = new Set(patches.values());
    for (const { x, z, trees } of patches.values()) {
      if (Math.max(Math.abs(x - centerX), Math.abs(z - centerZ)) > PLANT.range) continue;
      for (const tree of trees) {
        const { plant, pieces } = tree.wreck;
        if (plant) {
          list.push(fieldPlant(tree.spot.species, plant));
          buildingKeys.push(tree);
        }
        for (const piece of pieces) {
          list.push(fieldPlant(tree.spot.species, piece.plant));
          buildingKeys.push(piece);
        }
      }
    }
    if (list.length === 0) show(null, [], buildingPatches);
    else building = plantFieldSteps(list);
  };

  const axis = new Line3(), onAxis = new Vector3(), end = new Vector3();

  /** `x` and `z` are those of a chunk; only flat ground is drawn by their distance */
  function add(key: string, x: number, z: number, spots: readonly PlantSpot[], craters: readonly Crater[]): void {
    const trees = spots.flatMap((spot): Tree[] => {
      const foot = toLocal(spot.position);
      let wreck = wrecks.get(spot.id);
      if (!wreck) {
        if (craters.some((crater) => reaches(spot.position, crater))) return [];
        const upright = movePlant(variants[spot.species][spot.variant]!, ORIGIN, spot.turn);
        const lean = new Quaternion().setFromUnitVectors(UP, upAt(spot.position, new Vector3()).applyQuaternion(spaceBack));
        wreck = createWreck(turnPlant(upright, ORIGIN, lean, foot));
      }
      return [{ spot, foot, wreck, bounds: boundsOf(wreck), colliders: [] }];
    });
    patches.set(key, { x, z, trees, isSolid: false, bounds: null });
    isDirty = true;
  }

  const portraits = (): FieldPlant[] =>
    PLANT_SPECIES_NAMES.flatMap((name) => variants[name].map((plant) => fieldPlant(name, plant)));
  // every form once, kept out of sight: what it is drawn with stays built, whichever plants show up later
  const spare = createPlantField(portraits());
  spare.object.visible = false;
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
      return !building && !isDirty;
    },
    add,
    /** whether the field on show has this group; until then something else has to stand in for it */
    isDrawn(key: string): boolean {
      const patch = patches.get(key);
      return patch !== undefined && drawnPatches.has(patch);
    },
    /** counts the fields put on show */
    get fieldsShown(): number {
      return fieldsShown;
    },
    remove(key: string): void {
      const patch = patches.get(key);
      if (!patch) return;
      // what is still falling lands at once
      for (const one of falling.filter(({ tree }) => patch.trees.includes(tree))) {
        falling = falling.filter((other) => other !== one);
        land(one);
      }
      for (const tree of patch.trees) solidify(tree, false);
      patches.delete(key);
      isDirty = true;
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
        juice.clear(point, crater.radius);
        for (const patch of patches.values()) {
          for (const tree of patch.trees) {
            if (tree.bounds.distanceToPoint(point) > crater.radius + FRUIT_REACH) continue;
            push.copy(tree.foot).sub(point).setY(0).normalize();
            const isLoose = reaches(tree.foot, { ...crater, ...point });
            // a shot breaks nothing around its hole
            if (crater.isShot && !isLoose) continue;
            burst(tree, organsWithin(tree.wreck.plant?.organs ?? [], point, crater.radius), push);
            for (const piece of clearPieces(tree.wreck, point, crater.radius)) {
              hide(piece);
              wrecks.set(tree.spot.id, tree.wreck);
              refresh(tree);
            }
            damage(tree, push, (wreck) => {
              if (PLANT_SPECIES[tree.spot.species].isTree) {
                return isLoose ? fellWreck(wreck) : blastWreck(wreck, point, crater.radius, PLANT.rocketHits);
              }
              // no pieces: it is gone
              if (isLoose && wreck.plant) {
                wreck.plant = null;
                hide(tree);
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
      let best: PlantStrike | null = null;
      const way = direction.clone().applyQuaternion(spaceBack);
      const start = toLocal(origin);
      axis.set(start, end.copy(start).addScaledVector(way, length));
      for (const patch of patches.values()) {
        const group = (patch.bounds ??= around(patch.trees));
        if (group.radius < 0 || axis.closestPointToPoint(group.center, true, onAxis).distanceTo(group.center) > group.radius + FRUIT_REACH) continue;
        for (const tree of patch.trees) {
          const { center, radius } = tree.bounds;
          if (axis.closestPointToPoint(center, true, onAxis).distanceTo(center) > radius + FRUIT_REACH) continue;
          const { plant } = tree.wreck;
          const fruit = plant && hitOrgan(plant.organs ?? [], start, way, MARGIN);
          if (fruit && fruit.distance <= length && (!best || fruit.distance < best.distance)) {
            best = { distance: fruit.distance, point: toWorld(fruit.point), isFruit: true, fruitColor: fruit.organ.color, strike: () => shootFruit(tree, fruit.organ, way) };
          }
          for (const part of woodOf(tree.wreck)) {
            const hit = hitPlant(part.nodes, start, way, MARGIN);
            if (!hit || hit.distance > length || (best && hit.distance >= best.distance)) continue;
            best = {
              distance: hit.distance,
              point: toWorld(hit.point),
              isFruit: false,
              strike: () => {
                const thickness = part.nodes[hit.node]!.baseRadius;
                floorFrom = hit.point.y + 1;
                splinters.burst(hit.point, way, thickness, CHIPS.hit);
                if (tree.wreck.plant === part) damage(tree, way, (wreck) => strikeWreck(wreck, hit.node, 1));
              },
            };
          }
        }
      }
      return best;
    },
    /** lays plant space against the ground at `at`; all patches are dropped and have to be added again */
    recenter(at: Vector3): void {
      for (const key of [...patches.keys()]) this.remove(key);
      const turn = new Quaternion().setFromUnitVectors(UP, upAt(at, new Vector3()));
      const next = new Matrix4().compose(at, turn, new Vector3(1, 1, 1));
      // what was damaged keeps its place in the world
      const shift = new Matrix4().copy(next).invert().multiply(space);
      const move = new Vector3(), about = new Quaternion();
      shift.decompose(move, about, new Vector3());
      const moved = (plant: GrownPlant): GrownPlant => turnPlant(plant, ORIGIN, about, move);
      for (const wreck of wrecks.values()) {
        if (wreck.plant) wreck.plant = moved(wreck.plant);
        for (const piece of wreck.pieces) piece.plant = moved(piece.plant);
      }
      space.copy(next);
      inverse.copy(next).invert();
      spaceTurn.copy(turn);
      spaceBack.copy(turn).invert();
      root.position.copy(at);
      root.quaternion.copy(turn);
      dropStandIns(() => true);
      juice.clear(ORIGIN, Infinity);
      fruitShots.clear();
      building = null;
      hidden.clear();
      burstOrgans = [];
      show(null, [], new Set());
    },
    update(centerX: number, centerZ: number, seconds: number): void {
      for (const one of falling) {
        one.wait -= seconds;
        if (one.wait > 0) continue;
        if (one.fall.update(seconds)) {
          falling = falling.filter((other) => other !== one);
          lay(one);
        }
        pose(one);
      }
      splinters.update(seconds);
      juice.update(seconds);
      if (!building && (isDirty || centerX !== drawnX || centerZ !== drawnZ)) rebuild(centerX, centerZ);
      const step = building?.next();
      if (!step?.done) return;
      building = null;
      show(step.value, buildingKeys, buildingPatches);
    },
    /** builds what is still to be drawn at once */
    finish(centerX: number, centerZ: number): void {
      do this.update(centerX, centerZ, 0);
      while (building);
    },
  };
}

export type Plants = ReturnType<typeof createPlants>;
