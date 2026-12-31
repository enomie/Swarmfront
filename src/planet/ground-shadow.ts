import {
  BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicNodeMaterial, Sphere, Vector3, type Camera, type Object3D,
} from 'three/webgpu';
import { SLICE_MS } from '../shared/config';
import { distanceTo, type Block } from './blocks';
import { PLANET_RADIUS, type Position } from './density';
import { createLookAgain } from './look-again';

/** the layer of what only casts shadows */
const SHADOW_LAYER = 1;
/**
 * What can throw a shadow into the sun's shadow map lies in a tube around the line from the viewer to the sun: this
 * wide, and this far towards the sun and away from it, in meters. With a margin for what changes before the next build.
 */
const WIDE = 125, TOWARDS = 200, AWAY = 130;
/** how far off the viewer blocks are looked at */
const REACH = 240;
/** how far the viewer goes before the blocks are gathered again */
const LOOK_AGAIN = 16;
/** and how far the sun turns, as the cosine of the angle */
const TURN_AGAIN = Math.cos(Math.PI / 90);
/** more new blocks than this are not cast on their own but joined with all others */
const FRESH_LIMIT = 32;

/** room kept free in the buffers, so a slightly larger join fits into them as well */
const SPARE = 1.3;

/** where the indices of a block lie in the joined ones */
type Stretch = [start: number, count: number];

/** one geometry that is written anew again and again */
interface Buffers {
  geometry: BufferGeometry;
  positions: Float32Array;
  indices: Uint32Array;
}

