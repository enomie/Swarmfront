export type Field = (x: number, y: number, z: number) => number;

/** how fast the field falls towards the air, per meter along each axis, measured `reach` to both sides */
export function fieldSlope(field: Field, x: number, y: number, z: number, reach: number): [number, number, number] {
  const across = reach * 2;
  return [
    (field(x - reach, y, z) - field(x + reach, y, z)) / across,
    (field(x, y - reach, z) - field(x, y + reach, z)) / across,
    (field(x, y, z - reach) - field(x, y, z + reach)) / across,
  ];
}
