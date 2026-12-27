import type RAPIER from '@dimforge/rapier3d-simd-compat';
import {
  DataTexture, Group, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix4, MeshStandardNodeMaterial,
  Color, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3,
} from 'three/webgpu';
import { CAVE_LIGHT, FOOTPRINT, SOLDIER } from '../shared/config';
import { shoeProfile } from '../terrain/shoe';
import { createRockLookup } from '../terrain/sky-bake';
import { skyView } from '../terrain/sky-view';
import type { FootprintLog } from './footprint-log';
import { surfaceKind } from './surface';
import { aimRay } from './rays';

interface FootPlacement {
  x: number;
  z: number;
  isLeft: boolean;
  scale: number;
}

/** Where the soles touch down: one foot for a step, both for a landing. */
export function footPlacements(x: number, z: number, yaw: number, footfall: 'step' | 'land', isLeft: boolean): FootPlacement[] {
  const isLanding = footfall === 'land';
  const feet = isLanding ? [true, false] : [isLeft];
  return feet.map((left) => {
    const side = (left ? -1 : 1) * (isLanding ? FOOTPRINT.landingSpread : FOOTPRINT.spread);
    return { x: x + Math.cos(yaw) * side, z: z - Math.sin(yaw) * side, isLeft: left, scale: isLanding ? FOOTPRINT.landingScale : 1 };
  });
}

const WIDTH = 64;
const HEIGHT = 128;

/** 1 inside the sole, 0 outside; the toe is at v = 1 */
const sole = (u: number, v: number): number => Math.min(1, shoeProfile(u * 2 - 1, v * 2 - 1) * 1.6);

/** the tread bars of the boot stay higher */
function ground(u: number, v: number): number {
  const phase = Math.sin((v + Math.abs(u - 0.5) * 0.25) * Math.PI * 18);
  return -sole(u, v) * (phase > 0.4 ? 0.55 : 1);
}

function createTexture(pixel: (u: number, v: number) => [number, number, number, number]): DataTexture {
  const data = new Uint8Array(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) data.set(pixel((x + 0.5) / WIDTH, (y + 0.5) / HEIGHT), (y * WIDTH + x) * 4);
  }
  const texture = new DataTexture(data, WIDTH, HEIGHT);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** All prints of one kind are one instanced mesh, so they cost a single draw call. */
function createSoles(color: DataTexture, relief: DataTexture, depth: number): InstancedMesh {
  const material = new MeshStandardNodeMaterial({
    map: color, normalMap: relief, color: FOOTPRINT.color, opacity: FOOTPRINT.opacity, roughness: 1,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const geometry = new PlaneGeometry(FOOTPRINT.width, FOOTPRINT.length, 8, 16).rotateX(-Math.PI / 2);
  // the toe lies towards -z
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const across = position.getX(i) / (FOOTPRINT.width / 2), along = -position.getZ(i) / (FOOTPRINT.length / 2);
    position.setY(i, -depth * shoeProfile(across, along));
  }
  const mesh = new InstancedMesh(geometry, material, FOOTPRINT.drawn);
  const hidden = new Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < FOOTPRINT.drawn; i++) mesh.setMatrixAt(i, hidden);
  mesh.setColorAt(0, new Color(1, 1, 1));
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

/** Marks of boot prints: in the dent where the terrain has one, flat otherwise. */
export function createFootprints(
  rapier: typeof RAPIER, world: RAPIER.World,
  log: FootprintLog, isBoulder: (collider: RAPIER.Collider) => boolean,
) {
  const root = new Group();
  const color = createTexture((u, v) => [255, 255, 255, sole(u, v) * 255]);
  color.colorSpace = SRGBColorSpace;
  // the slope of the print lets sun and lamp shade it
  const relief = createTexture((u, v) => {
    const dx = (ground(u + 1 / WIDTH, v) - ground(u - 1 / WIDTH, v)) * FOOTPRINT.relief;
    const dy = (ground(u, v + 1 / HEIGHT) - ground(u, v - 1 / HEIGHT)) * FOOTPRINT.relief;
    const length = Math.hypot(dx, dy, 1);
    return [(0.5 - (0.5 * dx) / length) * 255, (0.5 - (0.5 * dy) / length) * 255, (0.5 + 0.5 / length) * 255, 255];
  });
  // the mark sits a bit above the floor of the dent, whose mesh is coarser
  const soles = { pressed: createSoles(color, relief, FOOTPRINT.depth * 0.8), flat: createSoles(color, relief, 0) };
  root.add(soles.pressed, soles.flat);

  const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  const reach = SOLDIER.halfHeight + SOLDIER.radius + 0.6;
  const at = new Vector3(), normal = new Vector3(), scale = new Vector3(), up = new Vector3(0, 1, 0);
  const turn = new Quaternion(), tilt = new Quaternion(), matrix = new Matrix4();
  const isRock = createRockLookup();
  const shade = new Color();
  let drawnVersion = -1, drawnX = Infinity, drawnZ = Infinity;

  return {
    root,
    /** any soldier: `position` is the middle of the body, `yaw` the direction the toes point */
    add(position: Vector3, yaw: number, footfall: 'step' | 'land', isLeft: boolean, collider: RAPIER.Collider): void {
      for (const foot of footPlacements(position.x, position.z, yaw, footfall, isLeft)) {
        const hit = world.castRayAndGetNormal(aimRay(ray, { x: foot.x, y: position.y, z: foot.z }), reach, true, rapier.QueryFilterFlags.EXCLUDE_SENSORS, undefined, collider);
        if (!hit) continue;
        const { x: nx, y: ny, z: nz } = hit.normal;
        log.add({
          x: foot.x, y: position.y - hit.timeOfImpact, z: foot.z, nx, ny, nz,
          yaw, scale: foot.scale,
          sky: skyView(foot.x, position.y - hit.timeOfImpact, foot.z, nx, ny, nz, isRock), isSoft: surfaceKind(ny, isBoulder(hit.collider)) === 'sand',
        });
      }
    },
    /** draws the prints around the viewer, when there are new ones or he has moved on */
    update(x: number, z: number): void {
      if (log.version() === drawnVersion && Math.hypot(x - drawnX, z - drawnZ) < 4) return;
      drawnVersion = log.version();
      drawnX = x;
      drawnZ = z;
      const prints = log.within(x, z, FOOTPRINT.markRange);
      // too many to draw: the nearest ones win
      if (prints.length > FOOTPRINT.drawn) prints.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      soles.pressed.count = soles.flat.count = 0;
      for (const print of prints) {
        const mesh = print.isPressed ? soles.pressed : soles.flat;
        if (mesh.count >= FOOTPRINT.drawn) continue;
        normal.set(print.nx, print.ny, print.nz);
        at.set(print.x, print.y, print.z).addScaledVector(normal, FOOTPRINT.lift);
        turn.setFromAxisAngle(up, print.yaw);
        tilt.setFromUnitVectors(up, normal).multiply(turn);
        // a mark in a cave must not glow on the dark ground
        mesh.setColorAt(mesh.count, shade.setScalar(CAVE_LIGHT + (1 - CAVE_LIGHT) * print.sky));
        mesh.setMatrixAt(mesh.count++, matrix.compose(at, tilt, scale.setScalar(print.scale)));
      }
      for (const mesh of [soles.pressed, soles.flat]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      soles.pressed.instanceMatrix.needsUpdate = soles.flat.instanceMatrix.needsUpdate = true;
    },
  };
}