function createBuffers(corners: number, indexCount: number): Buffers {
  const positions = new Float32Array(Math.ceil(corners * SPARE) * 3);
  const indices = new Uint32Array(Math.ceil((indexCount / 3) * SPARE) * 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  // never culled, so there is no need to work one out over all the room
  geometry.boundingSphere = new Sphere(new Vector3(), PLANET_RADIUS * 2);
  return { geometry, positions, indices };
}

/**
 * Writes those triangles of the members that lie in the tube into one geometry, one member per `step`.
 * The buffers of `old` are used again if all fits into them.
 */
function createJoin(members: readonly Mesh[], viewer: Position, sun: Vector3, old: Buffers | null) {
  const sources = members.map((mesh) => mesh.geometry);
  const corners = sources.reduce((sum, one) => sum + one.getAttribute('position').count, 0);
  const indexCount = sources.reduce((sum, one) => sum + one.getIndex()!.count, 0);
  let buffers = old;
  if (!buffers || buffers.positions.length < corners * 3 || buffers.indices.length < indexCount) {
    old?.geometry.dispose();
    buffers = createBuffers(corners, indexCount);
  }
  const { geometry, positions, indices } = buffers;
  // the vertices count from the viewer at the time of the join, where the caster will stand
  const base = new Vector3(...viewer);
  const offset = new Vector3();
  const sx = sun.x, sy = sun.y, sz = sun.z;
  const isInTube = (at: number): boolean => {
    const x = positions[at * 3]!, y = positions[at * 3 + 1]!, z = positions[at * 3 + 2]!;
    const along = x * sx + y * sy + z * sz;
    return along <= TOWARDS && along >= -AWAY && x * x + y * y + z * z - along * along <= WIDE * WIDE;
  };
  const stretches = new Map<Mesh, Stretch>();
  let next = 0, vertex = 0, kept = 0;

  return {
    base,
    buffers,
    stretches,
    get isDone(): boolean {
      return next === members.length;
    },
    step(): void {
      const source = sources[next]!;
      offset.copy(members[next]!.position).sub(base);
      const corners = source.getAttribute('position').array;
      for (let at = 0; at < corners.length; at++) positions[vertex * 3 + at] = corners[at]! + offset.getComponent(at % 3);
      const index = source.getIndex()!.array;
      const start = kept;
      for (let read = 0; read < index.length; read += 3) {
        // one corner speaks for the triangle, the tube is wide enough for that
        const first = index[read]! + vertex;
        if (!isInTube(first)) continue;
        indices[kept++] = first;
        indices[kept++] = index[read + 1]! + vertex;
        indices[kept++] = index[read + 2]! + vertex;
      }
      stretches.set(members[next]!, [start, kept - start]);
      vertex += source.getAttribute('position').count;
      next++;
    },
    /** hands what was written to the drawing */
    finish(): void {
      geometry.setDrawRange(0, kept);
      const position = geometry.getAttribute('position') as BufferAttribute;
      const index = geometry.index!;
      position.clearUpdateRanges();
      position.addUpdateRange(0, vertex * 3);
      position.needsUpdate = true;
      index.clearUpdateRanges();
      index.addUpdateRange(0, kept);
      index.needsUpdate = true;
    },
  };
}

/**
 * The shadow of the ground: meshes of all blocks near the viewer that only the sun's shadow map draws, so the ground
 * casts with few draw calls. The blocks themselves cast none. Shot holes and prints are too shallow to be missed in it.
 * All are joined into one mesh. A block that is replaced, as by a crater, is only taken out of it and cast by a second,
 * small one, so a blast does not join all ground anew. Joining all anew is spread over several frames into buffers
 * that are not drawn, while the old shadow stays.
 */
export function createGroundShadow(terrain: Object3D) {
  const material = new MeshBasicNodeMaterial();
  const createCaster = (): Mesh => {
    const caster = new Mesh(new BufferGeometry(), material);
    caster.layers.set(SHADOW_LAYER);
    caster.castShadow = true;
    caster.frustumCulled = false;
    caster.visible = false;
    return caster;
  };
  const base = createCaster(), fresh = createCaster();
  let joined = new Map<Mesh, Stretch>();
  /** the join of all that is under way */
  let pending: ReturnType<typeof createJoin> | null = null;
  let shownBase: Buffers | null = null, spareBase: Buffers | null = null, freshBuffers: Buffers | null = null;

  const moved = createLookAgain(null, LOOK_AGAIN);
  const changed = createLookAgain(terrain, Infinity);
  const lookedAt = new Vector3();

  const show = (caster: Mesh, join: ReturnType<typeof createJoin>): void => {
    join.finish();
    caster.position.copy(join.base);
    caster.geometry = join.buffers.geometry;
    caster.visible = join.stretches.size > 0;
  };

  const near = (viewer: Position): Mesh[] =>
    (terrain.children as Mesh[]).filter((mesh) => distanceTo(mesh.userData.block as Block, viewer) <= REACH);

  const joinAll = (viewer: Position, towardsSun: Vector3): void => {
    lookedAt.copy(towardsSun);
    pending = createJoin(near(viewer), viewer, lookedAt, spareBase);
    spareBase = pending.buffers;
  };

  /** goes on with the join of all, for a share of the frame */
  const advance = (): void => {
    if (!pending) return;
    const until = performance.now() + SLICE_MS.shadow;
    while (!pending.isDone && performance.now() < until) pending.step();
    if (!pending.isDone) return;
    show(base, pending);
    joined = pending.stretches;
    spareBase = shownBase;
    shownBase = pending.buffers;
    pending = null;
    fresh.visible = false;
    // the ground may have changed while it was joined
    changed.markStale();
  };

  /** takes the blocks that are gone out of the joined mesh, by leaving their triangles without area */
  const takeOut = (present: ReadonlySet<Mesh>): void => {
    for (const [mesh, [start, count]] of joined) {
      if (present.has(mesh)) continue;
      joined.delete(mesh);
      if (count === 0) continue;
      const index = base.geometry.index!;
      (index.array as Uint32Array).fill(0, start, start + count);
      index.addUpdateRange(start, count);
      index.needsUpdate = true;
    }
  };

  return {
    root: new Group().add(base, fresh),
    /** all has been joined once, and no join is under way */
    get isComplete(): boolean {
      return shownBase !== null && !pending;
    },
    /** lets the camera of a shadow map see the shadow casters */
    seenBy(camera: Camera): void {
      camera.layers.enable(SHADOW_LAYER);
    },
    update(viewer: Position, towardsSun: Vector3): void {
      if (!pending && moved.isDue(viewer, lookedAt.dot(towardsSun) < TURN_AGAIN)) joinAll(viewer, towardsSun);
      advance();
      if (!changed.isDue(viewer)) return;
      const present = near(viewer);
      const added = present.filter((mesh) => !joined.has(mesh));
      // too many to cast on their own: the old shadow stays until all are joined
      if (added.length > FRESH_LIMIT) {
        if (!pending) joinAll(viewer, towardsSun);
        return;
      }
      takeOut(new Set(present));
      const join = createJoin(added, viewer, lookedAt, freshBuffers);
      freshBuffers = join.buffers;
      while (!join.isDone) join.step();
      show(fresh, join);
    },
  };
}
