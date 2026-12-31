import { Box3, Group, InstancedMesh, Mesh, Sphere, Vector3 } from 'three/webgpu';
import { plantFieldSteps, type FieldPlant, type PlantMesh } from '../../plants/render/plant-field';

/** where the plants are looked at from and where the sun stands, both in plant space */
export interface Viewpoint {
  at: Vector3;
  sun: Vector3;
}

/** a plant this near to the line from the viewer to the sun can throw a shadow into the shadow map, in meters */
const CASTS = 125;
/** how far leaves and fruits reach beyond the nodes of their plant, in meters */
const OVERHANG = 3;

/**
 * 0 for the plants that can cast a shadow that is seen, 1 to 4 for the others, by the quarter round the viewer they
 * stand in, so those behind the view are left out.
 */
function groupOf({ nodes }: FieldPlant, { at, sun }: Viewpoint): number {
  const offset = nodes[0]!.position.clone().sub(at);
  const along = offset.dot(sun);
  if (offset.lengthSq() - along * along <= CASTS * CASTS) return 0;
  return 1 + (offset.x > 0 ? 1 : 0) + (offset.z > 0 ? 2 : 0);
}

/** around all of a group, which is what decides whether it is drawn at all */
function boundsOfGroup(plants: readonly FieldPlant[]): Sphere {
  const box = new Box3();
  for (const { nodes } of plants) for (const node of nodes) box.expandByPoint(node.position);
  return box.expandByScalar(OVERHANG).getBoundingSphere(new Sphere());
}

/** As `plantFieldSteps`, in one field per group; to the outside it is one field, with the plants by their place in the list. */
export function* groupedFieldSteps(plants: readonly FieldPlant[], viewpoint: Viewpoint | null): Generator<void, PlantMesh> {
  const groups = new Map<number, FieldPlant[]>();
  const places = plants.map((plant) => {
    const key = viewpoint ? groupOf(plant, viewpoint) : 0;
    let group = groups.get(key);
    if (!group) groups.set(key, (group = []));
    return { key, index: group.push(plant) - 1 };
  });
  const object = new Group();
  const fields = new Map<number, PlantMesh>();
  for (const [key, group] of groups) {
    const field = yield* plantFieldSteps(group);
    const bounds = boundsOfGroup(group);
    for (const mesh of field.object.children as (InstancedMesh | Mesh)[]) {
      // an instanced mesh is culled by its own sphere, the stems by that of their geometry
      if ('isInstancedMesh' in mesh) mesh.boundingSphere = bounds;
      else mesh.geometry.boundingSphere = bounds;
      if (key !== 0) mesh.castShadow = false;
    }
    object.add(field.object);
    fields.set(key, field);
  }
  return {
    object,
    hide: (index) => {
      const place = index < 0 ? undefined : places[index];
      if (place) fields.get(place.key)!.hide(place.index);
    },
    hideOrgan: (index, organ) => {
      const place = index < 0 ? undefined : places[index];
      if (place) fields.get(place.key)!.hideOrgan(place.index, organ);
    },
    dispose: () => {
      object.removeFromParent();
      for (const field of fields.values()) field.dispose();
    },
  };
}
