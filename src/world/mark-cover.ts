/** Where marks on the terrain may be drawn: any part without ground below would hang as a dark sheet in the air. */

type Corner = readonly [number, number, number];

/**
 * The triangles that lie on the ground as it is now, and the corners of those that do not. Corners alone do not
 * tell: a triangle can span a hole or the place of a blasted boulder while all of them still touch rock.
 */
export function groundedMark(
  corners: readonly Corner[], indices: readonly number[], isOnGround: (x: number, y: number, z: number) => boolean,
): { indices: number[]; lifted: number[] } {
  const kept: number[] = [], lifted: number[] = [];
  /** the middle and the middles of the edges, as shares of the three corners */
  const probes = [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]] as const;
  for (let t = 0; t < indices.length; t += 3) {
    const triangle = indices.slice(t, t + 3);
    const [a, b, c] = triangle.map((at) => corners[at]!) as [Corner, Corner, Corner];
    const isLying = probes.every(([u, v, w]) => isOnGround(
      a[0] * u + b[0] * v + c[0] * w, a[1] * u + b[1] * v + c[1] * w, a[2] * u + b[2] * v + c[2] * w,
    ));
    (isLying ? kept : lifted).push(...triangle);
  }
  return { indices: kept, lifted };
}
