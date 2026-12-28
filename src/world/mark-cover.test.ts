import { describe, expect, it } from 'vitest';
import { coverMark, fateOfMark, groundedMark, trimMark } from './mark-cover';

const mark = { x: 0, y: 0, z: 0, size: 1, born: 5 };
const crater = (x: number, id: number) => ({ x, y: 0, z: 0, id });

describe('fateOfMark', () => {
  it('hides a mark whose ground a later crater removed', () => {
    expect(fateOfMark(mark, crater(1, 7), 3)).toBe('hide');
  });
  it('cuts a mark that a later crater only reaches into', () => {
    expect(fateOfMark(mark, crater(3.5, 7), 3)).toBe('cut');
  });
  it('drapes a mark onto the crater it came with', () => {
    expect(fateOfMark(mark, crater(0, 4), 3)).toBe('drape');
  });
  it('leaves far marks alone', () => {
    expect(fateOfMark(mark, crater(9, 7), 3)).toBe('keep');
  });
});

describe('coverMark', () => {
  it('covers a gentle slope completely', () => {
    expect(coverMark([0, 0.5, 0, 0.5], 2, 1)).toEqual([1, 1, 1, 1]);
  });
  it('leaves out corners without ground', () => {
    expect(coverMark([0, null, 0, 0], 2, 1)).toEqual([1, 0, 1, 1]);
  });
  it('does not stretch over a drop', () => {
    expect(coverMark([0, 0, 0, 0, 0, 9, 0, 9, 9], 3, 1)).toEqual([1, 1, 0, 1, 0, 0, 0, 0, 1]);
  });
});

describe('trimMark', () => {
  // two quads side by side, corners 0 1 2 above 3 4 5
  const indices = [0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4];
  it('draws a covered mark as it is', () => {
    expect(trimMark([1, 1, 1, 1, 1, 1], indices)).toEqual({ indices, fade: [1, 1, 1, 1, 1, 1] });
  });
  it('draws no triangle that reaches a corner without ground, and fades out before it', () => {
    expect(trimMark([1, 1, 0, 1, 1, 0], indices)).toEqual({ indices: [0, 1, 3, 1, 4, 3], fade: [1, 0, 0, 1, 0, 0] });
  });
});

describe('groundedMark', () => {
  // corners on flat ground, but the middle one lifted off it
  const corners = [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]] as const;
  const indices = [0, 1, 2, 1, 3, 2];

  it('keeps triangles that lie on the ground', () => {
    expect(groundedMark(corners, indices, () => true)).toEqual({ indices, lifted: [] });
  });
  it('drops a triangle whose corners have ground but which spans a hole, and names its corners', () => {
    const isOnGround = (x: number, _y: number, z: number): boolean => x + z < 1.2;
    expect(groundedMark(corners, indices, isOnGround)).toEqual({ indices: [0, 1, 2], lifted: [1, 3, 2] });
  });
});
