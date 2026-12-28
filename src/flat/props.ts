import type RAPIER from '@dimforge/rapier3d-simd-compat';
import {
  BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, type Material,
} from 'three/webgpu';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOULDER } from '../shared/config';
import type { Crater } from '../terrain/blasts';
import type { ChunkMesh } from './surface-nets';
import { isBlasted } from '../terrain/blasts';
import { placeBoulders, type Boulder } from './boulder-placement';
import { BOULDER_KINDS, boulderSurface, type BoulderKind } from '../world/boulder-shapes';

function createGeometry(kind: BoulderKind, detail: number): BufferGeometry {
  const ball = new IcosahedronGeometry(1, detail);
  ball.deleteAttribute('normal');
  ball.deleteAttribute('uv');
  const geometry = mergeVertices(ball);
  const surface = boulderSurface(kind);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, ...surface(position.getX(i), position.getY(i), position.getZ(i)));
  }
  geometry.computeVertexNormals();
  // the terrain material asks how much sky a point sees; boulders stand in the open
  geometry.setAttribute('sky', new BufferAttribute(new Float32Array(position.count).fill(1), 1));
  return geometry;
}

interface Placed extends Boulder {
  matrix: Matrix4;
}

interface Patch {
  x: number;
  z: number;
  boulders: Placed[];
  colliders: RAPIER.Collider[] | null;
}

/**
 * The boulders of all chunks. Each kind is one instanced mesh per level of detail, so their number
 * costs no draw calls; they wear the terrain material, so rock layers and sand run across them.
 */
export function createProps(rapier: typeof RAPIER, world: RAPIER.World, material: Material) {
  const root = new Group();
  const createPool = (geometry: BufferGeometry, capacity: number, hasShadow: boolean): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, capacity);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.castShadow = hasShadow;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  const kinds = Object.fromEntries(BOULDER_KINDS.map((kind) => {
    const isRubble = kind === 'rubble';
    const near = createGeometry(kind, isRubble ? 1 : BOULDER.nearDetail);
    return [kind, {
      near: createPool(near, BOULDER.nearCapacity, !isRubble),
      far: isRubble ? null : createPool(createGeometry(kind, BOULDER.farDetail), BOULDER.farCapacity, false),
      // the collider has the shape that is seen, so hits and their marks lie on the surface
      corners: near.getAttribute('position').array as Float32Array,
      faces: new Uint32Array(near.index!.array),
    }];
  })) as Record<BoulderKind, { near: InstancedMesh; far: InstancedMesh | null; corners: Float32Array; faces: Uint32Array }>;

  const patches = new Map<string, Patch>();
  const handles = new Set<number>();
  let isDirty = false;
  let drawnX = 0, drawnZ = 0;

  const createCollider = ({ kind, position, turn, scale }: Placed): RAPIER.Collider => {
    const { corners, faces } = kinds[kind];
    const desc = rapier.ColliderDesc.trimesh(corners.map((value, i) => value * scale.getComponent(i % 3)), faces);
    // rubble is only a sensor: shots hit it, but a soldier would stumble over every piece
    desc.setSensor(kind === 'rubble');
    const collider = world.createCollider(desc.setTranslation(position.x, position.y, position.z).setRotation(turn));
    handles.add(collider.handle);
    return collider;
  };

  const dropColliders = (patch: Patch): void => {
    for (const collider of patch.colliders ?? []) {
      handles.delete(collider.handle);
      world.removeCollider(collider, false);
    }
    patch.colliders = null;
  };

  const addColliders = (patch: Patch): void => {
    patch.colliders = patch.boulders.map(createCollider);
  };

  const fill = (centerX: number, centerZ: number): void => {
    for (const { near, far } of Object.values(kinds)) {
      near.count = 0;
      if (far) far.count = 0;
    }
    for (const patch of patches.values()) {
      const distance = Math.max(Math.abs(patch.x - centerX), Math.abs(patch.z - centerZ));
      for (const { kind, matrix } of patch.boulders) {
        const { near, far } = kinds[kind];
        const range = far ? BOULDER.nearRange : BOULDER.rubbleRange;
        const mesh = distance <= range ? near : far;
        if (mesh && mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, matrix);
      }
    }
    for (const { near, far } of Object.values(kinds)) {
      for (const mesh of [near, far]) {
        if (!mesh) continue;
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  };

  return {
    root,
    /** (re)places the boulders of a chunk; returns all its places, blasted ones too, so what grows between them stays put */
    set(key: string, x: number, z: number, ground: ChunkMesh, craters: readonly Crater[]): readonly Boulder[] {
      const old = patches.get(key);
      if (old) dropColliders(old);
      const all = placeBoulders(x, z, ground).map((b) => ({ ...b, matrix: new Matrix4().compose(b.position, b.turn, b.scale) }));
      const patch: Patch = { x, z, boulders: all.filter((b) => !isBlasted(b, craters)), colliders: null };
      patches.set(key, patch);
      isDirty = true;
      if (old?.colliders) addColliders(patch);
      return all;
    },
    /** takes away what the craters reach, in every chunk; returns it */
    blast(craters: readonly Crater[]): Boulder[] {
      const gone: Boulder[] = [];
      for (const patch of patches.values()) {
        const hit = patch.boulders.filter((b) => isBlasted(b, craters));
        if (hit.length === 0) continue;
        const isSolid = patch.colliders !== null;
        dropColliders(patch);
        patch.boulders = patch.boulders.filter((b) => !hit.includes(b));
        if (isSolid) addColliders(patch);
        gone.push(...hit);
        isDirty = true;
      }
      return gone;
    },
    remove(key: string): void {
      const patch = patches.get(key);
      if (!patch) return;
      dropColliders(patch);
      patches.delete(key);
      isDirty = true;
    },
    /** colliders only close to the viewer */
    setSolid(key: string, isSolid: boolean): void {
      const patch = patches.get(key);
      if (!patch || isSolid === (patch.colliders !== null)) return;
      if (isSolid) addColliders(patch);
      else dropColliders(patch);
    },
    isBoulder: (collider: RAPIER.Collider): boolean => handles.has(collider.handle),
    /** draws anew when chunks came or went or the viewer changed chunks */
    update(centerX: number, centerZ: number): void {
      if (!isDirty && centerX === drawnX && centerZ === drawnZ) return;
      isDirty = false;
      drawnX = centerX;
      drawnZ = centerZ;
      fill(centerX, centerZ);
    },
  };
}
