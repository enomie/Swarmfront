import {
  BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicNodeMaterial, Vector3, type Camera, type Object3D,
} from 'three/webgpu';
import { distanceTo, type Block } from './blocks';
import type { Position } from './density';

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

/** one geometry of those triangles of the members that lie in the tube */
function join(members: readonly BufferGeometry[], viewer: Position, sun: Vector3): BufferGeometry {
  const count = (size: (geometry: BufferGeometry) => number): number => members.reduce((sum, one) => sum + size(one), 0);
  const positions = new Float32Array(count((geometry) => geometry.getAttribute('position').array.length));
  const indices = new Uint32Array(count((geometry) => geometry.getIndex()!.count));
  let vertex = 0, index = 0;
  const [vx, vy, vz] = viewer;
  const isInTube = (at: number): boolean => {
    const x = positions[at * 3]! - vx, y = positions[at * 3 + 1]! - vy, z = positions[at * 3 + 2]! - vz;
    const along = x * sun.x + y * sun.y + z * sun.z;
    return along <= TOWARDS && along >= -AWAY && x * x + y * y + z * z - along * along <= WIDE * WIDE;
  };
  for (const geometry of members) {
    const corners = geometry.getAttribute('position').array;
    positions.set(corners, vertex * 3);
    const own = geometry.getIndex()!.array;
    for (let i = 0; i < own.length; i += 3) {
      // one corner speaks for the triangle, the tube is wide enough for that
      if (!isInTube(own[i]! + vertex)) continue;
      for (let k = 0; k < 3; k++) indices[index++] = own[i + k]! + vertex;
    }
    vertex += corners.length / 3;
  }
  const joined = new BufferGeometry();
  joined.setAttribute('position', new BufferAttribute(positions, 3));
  joined.setIndex(new BufferAttribute(indices.slice(0, index), 1));
  return joined;
}

/**
 * The shadow of the ground: one mesh of all blocks near the viewer that only the sun's shadow map draws, so the ground
 * casts with one draw call. The blocks themselves cast none. Shot holes and prints are too shallow to be missed in it.
 */
export function createGroundShadow(terrain: Object3D) {
  const caster = new Mesh(new BufferGeometry(), new MeshBasicNodeMaterial());
  caster.layers.set(SHADOW_LAYER);
  caster.castShadow = true;
  caster.frustumCulled = false;
  caster.visible = false;

  let isStale = true;
  const markStale = (): void => {
    isStale = true;
  };
  terrain.addEventListener('childadded', markStale);
  terrain.addEventListener('childremoved', markStale);
  let lookedFrom: Position = [0, 0, 0];
  const lookedAt = new Vector3();

  return {
    root: new Group().add(caster),
    /** lets the camera of a shadow map see the shadow caster */
    seenBy(camera: Camera): void {
      camera.layers.enable(SHADOW_LAYER);
    },
    update(viewer: Position, towardsSun: Vector3): void {
      const isSame = !isStale && lookedAt.dot(towardsSun) >= TURN_AGAIN;
      if (isSame && Math.hypot(...viewer.map((at, a) => at - lookedFrom[a]!)) < LOOK_AGAIN) return;
      lookedAt.copy(towardsSun);
      isStale = false;
      lookedFrom = [...viewer];
      const near = (terrain.children as Mesh[]).filter((mesh) => distanceTo(mesh.userData.block as Block, viewer) <= REACH);
      caster.geometry.dispose();
      caster.visible = near.length > 0;
      caster.geometry = join(near.map((mesh) => mesh.geometry), viewer, towardsSun);
    },
  };
}
