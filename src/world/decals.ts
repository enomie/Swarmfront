import { anchor, fromAnchor, onAnchorShift } from '../shared/anchor';
import type RAPIER from '@dimforge/rapier3d-simd-compat';
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Group, Mesh, MeshBasicNodeMaterial, Vector3 } from 'three/webgpu';
import { attribute, texture, uv } from 'three/tsl';
import { meter } from '../measure/vendor/meter';
import { SLICE_MS } from '../shared/config';
import { dustTexture } from './dust-texture';
import { groundedMark } from './mark-cover';
import { aimRay } from './rays';
import { distanceBetween } from '../shared/math';

const FADE_SECONDS = 3;
/** distance above the surface, against flickering */
const LIFT = 0.025;
/** how far a part of a mark may lie from the ground before it counts as hanging in the air */
const GAP = 0.2;

type Point = { x: number; y: number; z: number };

/** Marks on the terrain. A grid is draped over the surface, so large ones follow dunes and walls. */
export function createDecals(
  rapier: typeof RAPIER, world: RAPIER.World, pool: number, segments: number, life: number,
  /** moves a point of the collision surface onto the drawn one */
  settle: (point: Vector3) => void = () => {},
  /** blasts logged so far */
  blastCount: () => number = () => 0,
) {
  const root = new Group();
  const side = segments + 1;
  const indices: number[] = [];
  const corners = side * side;
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * side + i;
      indices.push(a, a + 1, a + side, a + 1, a + side + 1, a + side);
    }
  }
  // all marks of this kind are one mesh: each has its own stretch of the buffers
  const geometry = new BufferGeometry();
  const createAttribute = (size: number): BufferAttribute =>
    new BufferAttribute(new Float32Array(pool * corners * size), size).setUsage(DynamicDrawUsage) as BufferAttribute;
  const positions = createAttribute(3), uvs = createAttribute(2), tints = createAttribute(4);
  // 0 where a corner has no ground to lie on
  const covers = createAttribute(1);
  for (let c = 0; c < pool * corners; c++) uvs.setXY(c, (c % side) / segments, Math.floor((c % corners) / side) / segments);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('uv', uvs);
  geometry.setAttribute('tint', tints);
  geometry.setAttribute('cover', covers);
  // only zeros, which draw nothing, until a mark is laid
  const drawn = new BufferAttribute(new Uint32Array(pool * indices.length), 1).setUsage(DynamicDrawUsage) as BufferAttribute;
  geometry.setIndex(drawn);
  const material = new MeshBasicNodeMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2,
  });
  const tint = attribute<'vec4'>('tint', 'vec4');
  material.colorNode = tint.rgb;
  // fades out towards an edge of the ground
  material.opacityNode = texture(dustTexture, uv()).a.mul(2.2).clamp(0, 1).mul(tint.a).mul(attribute<'float'>('cover', 'float'));
  const mesh = new Mesh(geometry, material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  root.add(mesh);
  mesh.position.copy(anchor);
  // marks stay for long, so they are written anew when the anchor moves
  onAnchorShift((delta) => {
    for (let c = 0; c < positions.count; c++) positions.setXYZ(c, positions.getX(c) - delta.x, positions.getY(c) - delta.y, positions.getZ(c) - delta.z);
    mesh.position.copy(anchor);
    positions.clearUpdateRanges();
    positions.needsUpdate = true;
  });
  const marks = Array.from({ length: pool }, (_, slot) => ({
    slot, isShown: false, age: 0, opacity: 0, color: new Color(), at: new Vector3(), normal: new Vector3(), size: 0, born: 0, isCut: false,
    /** corners of those it is drawn with, within its own stretch */
    triangles: [] as number[],
  }));
  let next = 0;
  type Mark = (typeof marks)[number];
  /** marks waiting to be settled on changed ground, which casts many rays: in the order they were asked for */
  let waiting: { mark: Mark; settleIt: () => void }[] = [];

  /** sends only the stretch of one mark to the GPU */
  const upload = (buffer: BufferAttribute, slot: number, length: number): void => {
    buffer.addUpdateRange(slot * length, length);
    buffer.needsUpdate = true;
  };
  const setTriangles = (mark: Mark, triangles: number[]): void => {
    mark.triangles = triangles;
    const start = mark.slot * indices.length;
    for (let i = 0; i < indices.length; i++) drawn.setX(start + i, i < triangles.length ? mark.slot * corners + triangles[i]! : 0);
    upload(drawn, mark.slot, indices.length);
  };
  const paint = (mark: Mark, opacity: number): void => {
    const { r, g, b } = mark.color;
    for (let c = mark.slot * corners; c < (mark.slot + 1) * corners; c++) tints.setXYZW(c, r, g, b, opacity);
    upload(tints, mark.slot, corners * 4);
  };
  const hide = (mark: Mark): void => {
    mark.isShown = false;
    setTriangles(mark, []);
  };

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const right = new Vector3(), up = new Vector3(), point = new Vector3();

  const drape = (mark: Mark): void => {
    const { at, normal, size } = mark;
    right.set(Math.abs(normal.y) > 0.9 ? 1 : 0, Math.abs(normal.y) > 0.9 ? 0 : 1, 0).cross(normal).normalize();
    up.crossVectors(normal, right);
    const first = mark.slot * corners;
    const inwards = { x: -normal.x, y: -normal.y, z: -normal.z };
    for (let j = 0; j < side; j++) {
      for (let i = 0; i < side; i++) {
        point.copy(at)
          .addScaledVector(right, (i / segments - 0.5) * size)
          .addScaledVector(up, (j / segments - 0.5) * size)
          .addScaledVector(normal, size * 0.5);
        // the terrain only, never a soldier
        const hit = world.castRay(aimRay(ray, point, inwards), size, false, rapier.QueryFilterFlags.ONLY_FIXED);
        point.addScaledVector(normal, -(hit ? hit.timeOfImpact : size * 0.5));
        settle(point);
        point.addScaledVector(normal, LIFT);
        positions.setXYZ(first + j * side + i, point.x - mesh.position.x, point.y - mesh.position.y, point.z - mesh.position.z);
      }
    }
    // all of the grid at first; `lift` takes away what has no ground
    covers.array.fill(1, first, first + corners);
    setTriangles(mark, indices);
    upload(positions, mark.slot, corners * 3);
    lift(mark);
  };

  const isOnGround = (x: number, y: number, z: number): boolean => {
    const at = fromAnchor({ x, y, z });
    const near = world.projectPoint(at, false, rapier.QueryFilterFlags.ONLY_FIXED);
    return !!near && distanceBetween(near.point, at) <= GAP;
  };
  /** takes away what of a mark hangs in the air, and the mark itself once nothing is left */
  const lift = (mark: Mark): void => {
    const first = mark.slot * corners;
    const places = Array.from({ length: corners }, (_, c) =>
      [positions.getX(first + c) + mesh.position.x, positions.getY(first + c) + mesh.position.y, positions.getZ(first + c) + mesh.position.z] as const);
    const { indices: kept, lifted } = groundedMark(places, mark.triangles, isOnGround);
    // fades out towards what is gone
    for (const at of lifted) covers.setX(first + at, 0);
    upload(covers, mark.slot, corners);
    if (kept.length === mark.triangles.length) return;
    setTriangles(mark, kept);
    if (kept.length === 0) mark.isShown = false;
  };

  return {
    root,
    add(at: Vector3, normal: Vector3, size: number, color: number, opacity: number): void {
      const since = meter.start();
      const mark = marks[next++ % pool]!;
      waiting = waiting.filter((job) => job.mark !== mark);
      mark.at.copy(at);
      mark.normal.copy(normal);
      mark.size = size;
      mark.born = blastCount();
      mark.isCut = false;
      drape(mark);
      mark.color.setHex(color);
      mark.age = 0;
      mark.opacity = opacity;
      paint(mark, opacity);
      mark.isShown = mark.triangles.length > 0;
      mesh.visible = true;
      meter.stop('shot.mark', since);
    },
    /**
     * Ground within `radius` has changed or is gone: what hangs in the air there is taken away. A mark the crater
     * numbered `craterId` had already made room for is laid into its hollow instead. Both happen in the next updates,
     * a few marks at a time.
     */
    loosen(center: Point, radius: number, craterId?: number): void {
      for (const mark of marks) {
        if (!mark.isShown || distanceBetween(mark.at, center) >= radius + mark.size) continue;
        // a mark that has lost a part is never laid anew, or it would slide into the hole
        if (craterId !== undefined && craterId < mark.born && !mark.isCut) waiting.push({ mark, settleIt: () => drape(mark) });
        else {
          mark.isCut = true;
          waiting.push({ mark, settleIt: () => lift(mark) });
        }
      }
    },
    update(seconds: number): void {
      // at least one a frame, then as many as fit the slice
      const until = performance.now() + SLICE_MS.marks;
      let done = 0;
      while (done < waiting.length && (done === 0 || performance.now() < until)) {
        const { mark, settleIt } = waiting[done++]!;
        if (mark.isShown) settleIt();
      }
      waiting.splice(0, done);
      for (const mark of marks) {
        if (!mark.isShown) continue;
        mark.age += seconds;
        if (mark.age >= life) hide(mark);
        else if (mark.age > life - FADE_SECONDS) paint(mark, (mark.opacity * (life - mark.age)) / FADE_SECONDS);
      }
      mesh.visible = marks.some((mark) => mark.isShown);
    },
  };
}
