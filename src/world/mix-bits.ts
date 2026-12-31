/** Scrambles the bits of an integer into a fixed random one from 0 to 2^32 - 1, the last step of a grid hash. */
export function mixBits(value: number): number {
  let h = Math.imul(value ^ (value >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
}
