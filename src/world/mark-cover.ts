/** How marks on the terrain react to craters and where they may be drawn. */

/** steepest step between two neighbouring corners, in cells, before a mark would stretch through the air */
const MAX_STEP = 3;

type MarkFate = 'keep' | 'drape' | 'cut' | 'hide';

/**
 * `born` is the number of blasts logged before the mark was made: a crater with a smaller id was already
 * known then, so the mark belongs on its surface. A later one removes the ground under the mark.
 */
export function fateOfMark(
  mark: { x: number; y: number; z: number; size: number; born: number },
  crater: { x: number; y: number; z: number; id?: number },
  reach: number,
): MarkFate {
  const distance = Math.hypot(mark.x - crater.x, mark.y - crater.y, mark.z - crater.z);
  if (distance >= reach + mark.size) return 'keep';
  if ((crater.id ?? 0) < mark.born) return 'drape';
  return distance < reach ? 'hide' : 'cut';
}

/** 1 for the corners of the grid that may be drawn; `depths` are those of the ground below, null without */
export function coverMark(depths: readonly (number | null)[], side: number, cell: number): number[] {
  const cover = depths.map((depth) => (depth === null ? 0 : 1));
  depths.forEach((depth, at) => {
    if (depth === null) return;
    const neighbours = [at % side < side - 1 ? at + 1 : -1, at + side < depths.length ? at + side : -1];
    for (const next of neighbours) {
      const other = depths[next];
      if (other === null || other === undefined || Math.abs(depth - other) <= cell * MAX_STEP) continue;
      cover[at] = cover[next] = 0;
    }
  });
  return cover;
}

/**
 * The triangles of a mark whose corners all have ground: any other would hang as a dark sheet in the air.
 * The remaining corners next to a dropped one are faded out, so no hard edge shows.
 */
export function trimMark(cover: readonly number[], indices: readonly number[]): { indices: number[]; fade: number[] } {
  const kept: number[] = [];
  const fade = [...cover];
  for (let t = 0; t < indices.length; t += 3) {
    const triangle = indices.slice(t, t + 3);
    if (triangle.every((at) => cover[at]! > 0)) kept.push(...triangle);
    else for (const at of triangle) fade[at] = 0;
  }
  return { indices: kept, fade };
}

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
